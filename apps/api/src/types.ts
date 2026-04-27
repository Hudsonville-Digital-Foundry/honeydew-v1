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

export interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  RATE_LIMITER: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
  NOTIFICATIONS: Fetcher & NotificationsServiceRpc;
  /** Public URL of this worker. Defaults to production if unset. */
  BETTER_AUTH_URL?: string;
  /** Public URL of the web app, added to trustedOrigins. */
  WEB_ORIGIN?: string;
}

export type Variables = {
  userId: string;
  userEmail: string;
  userRole: "owner" | "member" | "guest";
};

export type AppEnv = { Bindings: Env; Variables: Variables };
