import { apiKey } from "@better-auth/api-key";
import * as schema from "@honeydew/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, magicLink, organization } from "better-auth/plugins";
import { drizzle } from "drizzle-orm/d1";

/**
 * Create a Better Auth instance bound to a specific D1 database.
 * Must be called per-request because D1 bindings are request-scoped.
 *
 * All three callers (browser session cookie, service-binding forwarded cookie,
 * and API key in Authorization: Bearer) are validated through `auth.api.getSession()`.
 */
export function createAuth(d1: D1Database) {
  const db = drizzle(d1, { schema });

  return betterAuth({
    baseURL: "https://api.honeydewdone.app",
    database: drizzleAdapter(db, { provider: "sqlite" }),

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
    },

    plugins: [
      bearer(),
      magicLink({
        sendMagicLink: async ({ email, url }) => {
          // Notifications worker owns actual email delivery.
          // This is a no-op stub; the magic-link URL is logged for dev.
          console.log(`[auth] magic link for ${email}: ${url}`);
        },
      }),
      organization({
        allowUserToCreateOrganization: true,
        sendInvitationEmail: async (data) => {
          // TODO: route through the notifications worker / SendGrid.
          console.log(`[auth] org invitation for ${data.email}: ${data.id}`);
        },
      }),
      apiKey(),
    ],

    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true },
    },

    advanced: {
      cookiePrefix: "honeydew",
      crossSubDomainCookies: {
        enabled: true,
        domain: ".honeydewdone.app",
      },
    },

    trustedOrigins: ["https://honeydewdone.app", "http://localhost:3000"],
  });
}

export type Auth = ReturnType<typeof createAuth>;
