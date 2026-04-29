import * as schema from "@honeydew/db";
import { and, eq } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { getDb } from "../lib/db";
import { forbidden, notFound } from "../lib/errors";
import type { AppEnv } from "../types";

/**
 * Verify the authenticated user is a member of the organization that owns
 * `:homeId`, and attach `userRole` (their role in that org) to the context.
 *
 * Sources the role directly from the `member` table (mirrored in Drizzle via
 * the auth-codegen schema) instead of going through `auth.api.listMembers`.
 * That avoids a Better Auth session lookup, so this middleware works under
 * the MCP trust-header path (where there's no session cookie or bearer
 * token, just the resolved userId).
 *
 * Assumes `authMiddleware` has already run and set `userId`.
 */
export const homeMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const homeId = c.req.param("homeId");
  if (!homeId) throw forbidden("Missing homeId in path");

  const userId = c.get("userId");
  const db = getDb(c.env.DB);

  const [home] = await db
    .select({ organizationId: schema.homes.organizationId })
    .from(schema.homes)
    .where(eq(schema.homes.id, homeId))
    .limit(1);
  if (!home) throw notFound("Home");

  const [me] = await db
    .select({ role: schema.member.role })
    .from(schema.member)
    .where(
      and(eq(schema.member.organizationId, home.organizationId), eq(schema.member.userId, userId)),
    )
    .limit(1);
  if (!me) throw forbidden("Not a member of this home");

  c.set("userRole", normalizeRole(me.role));
  return next();
});

/**
 * Better Auth org roles default to "owner" / "admin" / "member". We squash
 * them into the legacy three-tier owner/member/guest used elsewhere in the
 * api so existing role-gated logic keeps working without per-call updates.
 */
function normalizeRole(role: string): "owner" | "member" | "guest" {
  if (role === "owner") return "owner";
  if (role === "admin") return "owner";
  if (role === "guest") return "guest";
  return "member";
}

/** Helper — throws unless the current context has the owner role. */
export function requireOwner(role: "owner" | "member" | "guest"): void {
  if (role !== "owner") throw forbidden("Owner role required");
}
