import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { magicLink } from "better-auth/plugins";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "@honeydew/db";

/**
 * Create a Better Auth instance bound to a specific D1 database.
 *
 * We create this per-request rather than at module level because
 * Cloudflare D1 bindings are request-scoped — they live on `env.DB`
 * from getCloudflareContext(), which is only available inside a handler.
 */
export function createAuth(d1: D1Database) {
  const db = drizzle(d1, { schema });

  return betterAuth({
    database: drizzleAdapter(db, { provider: "sqlite" }),

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false, // enable post-launch with SendGrid
    },

    plugins: [
      magicLink({
        sendMagicLink: async ({ email, url }) => {
          // TODO: wire up SendGrid
          // For now, log to console in dev
          console.log(`[auth] magic link for ${email}: ${url}`);
        },
      }),
    ],

    session: {
      expiresIn: 60 * 60 * 24 * 30, // 30 days
      updateAge: 60 * 60 * 24,       // refresh if older than 1 day
    },

    trustedOrigins: [
      process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
