import * as schema from "@honeydew/db";
import { OpenAPIHono, z } from "@hono/zod-openapi";
import { and, eq, inArray } from "drizzle-orm";
import { createAuth } from "../auth";
import { getDb } from "../lib/db";
import { ApiError, unauthorized } from "../lib/errors";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();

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

    const auth = createAuth(c.env);
    const headers = c.req.raw.headers;

    const session = await auth.api.getSession({ headers });
    if (!session) throw unauthorized();

    const orgsRaw = (await auth.api.listOrganizations({ headers })) ?? [];
    const orgs = orgsRaw.map((o) => ({
      id: o.id,
      name: o.name,
      slug: o.slug ?? null,
    }));

    const activeOrganizationId =
      (session.session as { activeOrganizationId?: string | null }).activeOrganizationId ?? null;

    const db = getDb(c.env.DB);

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
        name: session.user.name ?? null,
        image: session.user.image ?? null,
      },
      organizations: orgs,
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
      const auth = createAuth(c.env);
      const orgs = (await auth.api.listOrganizations({ headers: c.req.raw.headers })) ?? [];
      const orgIds = orgs.map((o) => o.id);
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

export default router;
