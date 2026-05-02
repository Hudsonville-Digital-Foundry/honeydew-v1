import * as schema from "@honeydew/db";
import { OpenAPIHono, z } from "@hono/zod-openapi";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../lib/db";
import { ApiError, unauthorized } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/me/*", homeMiddleware);

/**
 * Single-call context endpoint used by the web app's `requireAuth`.
 *
 * Returns the user, their organizations, the currently active one, all homes
 * the user can access (across their orgs), and their default-home setting.
 * The web app uses this to resolve the active home (via cookie / default /
 * single-home heuristic) without making three separate round trips.
 */
router.openapi(
  {
    method: "get",
    path: "/v1/me/context",
    tags: ["Me"],
    summary: "Session, organizations, and accessible homes for the current user",
    security: [{ bearerAuth: [] }],
    responses: {
      200: {
        description: "OK",
        content: {
          "application/json": {
            schema: z.object({
              user: z.object({
                id: z.string(),
                email: z.string(),
                name: z.string().nullable(),
                image: z.string().nullable(),
              }),
              organizations: z.array(
                z.object({
                  id: z.string(),
                  name: z.string(),
                  slug: z.string().nullable(),
                  // The caller's role in this org (normalized: owner /
                  // member / guest). Guests have read-only access to all
                  // homes under the org.
                  role: z.enum(["owner", "member", "guest"]),
                }),
              ),
              activeOrganizationId: z.string().nullable(),
              homes: z.array(
                z.object({
                  id: z.string(),
                  organizationId: z.string(),
                  name: z.string(),
                  address: z.string().nullable(),
                }),
              ),
              defaultHomeId: z.string().nullable(),
            }),
          },
        },
      },
      401: { description: "Unauthorized" },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const userEmail = c.get("userEmail");
    const db = getDb(c.env.DB);

    // Source orgs + active-org + user profile from Drizzle directly so this
    // works under any auth path (cookie, bearer, MCP trust header). Better
    // Auth's org tables are mirrored in our schema via auth-codegen.
    const orgs = await db
      .select({
        id: schema.organization.id,
        name: schema.organization.name,
        slug: schema.organization.slug,
        role: schema.member.role,
      })
      .from(schema.organization)
      .innerJoin(schema.member, eq(schema.member.organizationId, schema.organization.id))
      .where(eq(schema.member.userId, userId));

    function normalizeRole(role: string): "owner" | "member" | "guest" {
      if (role === "owner" || role === "admin") return "owner";
      if (role === "guest") return "guest";
      return "member";
    }

    const [userRow] = await db
      .select({ name: schema.user.name, image: schema.user.image })
      .from(schema.user)
      .where(eq(schema.user.id, userId))
      .limit(1);
    if (!userRow) throw unauthorized();

    const [sessionRow] = await db
      .select({ activeOrganizationId: schema.session.activeOrganizationId })
      .from(schema.session)
      .where(eq(schema.session.userId, userId))
      .orderBy(desc(schema.session.expiresAt))
      .limit(1);
    const activeOrganizationId = sessionRow?.activeOrganizationId ?? null;

    let homes: { id: string; organizationId: string; name: string; address: string | null }[] = [];
    if (orgs.length > 0) {
      const orgIds = orgs.map((o) => o.id);
      const rows = await db
        .select({
          id: schema.homes.id,
          organizationId: schema.homes.organizationId,
          name: schema.homes.name,
          address: schema.homes.address,
        })
        .from(schema.homes)
        .where(inArray(schema.homes.organizationId, orgIds));
      homes = rows;
    }

    const [settings] = await db
      .select()
      .from(schema.userSettings)
      .where(eq(schema.userSettings.userId, userId))
      .limit(1);

    return c.json({
      user: {
        id: userId,
        email: userEmail,
        name: userRow.name ?? null,
        image: userRow.image ?? null,
      },
      organizations: orgs.map((o) => ({
        id: o.id,
        name: o.name,
        slug: o.slug ?? null,
        role: normalizeRole(o.role),
      })),
      activeOrganizationId,
      homes,
      defaultHomeId: settings?.defaultHomeId ?? null,
    });
  },
);

router.openapi(
  {
    method: "patch",
    path: "/v1/me/settings",
    tags: ["Me"],
    summary: "Update the current user's settings (default home).",
    security: [{ bearerAuth: [] }],
    request: {
      body: {
        content: {
          "application/json": {
            schema: z.object({
              defaultHomeId: z.string().nullable(),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: "OK",
        content: {
          "application/json": {
            schema: z.object({ defaultHomeId: z.string().nullable() }),
          },
        },
      },
      401: { description: "Unauthorized" },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const { defaultHomeId } = c.req.valid("json");
    const db = getDb(c.env.DB);

    // Validate that defaultHomeId belongs to a home in one of the caller's
    // orgs. Without this we'd accept any string — a curious attacker could
    // pin themselves to a foreign home id and break their own dashboard, but
    // also exposes us to defaultHomeId reuse exploits if requireAuth ever
    // trusts it without re-checking org membership.
    if (defaultHomeId !== null) {
      const memberOrgs = await db
        .select({ organizationId: schema.member.organizationId })
        .from(schema.member)
        .where(eq(schema.member.userId, userId));
      const orgIds = memberOrgs.map((m) => m.organizationId);
      const [home] = orgIds.length
        ? await db
            .select({ id: schema.homes.id })
            .from(schema.homes)
            .where(
              and(eq(schema.homes.id, defaultHomeId), inArray(schema.homes.organizationId, orgIds)),
            )
            .limit(1)
        : [];
      if (!home) {
        throw new ApiError(
          422,
          "VALIDATION_ERROR",
          "defaultHomeId must reference a home you have access to",
        );
      }
    }

    await db.insert(schema.userSettings).values({ userId, defaultHomeId }).onConflictDoUpdate({
      target: schema.userSettings.userId,
      set: { defaultHomeId },
    });

    return c.json({ defaultHomeId });
  },
);

// ─── Per-home onboarding state ───────────────────────────────────────────

const OnboardingResponse = z
  .object({
    welcomeDismissedAt: z.string().nullable(),
    counts: z.object({
      rooms: z.number().int(),
      tasks: z.number().int(),
      members: z.number().int(),
      documents: z.number().int(),
      carePlanInstalls: z.number().int(),
    }),
  })
  .openapi("OnboardingState");

router.openapi(
  {
    method: "get",
    path: "/v1/homes/{homeId}/me/onboarding",
    tags: ["Me"],
    summary: "Onboarding state and entity counts for the dashboard welcome card.",
    security: [{ bearerAuth: [] }],
    request: { params: z.object({ homeId: z.string() }) },
    responses: {
      200: { description: "OK", content: { "application/json": { schema: OnboardingResponse } } },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const { homeId } = c.req.valid("param");
    const db = getDb(c.env.DB);

    const [home] = await db
      .select({ organizationId: schema.homes.organizationId })
      .from(schema.homes)
      .where(eq(schema.homes.id, homeId))
      .limit(1);
    if (!home) throw new ApiError(404, "NOT_FOUND", "Home not found");

    const [[state], [roomsRow], [tasksRow], [membersRow], [documentsRow], [carePlansRow]] =
      await Promise.all([
        db
          .select()
          .from(schema.userHomeState)
          .where(
            and(eq(schema.userHomeState.userId, userId), eq(schema.userHomeState.homeId, homeId)),
          )
          .limit(1),
        db.select({ n: count() }).from(schema.rooms).where(eq(schema.rooms.homeId, homeId)),
        db.select({ n: count() }).from(schema.tasks).where(eq(schema.tasks.homeId, homeId)),
        db
          .select({ n: count() })
          .from(schema.member)
          .where(eq(schema.member.organizationId, home.organizationId)),
        db.select({ n: count() }).from(schema.documents).where(eq(schema.documents.homeId, homeId)),
        db
          .select({ n: count() })
          .from(schema.homeCarePlanInstallations)
          .where(eq(schema.homeCarePlanInstallations.homeId, homeId)),
      ]);

    return c.json({
      welcomeDismissedAt: state?.welcomeDismissedAt ? state.welcomeDismissedAt.toISOString() : null,
      counts: {
        rooms: roomsRow?.n ?? 0,
        tasks: tasksRow?.n ?? 0,
        members: membersRow?.n ?? 0,
        documents: documentsRow?.n ?? 0,
        carePlanInstalls: carePlansRow?.n ?? 0,
      },
    });
  },
);

router.openapi(
  {
    method: "post",
    path: "/v1/homes/{homeId}/me/dismiss-welcome",
    tags: ["Me"],
    summary: "Dismiss the dashboard welcome card for this home.",
    security: [{ bearerAuth: [] }],
    request: { params: z.object({ homeId: z.string() }) },
    responses: {
      200: {
        description: "OK",
        content: {
          "application/json": {
            schema: z.object({ welcomeDismissedAt: z.string() }),
          },
        },
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const { homeId } = c.req.valid("param");
    const db = getDb(c.env.DB);

    const now = new Date();
    await db
      .insert(schema.userHomeState)
      .values({ userId, homeId, welcomeDismissedAt: now })
      .onConflictDoUpdate({
        target: [schema.userHomeState.userId, schema.userHomeState.homeId],
        set: { welcomeDismissedAt: now },
      });

    return c.json({ welcomeDismissedAt: now.toISOString() });
  },
);

export default router;
