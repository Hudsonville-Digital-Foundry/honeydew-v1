import * as schema from "@honeydew/db";
import { eq } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { createAuth } from "../auth";
import { getDb } from "../lib/db";
import { forbidden, notFound } from "../lib/errors";
import type { AppEnv } from "../types";

/**
 * Verify the authenticated user is a member of the organization that owns
 * `:homeId`, and attach `userRole` (their role in that org) to the context.
 *
 * Roles are sourced from the Better Auth organization plugin. Drizzle has no
 * relation to the org tables — Better Auth manages them itself.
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

  const auth = createAuth(c.env.DB);
  const headers = c.req.raw.headers;

  type Member = { userId: string; role: string };
  const members = ((await auth.api.listMembers({
    headers,
    query: { organizationId: home.organizationId },
  })) ?? []) as { members?: Member[] } | Member[];

  const list: Member[] = Array.isArray(members) ? members : (members.members ?? []);
  const me = list.find((m) => m.userId === userId);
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
