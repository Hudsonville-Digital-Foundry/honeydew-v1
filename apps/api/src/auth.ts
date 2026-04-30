import { apiKey } from "@better-auth/api-key";
import * as schema from "@honeydew/db";
import { checkout, polar, portal, webhooks } from "@polar-sh/better-auth";
import { Polar } from "@polar-sh/sdk";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer, magicLink, mcp, organization } from "better-auth/plugins";
import { eq } from "drizzle-orm";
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
  /**
   * Polar credentials. When all three are set we mount the Polar plugin which
   * exposes /api/auth/checkout, /api/auth/portal, and /api/auth/polar/webhooks.
   * Local dev without Polar can leave these unset — billing flows simply
   * won't be available, but the rest of auth keeps working.
   */
  POLAR_ACCESS_TOKEN?: string;
  POLAR_WEBHOOK_SECRET?: string;
  POLAR_SERVER?: "sandbox" | "production";
  /**
   * Polar product IDs for the four SKUs. Captured from the Polar dashboard
   * after products are created. Used both as the slug-mapped product list for
   * checkout and to identify which plan a webhook event belongs to.
   */
  POLAR_PRODUCT_FAMILY_MONTHLY?: string;
  POLAR_PRODUCT_FAMILY_ANNUAL?: string;
  POLAR_PRODUCT_FOUNDER_MONTHLY?: string;
  POLAR_PRODUCT_FOUNDER_ANNUAL?: string;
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

    user: {
      deleteUser: {
        enabled: true,
        // The email-retype confirm dialog on /profile is the friction we
        // want; Better Auth's default freshAge gate (signed-in within the
        // last day) would block users who've been logged in longer. Set
        // freshAge to 0 to disable that check — security-equivalent to the
        // confirmation step we already enforce client-side.
        freshAge: 0,
        // Refuse to hard-delete a user who would orphan a multi-member org.
        // Personal/sole-self orgs are deleted alongside the user (cascade
        // through homes and the rest of the schema).
        beforeDelete: async (user) => {
          // Find every org where this user is a member, with the role and
          // the count of total members in that org.
          const memberships = await db
            .select({
              organizationId: schema.member.organizationId,
              role: schema.member.role,
            })
            .from(schema.member)
            .where(eq(schema.member.userId, user.id));

          for (const m of memberships) {
            if (m.role !== "owner" && m.role !== "admin") continue;
            // For each org where this user is owner/admin, check whether
            // any other owner/admin exists. If not, and there are other
            // members, refuse — they'd be orphaned.
            const others = await db
              .select({ userId: schema.member.userId, role: schema.member.role })
              .from(schema.member)
              .where(eq(schema.member.organizationId, m.organizationId));
            const otherOwners = others.filter(
              (o) => o.userId !== user.id && (o.role === "owner" || o.role === "admin"),
            );
            const otherMembers = others.filter((o) => o.userId !== user.id);
            if (otherMembers.length > 0 && otherOwners.length === 0) {
              throw new Error(
                "Transfer ownership of your household to another admin before deleting your account.",
              );
            }
            // Sole owner with no other members: delete the org and its
            // homes. The `homes` table has no FK to `organization` (the org
            // plugin manages that table), so we delete homes manually
            // first — they cascade to all home-scoped data. org_billing
            // cascades on the org delete itself.
            if (otherMembers.length === 0) {
              await db
                .delete(schema.homes)
                .where(eq(schema.homes.organizationId, m.organizationId));
              await db
                .delete(schema.organization)
                .where(eq(schema.organization.id, m.organizationId));
            }
          }
        },
      },
    },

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
      ...buildPolarPlugin(resolved, webOrigin),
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

/**
 * Mount the Polar plugin only when credentials are configured. Returns an
 * empty array in environments without Polar set up (e.g. local dev that
 * doesn't need billing flows) so auth still boots.
 *
 * The plugin exposes:
 *   POST /api/auth/checkout         — start a Polar checkout (returns redirect)
 *   GET  /api/auth/portal           — open the Polar customer portal
 *   POST /api/auth/polar/webhooks   — receive Polar webhook events
 *
 * Webhook handlers are intentionally no-ops in this PR — subsequent PRs (#93
 * onward) attach the real subscription state mirroring logic.
 */
function buildPolarPlugin(env: AuthEnv, webOrigin: string) {
  if (!env.POLAR_ACCESS_TOKEN) return [];

  const db = drizzle(env.DB, { schema });

  // Map productId -> our internal plan slug. Used by webhook handlers to know
  // which plan a subscription event is for. Founder vs standard is derived
  // from this mapping, not from a separate metadata read.
  const productIdToPlan: Record<
    string,
    "family_monthly" | "family_annual" | "founder_monthly" | "founder_annual"
  > = {};
  if (env.POLAR_PRODUCT_FAMILY_MONTHLY) {
    productIdToPlan[env.POLAR_PRODUCT_FAMILY_MONTHLY] = "family_monthly";
  }
  if (env.POLAR_PRODUCT_FAMILY_ANNUAL) {
    productIdToPlan[env.POLAR_PRODUCT_FAMILY_ANNUAL] = "family_annual";
  }
  if (env.POLAR_PRODUCT_FOUNDER_MONTHLY) {
    productIdToPlan[env.POLAR_PRODUCT_FOUNDER_MONTHLY] = "founder_monthly";
  }
  if (env.POLAR_PRODUCT_FOUNDER_ANNUAL) {
    productIdToPlan[env.POLAR_PRODUCT_FOUNDER_ANNUAL] = "founder_annual";
  }

  const products: { productId: string; slug: string }[] = [];
  if (env.POLAR_PRODUCT_FAMILY_MONTHLY) {
    products.push({ productId: env.POLAR_PRODUCT_FAMILY_MONTHLY, slug: "family_monthly" });
  }
  if (env.POLAR_PRODUCT_FAMILY_ANNUAL) {
    products.push({ productId: env.POLAR_PRODUCT_FAMILY_ANNUAL, slug: "family_annual" });
  }
  if (env.POLAR_PRODUCT_FOUNDER_MONTHLY) {
    products.push({ productId: env.POLAR_PRODUCT_FOUNDER_MONTHLY, slug: "founder_monthly" });
  }
  if (env.POLAR_PRODUCT_FOUNDER_ANNUAL) {
    products.push({ productId: env.POLAR_PRODUCT_FOUNDER_ANNUAL, slug: "founder_annual" });
  }

  const polarPlugins: Parameters<typeof polar>[0]["use"] = [
    checkout({
      products,
      successUrl: `${webOrigin}/upgrade?success=true`,
      authenticatedUsersOnly: true,
    }),
    portal(),
  ];

  if (env.POLAR_WEBHOOK_SECRET) {
    polarPlugins.push(
      webhooks({
        secret: env.POLAR_WEBHOOK_SECRET,
        // Subscription created — checkout completed, sub is being set up.
        // The activation event (`onSubscriptionActive`) is the right place to
        // flip status='active', but we also mirror plan + customer linkage
        // here so the data is correct even if we miss the active event.
        onSubscriptionCreated: async (payload) => {
          const sub = payload.data;
          const orgId = (sub.metadata?.organizationId as string | undefined) ?? null;
          if (!orgId) {
            console.error("[polar] subscription.created without organizationId metadata", {
              subscriptionId: sub.id,
            });
            return;
          }
          const plan = productIdToPlan[sub.productId] ?? null;
          const isFounder = plan === "founder_monthly" || plan === "founder_annual";
          await db
            .update(schema.orgBilling)
            .set({
              polarSubscriptionId: sub.id,
              polarCustomerId: sub.customerId,
              plan,
              isFounder,
              currentPeriodEndsAt: sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null,
              cancelAtPeriodEnd: sub.cancelAtPeriodEnd ?? false,
              updatedAt: new Date(),
            })
            .where(eq(schema.orgBilling.organizationId, orgId));
        },
        // Subscription is now active and billable — the moment the user
        // actually has Family entitlements. Webhook fires on first activation
        // and on resumption from past_due.
        onSubscriptionActive: async (payload) => {
          const sub = payload.data;
          const orgId = (sub.metadata?.organizationId as string | undefined) ?? null;
          if (!orgId) return;
          await db
            .update(schema.orgBilling)
            .set({
              status: "active",
              currentPeriodEndsAt: sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null,
              cancelAtPeriodEnd: sub.cancelAtPeriodEnd ?? false,
              updatedAt: new Date(),
            })
            .where(eq(schema.orgBilling.organizationId, orgId));
        },
        onSubscriptionUpdated: async () => {
          // Wired in #96: handle plan changes + lifetime founder lock.
        },
        onSubscriptionCanceled: async () => {
          // Wired in #96: status='canceled'.
        },
        onCustomerStateChanged: async () => {
          // Wired in #96: sync polarCustomerId fallback path.
        },
      }),
    );
  }

  return [
    polar({
      client: new Polar({
        accessToken: env.POLAR_ACCESS_TOKEN,
        server: env.POLAR_SERVER ?? "sandbox",
      }),
      createCustomerOnSignUp: true,
      use: polarPlugins as Parameters<typeof polar>[0]["use"],
    }),
  ];
}
