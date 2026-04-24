import * as schema from "@honeydew/db";
import { and, eq } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { getDb } from "../lib/db";
import { forbidden } from "../lib/errors";
import type { AppEnv } from "../types";

/**
 * Verify the authenticated user is a member of the `:homeId` path param,
 * and attach `userRole` to the context for downstream owner-only checks.
 *
 * Assumes `authMiddleware` has already run and set `userId`.
 */
export const homeMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const homeId = c.req.param("homeId");
  if (!homeId) {
    throw forbidden("Missing homeId in path");
  }

  const userId = c.get("userId");
  const db = getDb(c.env.DB);

  const [membership] = await db
    .select()
    .from(schema.homeMembers)
    .where(and(eq(schema.homeMembers.homeId, homeId), eq(schema.homeMembers.userId, userId)))
    .limit(1);

  if (!membership) {
    throw forbidden("Not a member of this home");
  }

  c.set("userRole", membership.role);
  return next();
});

/** Helper — throws unless the current context has the owner role. */
export function requireOwner(role: "owner" | "member" | "guest"): void {
  if (role !== "owner") {
    throw forbidden("Owner role required");
  }
}
