import type { NotificationCategory } from "@honeydew/core";

export type NotificationsServiceRpc = {
  sendMagicLink: (input: {
    email: string;
    url: string;
    expiresIn?: string;
  }) => Promise<{ ok: true }>;
  sendPasswordReset: (input: {
    email: string;
    url: string;
    expiresIn?: string;
  }) => Promise<{ ok: true }>;
  sendOrgInvitation: (input: {
    to: string;
    inviterName: string;
    inviterEmail: string;
    organizationName: string;
    inviteUrl: string;
    expiresAt?: string;
    role?: string;
  }) => Promise<{ ok: true }>;
  sendEmail: (input: {
    to: string | { email: string; name?: string };
    subject: string;
    html: string;
    text: string;
    from?: string | { email: string; name?: string };
    replyTo?: string;
  }) => Promise<{ ok: true }>;
  sendWeeklyDigest: () => Promise<unknown>;
  enqueue: (input: {
    userId: string;
    homeId?: string | null;
    category: NotificationCategory;
    title: string;
    body?: string;
    link?: string;
    metadata?: Record<string, unknown>;
  }) => Promise<unknown>;
};

type RateLimiter = { limit: (options: { key: string }) => Promise<{ success: boolean }> };

export interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  /** Per-user limiter for /v1/* (authenticated app traffic). 100/60s. */
  RATE_LIMITER: RateLimiter;
  /** Per-IP strict limiter for sign-in / sign-up / forgot-password. 10/60s. */
  AUTH_STRICT_LIMITER: RateLimiter;
  /** Per-IP looser limiter for token verification + session endpoints. 30/60s. */
  AUTH_VERIFY_LIMITER: RateLimiter;
  /** Per-token limiter for the public /v1/report/:token endpoint. 60/hour. */
  REPORT_LIMITER: RateLimiter;
  NOTIFICATIONS: Fetcher & NotificationsServiceRpc;
  /** Public URL of this worker. Defaults to production if unset. */
  BETTER_AUTH_URL?: string;
  /** Better Auth signing secret (set via `wrangler secret put BETTER_AUTH_SECRET`). */
  BETTER_AUTH_SECRET?: string;
  /** Public URL of the web app, added to trustedOrigins. */
  WEB_ORIGIN?: string;
  /**
   * Shared secret with the mcp worker. When the mcp worker forwards a
   * pre-validated OAuth user via service binding, it includes this secret
   * so authMiddleware can trust the X-Honeydew-MCP-User header without
   * re-validating the token. Set via `wrangler secret put MCP_SERVICE_SECRET`.
   */
  MCP_SERVICE_SECRET?: string;
  /** Polar billing — see apps/api/src/auth.ts for the conditional plugin wiring. */
  POLAR_ACCESS_TOKEN?: string;
  POLAR_WEBHOOK_SECRET?: string;
  POLAR_SERVER?: "sandbox" | "production";
  POLAR_PRODUCT_FAMILY_MONTHLY?: string;
  POLAR_PRODUCT_FAMILY_ANNUAL?: string;
  POLAR_PRODUCT_FOUNDER_MONTHLY?: string;
  POLAR_PRODUCT_FOUNDER_ANNUAL?: string;
}

export type Variables = {
  userId: string;
  userEmail: string;
  userRole: "owner" | "member" | "guest";
};

export type AppEnv = { Bindings: Env; Variables: Variables };
