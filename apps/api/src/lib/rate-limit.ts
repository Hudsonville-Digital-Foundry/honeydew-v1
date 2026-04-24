import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types";
import { ApiError } from "./errors";

/**
 * Apply the Cloudflare native RateLimit binding.
 *
 * Keying:
 * - Authenticated routes key by `userId` (set by authMiddleware)
 * - Public routes key by client IP (CF-Connecting-IP header)
 *
 * On breach, throws an ApiError with 429; Cloudflare's binding doesn't
 * expose a Retry-After value, so we advertise a flat 60s (matches the
 * binding's configured period in wrangler.jsonc).
 */
export const rateLimitMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const userId = c.get("userId");
  const key =
    userId ?? c.req.header("CF-Connecting-IP") ?? c.req.header("X-Forwarded-For") ?? "anonymous";

  const result = await c.env.RATE_LIMITER.limit({ key });
  if (!result.success) {
    c.header("Retry-After", "60");
    throw new ApiError(429, "RATE_LIMITED", "Too many requests");
  }

  return next();
});
