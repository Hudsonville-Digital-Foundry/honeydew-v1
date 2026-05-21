import * as schema from "@honeydew/db";
import { eq } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { createAuth } from "../auth";
import { getDb } from "../lib/db";
import { unauthorized } from "../lib/errors";
import type { AppEnv } from "../types";

/**
 * Validate the caller's session and attach `userId`/`userEmail` to the context.
 *
 * Accepts:
 * - `Authorization: Bearer <token>` (session token or API key)
 * - Session cookie (set by Better Auth on `.honeydewdone.app`)
 * - Service-trust headers from the mcp worker (see below)
 *
 * Skips auth for:
 * - the public report endpoint (`/v1/report/*`)
 * - GET requests for avatar streams (`/v1/uploads/avatar/{userId}`) so the URL
 *   works in emails and other unauthenticated contexts
 * - GET requests for home image streams (`/v1/uploads/home-image/{homeId}`)
 *   for the same reason — the URL is rendered in <img src> from any context
 *
 * MCP service trust:
 *   Better Auth's `@better-auth/oauth-provider` plugin issues asymmetrically-
 *   signed JWT access tokens that `getSession()` doesn't validate (different
 *   format from session bearer tokens). The mcp worker validates those tokens
 *   itself against the JWKS published at /api/auth/jwks, then forwards the
 *   request via service binding with two headers:
 *     X-Honeydew-MCP-Auth: <MCP_SERVICE_SECRET>  — proves the call
 *       originated from our trusted service binding.
 *     X-Honeydew-MCP-User: <userId>              — the verified `sub`.
 *   When both match, we skip Better Auth and act as the named user.
 */
export const authMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.path.startsWith("/v1/report/")) {
    return next();
  }
  if (c.req.method === "GET" && c.req.path.startsWith("/v1/uploads/avatar/")) {
    return next();
  }
  if (c.req.method === "GET" && c.req.path.startsWith("/v1/uploads/home-image/")) {
    return next();
  }
  // Public marketing endpoint — needs to be cache-friendly and reachable
  // anonymously so the pricing page can render the live founder counter.
  if (c.req.method === "GET" && c.req.path === "/v1/billing/founder-spots") {
    return next();
  }

  // Trusted-service path: mcp worker has already validated an OAuth token.
  const mcpAuth = c.req.header("x-honeydew-mcp-auth");
  const mcpUser = c.req.header("x-honeydew-mcp-user");
  if (mcpAuth && mcpUser && c.env.MCP_SERVICE_SECRET && mcpAuth === c.env.MCP_SERVICE_SECRET) {
    const db = getDb(c.env.DB);
    const [user] = await db
      .select({ id: schema.user.id, email: schema.user.email })
      .from(schema.user)
      .where(eq(schema.user.id, mcpUser))
      .limit(1);
    if (!user) throw unauthorized();
    c.set("userId", user.id);
    c.set("userEmail", user.email);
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
