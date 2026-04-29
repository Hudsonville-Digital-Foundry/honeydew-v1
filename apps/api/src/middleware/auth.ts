import { createMiddleware } from "hono/factory";
import { createAuth } from "../auth";
import { unauthorized } from "../lib/errors";
import type { AppEnv } from "../types";

/**
 * Validate the caller's session and attach `userId`/`userEmail` to the context.
 *
 * Accepts either:
 * - `Authorization: Bearer <token>` (session token or API key)
 * - Session cookie (set by Better Auth on `.honeydewdone.app`)
 *
 * Skips auth for:
 * - the public report endpoint (`/v1/report/*`)
 * - GET requests for avatar streams (`/v1/uploads/avatar/{userId}`) so the URL
 *   works in emails and other unauthenticated contexts
 */
export const authMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.path.startsWith("/v1/report/")) {
    return next();
  }
  if (c.req.method === "GET" && c.req.path.startsWith("/v1/uploads/avatar/")) {
    return next();
  }

  const auth = createAuth(c.env);
  const session = await auth.api.getSession({ headers: c.req.raw.headers });

  if (!session?.user) {
    throw unauthorized();
  }

  c.set("userId", session.user.id);
  c.set("userEmail", session.user.email);
  return next();
});
