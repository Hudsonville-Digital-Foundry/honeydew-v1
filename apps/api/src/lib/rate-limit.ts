import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types";
import { ApiError } from "./errors";

function clientIp(headers: Headers): string {
  return headers.get("CF-Connecting-IP") ?? headers.get("X-Forwarded-For") ?? "anonymous";
}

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
  const key = userId ?? clientIp(c.req.raw.headers);

  const result = await c.env.RATE_LIMITER.limit({ key });
  if (!result.success) {
    c.header("Retry-After", "60");
    throw new ApiError(429, "RATE_LIMITED", "Too many requests");
  }

  return next();
});

// Path prefixes (relative to the /api/auth base) that need the stricter
// limiter. These are the credential-stuffing / enumeration vectors.
const STRICT_PREFIXES = [
  "/sign-in",
  "/sign-up",
  "/forget-password",
  "/reset-password",
  "/change-password",
];

/**
 * Per-IP rate limiter for `/api/auth/*` (Better Auth handler routes).
 *
 * Sign-in, sign-up, and password-reset endpoints get the strict limiter
 * (10/60s) to block brute force. Token verification, session reads, and
 * all other auth subroutes get the looser limiter (30/60s).
 */
export const authRateLimitMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const ip = clientIp(c.req.raw.headers);
  // Strip the /api/auth prefix to compare against STRICT_PREFIXES.
  const subpath = c.req.path.replace(/^\/api\/auth/, "");
  const limiter = STRICT_PREFIXES.some((p) => subpath.startsWith(p))
    ? c.env.AUTH_STRICT_LIMITER
    : c.env.AUTH_VERIFY_LIMITER;

  const result = await limiter.limit({ key: ip });
  if (!result.success) {
    c.header("Retry-After", "60");
    throw new ApiError(429, "RATE_LIMITED", "Too many requests");
  }

  return next();
});
