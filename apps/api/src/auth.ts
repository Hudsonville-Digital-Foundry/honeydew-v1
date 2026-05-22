import { apiKey } from "@better-auth/api-key";
import { oauthProvider } from "@better-auth/oauth-provider";
import {
  ac,
  BILLING_PLAN_SLUGS,
  type BillingPlanSlug,
  deriveSubscriptionTier,
  isFounderPlan,
  mapPolarSubscriptionStatus,
  type OrgBillingStatus,
  orgRoles,
  POLAR_PRODUCT_ENV_KEYS,
} from "@honeydew/core";
import * as schema from "@honeydew/db";
import { checkout, polar, portal, webhooks } from "@polar-sh/better-auth";
import { Polar } from "@polar-sh/sdk";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { symmetricDecrypt } from "better-auth/crypto";
import { bearer, jwt, magicLink, organization } from "better-auth/plugins";
import { and, count, desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { importJWK, SignJWT } from "jose";

import { invalidateMembershipCache } from "./middleware/home";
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
        // Custom access-control + roles. The `guest` role is the new
        // read-only tier added for tenants and other people who need to
        // see the home but shouldn't change anything. Read-only enforcement
        // for guests lives in `apps/api/src/middleware/home.ts`; this
        // registration is what makes `inviteMember({ role: "guest" })`
        // type-safe and stored verbatim.
        ac,
        roles: orgRoles,
        allowUserToCreateOrganization: true,
        membershipLimit: async (_user, organization) => {
          const [row] = await db
            .select({
              status: schema.orgBilling.status,
              isFounder: schema.orgBilling.isFounder,
            })
            .from(schema.orgBilling)
            .where(eq(schema.orgBilling.organizationId, organization.id))
            .limit(1);
          const tier = deriveSubscriptionTier(
            (row?.status ?? "free") as OrgBillingStatus,
            row?.isFounder ?? false,
          );
          return tier === "free" ? 1 : 100;
        },
        organizationHooks: {
          beforeCreateInvitation: async ({ organization, inviter }) => {
            // Defense-in-depth: even though the access-control config gives
            // guests no `invitation: ["create"]` permission, this guard
            // explicitly rejects guest inviters so a Better Auth typing /
            // enforcement gap can't silently allow privilege escalation.
            const [inviterMembership] = await db
              .select({ role: schema.member.role })
              .from(schema.member)
              .where(
                and(
                  eq(schema.member.organizationId, organization.id),
                  eq(schema.member.userId, inviter.id),
                ),
              )
              .limit(1);
            if (inviterMembership?.role === "guest") {
              throw APIError.from("FORBIDDEN", {
                message: "Guest accounts cannot invite other members.",
                code: "FORBIDDEN",
              } as { code: string; message: string } & Record<string, unknown>);
            }

            const [billingRow] = await db
              .select({
                status: schema.orgBilling.status,
                isFounder: schema.orgBilling.isFounder,
              })
              .from(schema.orgBilling)
              .where(eq(schema.orgBilling.organizationId, organization.id))
              .limit(1);
            const tier = deriveSubscriptionTier(
              (billingRow?.status ?? "free") as OrgBillingStatus,
              billingRow?.isFounder ?? false,
            );
            if (tier !== "free") return;

            const [mRow] = await db
              .select({ n: count() })
              .from(schema.member)
              .where(eq(schema.member.organizationId, organization.id));
            const [iRow] = await db
              .select({ n: count() })
              .from(schema.invitation)
              .where(
                and(
                  eq(schema.invitation.organizationId, organization.id),
                  eq(schema.invitation.status, "pending"),
                ),
              );
            const occupied = (mRow?.n ?? 0) + (iRow?.n ?? 0);
            if (occupied >= 1) {
              throw APIError.from("FORBIDDEN", {
                message:
                  "The free plan includes one household member. Upgrade to invite more people.",
                code: "FREE_TIER_LIMIT",
              } as { code: string; message: string } & Record<string, unknown>);
            }
          },
          // Same defense-in-depth for role mutations: a guest must not be
          // able to promote themselves (or anyone else) to owner. The empty
          // `ac` for guest *should* prevent this; the explicit guard makes
          // it impossible regardless of access-control config drift.
          beforeUpdateMemberRole: async ({ organization, user }) => {
            const [actor] = await db
              .select({ role: schema.member.role })
              .from(schema.member)
              .where(
                and(
                  eq(schema.member.organizationId, organization.id),
                  eq(schema.member.userId, user.id),
                ),
              )
              .limit(1);
            if (actor?.role === "guest") {
              throw APIError.from("FORBIDDEN", {
                message: "Guest accounts cannot change member roles.",
                code: "FORBIDDEN",
              } as { code: string; message: string } & Record<string, unknown>);
            }
          },
          beforeRemoveMember: async ({ organization, user }) => {
            const [actor] = await db
              .select({ role: schema.member.role })
              .from(schema.member)
              .where(
                and(
                  eq(schema.member.organizationId, organization.id),
                  eq(schema.member.userId, user.id),
                ),
              )
              .limit(1);
            if (actor?.role === "guest") {
              throw APIError.from("FORBIDDEN", {
                message: "Guest accounts cannot remove members.",
                code: "FORBIDDEN",
              } as { code: string; message: string } & Record<string, unknown>);
            }
          },
          // Cache invalidation hooks. The per-isolate membership cache in
          // homeMiddleware (DVFLW-290) holds role for 60s — without these
          // hooks, a demote (e.g. admin → guest) leaves the demoted user
          // with full write access for up to 60s on every isolate they hit.
          // Same for removals: a removed member could keep mutating until
          // the cache expires.
          afterUpdateMemberRole: async ({ organization, member }) => {
            invalidateMembershipCache({
              organizationId: organization.id,
              userId: member.userId,
            });
          },
          afterRemoveMember: async ({ organization, member }) => {
            invalidateMembershipCache({
              organizationId: organization.id,
              userId: member.userId,
            });
          },
        },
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
      // JWT plugin issues asymmetrically-signed JWT access tokens for the
      // OAuth provider below; the mcp worker verifies them locally against
      // the JWKS at /api/auth/jwks (no callback per request).
      //
      // Use RS256 instead of the plugin's default EdDSA — Claude.ai's MCP
      // client (and most OAuth clients) universally supports RS256.
      //
      // `jwt.sign` is a custom signer because Better Auth's built-in signer
      // doesn't set the `typ` header — but RFC 9068 (JWT Profile for OAuth
      // 2.0 Access Tokens) REQUIRES access tokens to carry `typ: "at+jwt"`,
      // and the MCP authorization spec inherits this. Without it, strict
      // clients (Claude.ai) silently reject the token and refuse to forward
      // the bearer to the resource server.
      //
      // We distinguish access tokens from id-tokens (and other internal
      // JWTs) by payload shape: an OAuth access token has both `azp`
      // (authorized party / client_id) and `scope`. Everything else gets
      // the default `typ: "JWT"` header.
      jwt({
        jwks: { keyPairConfig: { alg: "RS256", modulusLength: 2048 } },
        jwt: {
          async sign(payload) {
            const signerDb = drizzle(resolved.DB);
            const [key] = await signerDb
              .select()
              .from(schema.jwks)
              .orderBy(desc(schema.jwks.createdAt))
              .limit(1);
            if (!key) {
              throw new Error(
                "jwt.sign: no JWKS row found. Call /api/auth/token once to bootstrap, or seed the jwks table.",
              );
            }
            // Decrypt the stored private key. Better Auth stores it
            // encrypted with BETTER_AUTH_SECRET unless explicitly disabled.
            const decrypted = await symmetricDecrypt({
              key: resolved.BETTER_AUTH_SECRET ?? "",
              data: JSON.parse(key.privateKey),
            });
            const privateJwk = JSON.parse(decrypted);
            const privateKey = await importJWK(privateJwk, "RS256");

            const isAccessToken =
              typeof payload.azp === "string" && typeof payload.scope === "string";

            return new SignJWT(payload)
              .setProtectedHeader({
                alg: "RS256",
                kid: key.id,
                ...(isAccessToken ? { typ: "at+jwt" } : {}),
              })
              .sign(privateKey);
          },
        },
      }),
      // OAuth 2.1 + PKCE provider for MCP clients. Replaces the legacy
      // `mcp` plugin. Endpoints live under /api/auth/oauth2/*:
      //   POST /api/auth/oauth2/register    (RFC 7591 dynamic registration)
      //   GET  /api/auth/oauth2/authorize
      //   POST /api/auth/oauth2/token
      //   POST /api/auth/oauth2/introspect
      //   POST /api/auth/oauth2/revoke
      // Discovery is served at the root of the issuer (api worker) via the
      // helpers re-exported into apps/api/src/index.ts.
      //
      // `validAudiences` is the allow-list of audiences clients may request
      // via the RFC 8707 `resource` parameter. Claude.ai's MCP client doesn't
      // pass `resource`, so we inject the mcp origin as a default in
      // apps/api/src/index.ts — without it the plugin would mint an opaque
      // (non-JWT) token whose `aud` defaults to the issuer, and the mcp
      // worker's `verifyAccessToken({ audience: <mcp origin> })` would reject
      // every call. Keep baseURL in the list so first-party api callers can
      // still scope a token to the api worker if we ever expose that flow.
      oauthProvider({
        loginPage: `${webOrigin}/login`,
        consentPage: `${webOrigin}/consent`,
        // Public MCP clients (Claude.ai, Cursor, etc.) need to register
        // themselves without any prior credential. The Better Auth team will
        // tighten this once the MCP spec finalizes client registration; until
        // then, this matches the previous mcp() plugin's behavior.
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        // Include both slash variants of the mcp origin — Claude.ai sends
        // `resource=https://mcp.honeydewdone.app/` (with slash) and the
        // plugin's checkResource() compares verbatim against this list. The
        // issued JWT's `aud` echoes the request's `resource` exactly, so
        // Claude's local audience validation also needs the slash form to
        // match what it sent.
        validAudiences: isProd
          ? [baseURL, PROD_MCP_ORIGIN, `${PROD_MCP_ORIGIN}/`]
          : [baseURL, "http://localhost:8789", "http://localhost:8789/"],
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
 * Webhook handlers mirror Polar subscription + customer events into `org_billing`.
 */
function buildPolarPlugin(env: AuthEnv, webOrigin: string) {
  if (!env.POLAR_ACCESS_TOKEN) return [];

  const db = drizzle(env.DB, { schema });

  // Map productId -> our internal plan slug. Used by webhook handlers to know
  // which plan a subscription event is for. Founder vs standard is derived
  // from this mapping, not from a separate metadata read.
  const productIdToPlan: Record<string, BillingPlanSlug> = {};
  const products: { productId: string; slug: string }[] = [];
  for (const plan of BILLING_PLAN_SLUGS) {
    const envKey = POLAR_PRODUCT_ENV_KEYS[plan] as keyof AuthEnv;
    const productId = env[envKey] as string | undefined;
    if (!productId) continue;
    productIdToPlan[productId] = plan;
    products.push({ productId, slug: plan });
  }

  type PolarSubscriptionPayload = {
    id: string;
    customerId: string;
    productId?: string | null;
    status?: string | null;
    currentPeriodEnd?: string | Date | null;
    cancelAtPeriodEnd?: boolean | null;
    metadata?: Record<string, unknown> | null;
  };

  function planFieldsAfterPolarEvent(
    existing: typeof schema.orgBilling.$inferSelect | undefined,
    productId: string | undefined,
  ): { plan: BillingPlanSlug | null; isFounder: boolean } {
    if (!productId) {
      return {
        plan: (existing?.plan as BillingPlanSlug | null) ?? null,
        isFounder: existing?.isFounder ?? false,
      };
    }
    const mapped = productIdToPlan[productId];
    if (!mapped) {
      return {
        plan: (existing?.plan as BillingPlanSlug | null) ?? null,
        isFounder: existing?.isFounder ?? false,
      };
    }
    if (existing?.isFounder && !isFounderPlan(mapped)) {
      return {
        plan: (existing.plan as BillingPlanSlug | null) ?? null,
        isFounder: true,
      };
    }
    return { plan: mapped, isFounder: isFounderPlan(mapped) };
  }

  async function upsertOrgBilling(
    orgId: string,
    patch: Partial<typeof schema.orgBilling.$inferInsert>,
  ) {
    await db
      .insert(schema.orgBilling)
      .values({
        organizationId: orgId,
        // Webhooks can arrive for orgs that predate billing backfills.
        trialEndsAt: new Date(0),
        ...patch,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schema.orgBilling.organizationId,
        set: {
          ...patch,
          updatedAt: new Date(),
        },
      });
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
          const sub = payload.data as PolarSubscriptionPayload;
          const orgId = (sub.metadata?.organizationId as string | undefined) ?? null;
          if (!orgId) {
            console.error("[polar] subscription.created without organizationId metadata", {
              subscriptionId: sub.id,
            });
            return;
          }
          const [existing] = await db
            .select()
            .from(schema.orgBilling)
            .where(eq(schema.orgBilling.organizationId, orgId))
            .limit(1);
          const { plan, isFounder } = planFieldsAfterPolarEvent(
            existing,
            sub.productId ?? undefined,
          );
          const mappedStatus = mapPolarSubscriptionStatus(sub.status ?? undefined);
          await upsertOrgBilling(orgId, {
            polarSubscriptionId: sub.id,
            polarCustomerId: sub.customerId,
            plan,
            isFounder,
            ...(mappedStatus !== null ? { status: mappedStatus } : {}),
            currentPeriodEndsAt: sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null,
            cancelAtPeriodEnd: sub.cancelAtPeriodEnd ?? false,
          });
        },
        // Subscription is now active and billable — the moment the user
        // actually has Family entitlements. Webhook fires on first activation
        // and on resumption from past_due.
        onSubscriptionActive: async (payload) => {
          const sub = payload.data as PolarSubscriptionPayload;
          const orgId = (sub.metadata?.organizationId as string | undefined) ?? null;
          if (!orgId) return;
          const [existing] = await db
            .select()
            .from(schema.orgBilling)
            .where(eq(schema.orgBilling.organizationId, orgId))
            .limit(1);
          const { plan, isFounder } = planFieldsAfterPolarEvent(
            existing,
            sub.productId ?? undefined,
          );
          await upsertOrgBilling(orgId, {
            status: "active",
            polarSubscriptionId: sub.id,
            polarCustomerId: sub.customerId,
            plan,
            isFounder,
            currentPeriodEndsAt: sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null,
            cancelAtPeriodEnd: sub.cancelAtPeriodEnd ?? false,
          });
        },
        onSubscriptionUpdated: async (payload) => {
          const sub = payload.data as PolarSubscriptionPayload;
          const orgId = (sub.metadata?.organizationId as string | undefined) ?? null;
          if (!orgId) {
            console.error("[polar] subscription.updated without organizationId metadata", {
              subscriptionId: sub.id,
            });
            return;
          }
          const [existing] = await db
            .select()
            .from(schema.orgBilling)
            .where(eq(schema.orgBilling.organizationId, orgId))
            .limit(1);
          const { plan, isFounder } = planFieldsAfterPolarEvent(
            existing,
            sub.productId ?? undefined,
          );
          const mappedStatus = mapPolarSubscriptionStatus(sub.status ?? undefined);
          await upsertOrgBilling(orgId, {
            polarSubscriptionId: sub.id,
            polarCustomerId: sub.customerId,
            plan,
            isFounder,
            ...(mappedStatus !== null ? { status: mappedStatus } : {}),
            currentPeriodEndsAt: sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null,
            cancelAtPeriodEnd: sub.cancelAtPeriodEnd ?? false,
          });
        },
        onSubscriptionCanceled: async (payload) => {
          const sub = payload.data as PolarSubscriptionPayload;
          const orgId = (sub.metadata?.organizationId as string | undefined) ?? null;
          if (!orgId) return;
          await upsertOrgBilling(orgId, {
            status: "canceled",
            currentPeriodEndsAt: sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null,
            cancelAtPeriodEnd: sub.cancelAtPeriodEnd ?? false,
          });
        },
        onCustomerStateChanged: async (payload) => {
          const raw = payload.data as Record<string, unknown>;
          const customer =
            raw &&
            typeof raw === "object" &&
            "customer" in raw &&
            raw.customer &&
            typeof raw.customer === "object"
              ? (raw.customer as { id?: string; metadata?: Record<string, unknown> })
              : undefined;
          const customerId =
            customer?.id ??
            (typeof raw.customerId === "string" ? raw.customerId : undefined) ??
            (typeof raw.id === "string" ? raw.id : undefined);
          const orgFromMeta =
            (typeof customer?.metadata?.organizationId === "string"
              ? customer.metadata.organizationId
              : undefined) ??
            (typeof raw.organizationId === "string" ? raw.organizationId : undefined);
          if (!customerId || !orgFromMeta) return;
          await upsertOrgBilling(orgFromMeta, { polarCustomerId: customerId });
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
