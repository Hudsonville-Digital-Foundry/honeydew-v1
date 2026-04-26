export interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  RATE_LIMITER: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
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
