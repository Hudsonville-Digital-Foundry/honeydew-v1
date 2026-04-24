export interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  RATE_LIMITER: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
}

export type Variables = {
  userId: string;
  userEmail: string;
  userRole: "owner" | "member" | "guest";
};

export type AppEnv = { Bindings: Env; Variables: Variables };
