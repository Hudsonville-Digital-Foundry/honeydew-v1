import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { Polar } from "@polar-sh/sdk";
import { and, count, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "../lib/db";
import { ApiError } from "../lib/errors";
import type { AppEnv, Env } from "../types";

const router = new OpenAPIHono<AppEnv>();

const StatusEnum = z.enum(["trialing", "active", "past_due", "canceled", "free"]);
const PlanEnum = z.enum(["family_monthly", "family_annual", "founder_monthly", "founder_annual"]);
const TierEnum = z.enum(["free", "family", "founder"]);

const UsageSchema = z
  .object({
    homes: z.object({
      used: z.number().int().min(0),
      limit: z.number().int().min(0).nullable(),
    }),
    members: z.object({
      used: z.number().int().min(0),
      limit: z.number().int().min(0).nullable(),
    }),
    storage: z.object({
      usedBytes: z.number().int().min(0),
      limitBytes: z.number().int().min(0),
    }),
  })
  .openapi("SubscriptionUsage");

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
    effectiveTier: TierEnum,
    usage: UsageSchema,
    hasBillingPortal: z.boolean(),
  })
  .openapi("Subscription");

const FOUNDER_CAP = 50;
const HOME_LIMITS = { free: 1, family: 2, founder: 2 } as const;
const STORAGE_LIMITS_BYTES = {
  free: 5 * 1024 * 1024 * 1024,
  family: 50 * 1024 * 1024 * 1024,
  founder: 50 * 1024 * 1024 * 1024,
} as const;

type Tier = "free" | "family" | "founder";

function deriveTier(
  status: "trialing" | "active" | "past_due" | "canceled" | "free",
  isFounder: boolean,
): Tier {
  const effective = status === "trialing" || status === "active" || status === "past_due";
  if (!effective) return "free";
  return isFounder ? "founder" : "family";
}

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

    // Compute current usage so the household page can render in one round trip.
    const [homesRow] = await db
      .select({ n: count() })
      .from(schema.homes)
      .where(eq(schema.homes.organizationId, organizationId));
    const homesUsed = homesRow?.n ?? 0;

    const [membersRow] = await db
      .select({ n: count() })
      .from(schema.member)
      .where(eq(schema.member.organizationId, organizationId));
    const [invitesRow] = await db
      .select({ n: count() })
      .from(schema.invitation)
      .where(
        and(
          eq(schema.invitation.organizationId, organizationId),
          eq(schema.invitation.status, "pending"),
        ),
      );
    const membersUsed = (membersRow?.n ?? 0) + (invitesRow?.n ?? 0);

    const orgHomeIds = await db
      .select({ id: schema.homes.id })
      .from(schema.homes)
      .where(eq(schema.homes.organizationId, organizationId));
    let storageUsedBytes = 0;
    if (orgHomeIds.length > 0) {
      const [sizeRow] = await db
        .select({ total: sql<number>`coalesce(sum(${schema.documents.size}), 0)` })
        .from(schema.documents)
        .where(
          inArray(
            schema.documents.homeId,
            orgHomeIds.map((h) => h.id),
          ),
        );
      storageUsedBytes = Number(sizeRow?.total ?? 0);
    }

    const tier = deriveTier(billing?.status ?? "free", billing?.isFounder ?? false);
    const usage = {
      homes: { used: homesUsed, limit: HOME_LIMITS[tier] },
      members: { used: membersUsed, limit: tier === "free" ? 1 : null },
      storage: { usedBytes: storageUsedBytes, limitBytes: STORAGE_LIMITS_BYTES[tier] },
    };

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
        effectiveTier: "free" as const,
        usage,
        hasBillingPortal: false,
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
      effectiveTier: tier,
      usage,
      hasBillingPortal: Boolean(billing.polarCustomerId),
    });
  },
);

// ─── Checkout ────────────────────────────────────────────────────────────

const PLAN_TO_ENV_KEY = {
  family_monthly: "POLAR_PRODUCT_FAMILY_MONTHLY",
  family_annual: "POLAR_PRODUCT_FAMILY_ANNUAL",
  founder_monthly: "POLAR_PRODUCT_FOUNDER_MONTHLY",
  founder_annual: "POLAR_PRODUCT_FOUNDER_ANNUAL",
} as const satisfies Record<z.infer<typeof PlanEnum>, keyof Env>;

function isFounderPlan(plan: z.infer<typeof PlanEnum>): boolean {
  return plan === "founder_monthly" || plan === "founder_annual";
}

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/me/subscription/checkout",
    tags: ["Billing"],
    summary: "Start a Polar checkout session for the chosen plan. Returns the redirect URL.",
    security: [{ bearerAuth: [] }],
    request: {
      body: {
        content: { "application/json": { schema: z.object({ plan: PlanEnum }) } },
      },
    },
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: z.object({ url: z.string().url() }) } },
      },
      401: { description: "Unauthorized" },
      404: { description: "No organization for the caller" },
      409: { description: "Founder cohort full" },
      422: { description: "Plan not configured on the server" },
      502: { description: "Billing provider returned an error" },
      503: { description: "Billing not configured on the server" },
    },
  }),
  async (c) => {
    const userId = c.get("userId");
    const userEmail = c.get("userEmail");
    const { plan } = c.req.valid("json");
    const env = c.env;
    const db = getDb(env.DB);

    if (!env.POLAR_ACCESS_TOKEN) {
      throw new ApiError(503, "INTERNAL_ERROR", "Billing is not configured");
    }
    const productId = env[PLAN_TO_ENV_KEY[plan]];
    if (!productId) {
      throw new ApiError(422, "VALIDATION_ERROR", `Plan ${plan} has no product id configured`);
    }

    // Resolve active org (same logic as the read endpoint).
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

    // Founder gating — race-safe enough for a 50-spot cohort.
    if (isFounderPlan(plan)) {
      const [founderRow] = await db
        .select({ n: count() })
        .from(schema.orgBilling)
        .where(
          and(
            eq(schema.orgBilling.isFounder, true),
            inArray(schema.orgBilling.status, ["trialing", "active", "past_due"]),
          ),
        );
      if ((founderRow?.n ?? 0) >= FOUNDER_CAP) {
        throw new ApiError(409, "CONFLICT", "Founder pricing is no longer available");
      }
    }

    const polar = new Polar({
      accessToken: env.POLAR_ACCESS_TOKEN,
      server: env.POLAR_SERVER ?? "sandbox",
    });

    const webOrigin = env.WEB_ORIGIN ?? "https://honeydewdone.app";

    // Polar can fail for ops reasons (expired/revoked token, downtime, schema
    // change). Distinguish those from our bugs so the user sees an actionable
    // message and we can route the alert in observability.
    // TODO(observability): wire BILLING_PROVIDER_ERROR into the prod alerting
    // stack — every occurrence is a stop-the-world event (no one can pay).
    let checkout: { url: string };
    try {
      checkout = await polar.checkouts.create({
        products: [productId],
        successUrl: `${webOrigin}/upgrade?success=true`,
        customerEmail: userEmail,
        // Tag the checkout so the subscription.created webhook can route the
        // mirror update to the right org_billing row, and the founder flag is
        // settable on activation.
        metadata: { organizationId, plan, isFounder: isFounderPlan(plan) },
      });
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      const polarBody = (err as { body?: string }).body;
      console.error("[billing] Polar checkout failed", {
        polarStatus: status,
        polarBody,
        plan,
        organizationId,
      });
      if (status === 401 || status === 403) {
        throw new ApiError(
          502,
          "BILLING_PROVIDER_ERROR",
          "Billing service rejected our credentials. Our team has been notified.",
        );
      }
      throw new ApiError(
        502,
        "BILLING_PROVIDER_ERROR",
        "Couldn't reach the billing service. Please try again in a moment.",
      );
    }

    return c.json({ url: checkout.url });
  },
);

// ─── Customer Portal ─────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/me/subscription/portal",
    tags: ["Billing"],
    summary:
      "Create a Polar customer portal session. Returns the redirect URL where the user can manage their subscription, payment method, and invoices.",
    security: [{ bearerAuth: [] }],
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: z.object({ url: z.string().url() }) } },
      },
      401: { description: "Unauthorized" },
      404: { description: "No organization for the caller" },
      409: { description: "No billing portal available for this account" },
      502: { description: "Billing provider returned an error" },
      503: { description: "Billing not configured on the server" },
    },
  }),
  async (c) => {
    const userId = c.get("userId");
    const env = c.env;
    const db = getDb(env.DB);

    if (!env.POLAR_ACCESS_TOKEN) {
      throw new ApiError(503, "INTERNAL_ERROR", "Billing is not configured");
    }

    // Resolve active org (same logic as the read endpoint).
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
      .select({ polarCustomerId: schema.orgBilling.polarCustomerId })
      .from(schema.orgBilling)
      .where(eq(schema.orgBilling.organizationId, organizationId))
      .limit(1);

    // No Polar customer = no portal. Manually-configured rows (e.g. comped
    // accounts, founder grandfathering) live entirely in our DB. The UI hides
    // the button when this case is true, so anyone hitting this branch is
    // either testing or our `hasBillingPortal` flag drifted out of sync.
    if (!billing?.polarCustomerId) {
      throw new ApiError(
        409,
        "CONFLICT",
        "This account isn't linked to a billing portal. If you need to update payment, contact support.",
      );
    }

    const polar = new Polar({
      accessToken: env.POLAR_ACCESS_TOKEN,
      server: env.POLAR_SERVER ?? "sandbox",
    });

    // TODO(observability): same alerting hook as the checkout error handler.
    let session: { customerPortalUrl: string };
    try {
      session = await polar.customerSessions.create({
        customerId: billing.polarCustomerId,
      });
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      const polarBody = (err as { body?: string }).body;
      console.error("[billing] Polar portal session failed", {
        polarStatus: status,
        polarBody,
        organizationId,
      });
      if (status === 401 || status === 403) {
        throw new ApiError(
          502,
          "BILLING_PROVIDER_ERROR",
          "Billing service rejected our credentials. Our team has been notified.",
        );
      }
      throw new ApiError(
        502,
        "BILLING_PROVIDER_ERROR",
        "Couldn't reach the billing service. Please try again in a moment.",
      );
    }

    return c.json({ url: session.customerPortalUrl });
  },
);

export default router;
