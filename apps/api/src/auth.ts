import { apiKey } from "@better-auth/api-key";
import * as schema from "@honeydew/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, magicLink, mcp, organization } from "better-auth/plugins";
import { drizzle } from "drizzle-orm/d1";

import type { NotificationsServiceRpc } from "./types";

const PROD_BASE_URL = "https://api.honeydewdone.app";
const PROD_WEB_ORIGIN = "https://honeydewdone.app";
const PROD_MCP_ORIGIN = "https://mcp.honeydewdone.app";
const PROD_COOKIE_DOMAIN = ".honeydewdone.app";

export type AuthEnv = {
  DB: D1Database;
  /**
   * Public URL of the api worker. Production = https://api.honeydewdone.app.
   * Local dev = http://localhost:8787 (set via .dev.vars). Falls back to prod
   * if unset so production deploys keep working without a wrangler `vars` change.
   */
  BETTER_AUTH_URL?: string;
  /**
   * Public URL of the web app, used for trustedOrigins. Optional — localhost
   * is always trusted for local dev.
   */
  WEB_ORIGIN?: string;
  /**
   * Better Auth signing secret for session tokens. **Must** be set in prod via
   * `wrangler secret put BETTER_AUTH_SECRET`. If missing, Better Auth derives a
   * secret from the auth handler's path which is stable but not cryptographically
   * appropriate for production session signing. We warn at runtime when prod
   * starts up without it.
   */
  BETTER_AUTH_SECRET?: string;
  /**
   * Service binding to the notifications worker. Optional so the back-compat
   * `createAuth(D1Database)` callers still work — when missing, magic-link and
   * invitation emails fall back to console logging.
   */
  NOTIFICATIONS?: Fetcher & NotificationsServiceRpc;
};

/**
 * Create a Better Auth instance bound to a specific D1 database. Must be
 * called per-request because D1 bindings are request-scoped.
 *
 * All three callers (browser session cookie, service-binding forwarded cookie,
 * and API key in Authorization: Bearer) are validated through `auth.api.getSession()`.
 */
export function createAuth(env: AuthEnv | D1Database) {
  // Back-compat: callers that still pass a D1 directly get production defaults.
  const resolved: AuthEnv = "DB" in (env as object) ? (env as AuthEnv) : { DB: env as D1Database };

  const baseURL = resolved.BETTER_AUTH_URL ?? PROD_BASE_URL;
  const webOrigin = resolved.WEB_ORIGIN ?? PROD_WEB_ORIGIN;
  const isProd = baseURL === PROD_BASE_URL;
  const notifications = resolved.NOTIFICATIONS;

  if (isProd && !resolved.BETTER_AUTH_SECRET) {
    console.warn(
      "[auth] BETTER_AUTH_SECRET is not set — Better Auth will derive a secret from the path. Set via `wrangler secret put BETTER_AUTH_SECRET` in apps/api.",
    );
  }

  const db = drizzle(resolved.DB, { schema });

  return betterAuth({
    baseURL,
    secret: resolved.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "sqlite" }),

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      sendResetPassword: async ({ user, url }) => {
        // `url` resolves the reset token through the API and redirects to the
        // `redirectTo` the client passed to requestPasswordReset (the web's
        // /reset-password page).
        if (!notifications) {
          // Don't log the full URL — it carries a one-time reset token. Set up
          // the NOTIFICATIONS binding to receive the link via email locally.
          console.warn(
            `[auth] password reset requested for ${user.email}; NOTIFICATIONS binding missing — email not sent`,
          );
          return;
        }
        // Swallow send failures so a transient email transport hiccup doesn't
        // (a) leak account existence via differential errors and (b) break the
        // user's "check your inbox" success state. The structured log is the
        // signal for an operator to investigate.
        try {
          await notifications.sendPasswordReset({ email: user.email, url });
        } catch (err) {
          console.error("[auth] sendPasswordReset failed:", {
            email: user.email,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      },
    },

    plugins: [
      bearer(),
      magicLink({
        sendMagicLink: async ({ email, url }) => {
          if (!notifications) {
            // Don't log the full URL — it carries a one-time sign-in token.
            console.warn(
              `[auth] magic link requested for ${email}; NOTIFICATIONS binding missing — email not sent`,
            );
            return;
          }
          try {
            await notifications.sendMagicLink({ email, url });
          } catch (err) {
            console.error("[auth] sendMagicLink failed:", {
              email,
              error: err instanceof Error ? err.message : String(err),
            });
          }
        },
      }),
      organization({
        allowUserToCreateOrganization: true,
        sendInvitationEmail: async (data) => {
          const inviteUrl = `${webOrigin}/accept-invitation/${data.id}`;
          if (!notifications) {
            console.log(`[auth] org invitation for ${data.email}: ${inviteUrl}`);
            return;
          }
          const inviter = data.inviter.user;
          try {
            await notifications.sendOrgInvitation({
              to: data.email,
              inviterName: inviter.name || inviter.email,
              inviterEmail: inviter.email,
              organizationName: data.organization.name,
              inviteUrl,
              expiresAt:
                data.invitation.expiresAt instanceof Date
                  ? data.invitation.expiresAt.toISOString()
                  : (data.invitation.expiresAt as string | undefined),
              role: data.role,
            });
          } catch (err) {
            // Unlike magic-link / reset, the invite UX *does* expect the
            // sender to learn about a hard failure (so they can resend or
            // cancel). Re-throw — Better Auth will surface it to the caller.
            console.error("[auth] sendOrgInvitation failed:", {
              to: data.email,
              error: err instanceof Error ? err.message : String(err),
            });
            throw err;
          }
        },
      }),
      apiKey(),
      // OAuth 2.1 + PKCE provider for MCP clients. Discovery routes:
      //   /.well-known/oauth-authorization-server
      //   /.well-known/oauth-protected-resource
      // Authorization endpoints live under /api/auth/mcp/*. The mcp worker
      // validates Bearer tokens by calling back through this instance.
      //
      // `resource` advertises the actual MCP server origin in the
      // protected-resource metadata. Per RFC 9728 strict validation (which
      // Claude Code's MCP SDK enforces), the `resource` value must match the
      // origin the client is calling — that's the mcp worker, not this api.
      mcp({
        loginPage: `${webOrigin}/login`,
        resource: isProd ? PROD_MCP_ORIGIN : "http://localhost:8789",
      }),
    ],

    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true },
    },

    advanced: {
      cookiePrefix: "honeydew",
      // Cross-subdomain cookies only make sense for the prod *.honeydewdone.app
      // setup. On localhost the browser refuses Domain= attributes that don't
      // match the host, so leaving it on breaks every auth flow in dev.
      ...(isProd
        ? {
            crossSubDomainCookies: {
              enabled: true,
              domain: PROD_COOKIE_DOMAIN,
            },
          }
        : {}),
    },

    trustedOrigins: [webOrigin, "https://www.honeydewdone.app", "http://localhost:3000"],
  });
}

export type Auth = ReturnType<typeof createAuth>;
