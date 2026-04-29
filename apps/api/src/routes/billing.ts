import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../lib/db";
import { ApiError } from "../lib/errors";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();

const StatusEnum = z.enum(["trialing", "active", "past_due", "canceled", "free"]);
const PlanEnum = z.enum(["family_monthly", "family_annual", "founder_monthly", "founder_annual"]);

const SubscriptionResponse = z
  .object({
    organizationId: z.string(),
    status: StatusEnum,
    plan: PlanEnum.nullable(),
    isFounder: z.boolean(),
    trialEndsAt: z.string(),
    currentPeriodEndsAt: z.string().nullable(),
    cancelAtPeriodEnd: z.boolean(),
    founderSpotsAvailable: z.number().int().min(0),
  })
  .openapi("Subscription");

const FOUNDER_CAP = 50;

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/me/subscription",
    tags: ["Billing"],
    summary:
      "Subscription state for the caller's active organization. Returns the trial countdown, plan, founder flag, and remaining founder cohort spots.",
    security: [{ bearerAuth: [] }],
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: SubscriptionResponse } },
      },
      401: { description: "Unauthorized" },
      404: { description: "No organization for the caller" },
    },
  }),
  async (c) => {
    const userId = c.get("userId");
    const db = getDb(c.env.DB);

    // Resolve the active org. Prefer session.activeOrganizationId (set by
    // requireAuth on the web side or set-active calls); fall back to the
    // user's first membership.
    const memberOrgs = await db
      .select({ organizationId: schema.member.organizationId })
      .from(schema.member)
      .where(eq(schema.member.userId, userId));
    if (memberOrgs.length === 0) {
      throw new ApiError(404, "NOT_FOUND", "No organization for caller");
    }
    const orgIds = memberOrgs.map((m) => m.organizationId);

    const [sessionRow] = await db
      .select({ activeOrganizationId: schema.session.activeOrganizationId })
      .from(schema.session)
      .where(eq(schema.session.userId, userId))
      .orderBy(desc(schema.session.expiresAt))
      .limit(1);

    const candidate = sessionRow?.activeOrganizationId ?? null;
    const organizationId = candidate && orgIds.includes(candidate) ? candidate : orgIds[0];

    const [billing] = await db
      .select()
      .from(schema.orgBilling)
      .where(eq(schema.orgBilling.organizationId, organizationId))
      .limit(1);

    // Founder spots remaining — counted against any org_billing row that has
    // is_founder=1 and a still-effective sub (trialing/active/past_due). Once
    // a founder row drops to canceled/free, it frees up the spot.
    const [founderRow] = await db
      .select({ n: count() })
      .from(schema.orgBilling)
      .where(
        and(
          eq(schema.orgBilling.isFounder, true),
          inArray(schema.orgBilling.status, ["trialing", "active", "past_due"]),
        ),
      );
    const founderTaken = founderRow?.n ?? 0;
    const founderSpotsAvailable = Math.max(0, FOUNDER_CAP - founderTaken);

    // Defensive default: if there's no row for the org (pre-billing-system
    // org that somehow didn't get backfilled), pretend the trial just ended.
    // The right next step for that user is to upgrade — Free is the floor.
    if (!billing) {
      return c.json({
        organizationId,
        status: "free" as const,
        plan: null,
        isFounder: false,
        trialEndsAt: new Date(0).toISOString(),
        currentPeriodEndsAt: null,
        cancelAtPeriodEnd: false,
        founderSpotsAvailable,
      });
    }

    return c.json({
      organizationId,
      status: billing.status,
      plan: billing.plan ?? null,
      isFounder: billing.isFounder,
      trialEndsAt: billing.trialEndsAt.toISOString(),
      currentPeriodEndsAt: billing.currentPeriodEndsAt
        ? billing.currentPeriodEndsAt.toISOString()
        : null,
      cancelAtPeriodEnd: billing.cancelAtPeriodEnd,
      founderSpotsAvailable,
    });
  },
);

export default router;
