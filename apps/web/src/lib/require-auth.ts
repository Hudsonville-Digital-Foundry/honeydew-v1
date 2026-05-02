import { redirect } from "next/navigation";
import { ApiError } from "./api/errors";
import { serverApi } from "./api/server";
import { getHomeCookie } from "./home-cookie";

export type MemberRole = "owner" | "member" | "guest";

type MeContext = {
  user: { id: string; email: string; name: string | null; image: string | null };
  organizations: { id: string; name: string; slug: string | null; role: MemberRole }[];
  activeOrganizationId: string | null;
  homes: { id: string; organizationId: string; name: string; address: string | null }[];
  defaultHomeId: string | null;
};

export type AuthContext = {
  user: { id: string; email: string; name: string | null; image: string | null };
  organizationId: string;
  homeId: string;
  /** The caller's role in the active home's organization. Guests are read-only. */
  role: MemberRole;
};

/**
 * Server-side auth + org + home resolution.
 *
 * Calls the api worker's /v1/me/context once and resolves the active home
 * using this precedence:
 *   1. honeydew_active_home cookie (if it points to a home in any of the
 *      user's orgs)
 *   2. user_settings.defaultHomeId (if still valid)
 *   3. the only home (if the user has exactly one)
 *   4. /select-home redirect (if the user has multiple)
 *
 * Redirects to /login (no session), /onboarding (no orgs), or /select-home
 * as needed. Mirrors the active home's organization id back to Better Auth's
 * activeOrganizationId so api-side code can read it from session.
 */
export async function requireAuth(): Promise<AuthContext> {
  let ctx: MeContext;
  try {
    ctx = await serverApi.get<MeContext>("/v1/me/context");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect("/login");
    throw err;
  }

  if (ctx.organizations.length === 0) redirect("/onboarding");

  const orgIds = new Set(ctx.organizations.map((o) => o.id));

  // Resolve the home. The cookie is the source of truth — it pins the user
  // to a specific home regardless of Better Auth's activeOrganizationId.
  const homeId = await getHomeCookie();
  let home = homeId ? ctx.homes.find((h) => h.id === homeId) : undefined;
  if (home && !orgIds.has(home.organizationId)) home = undefined;

  if (!home && ctx.defaultHomeId) {
    home = ctx.homes.find((h) => h.id === ctx.defaultHomeId && orgIds.has(h.organizationId));
  }

  if (!home) {
    if (ctx.homes.length === 0) redirect("/onboarding");
    if (ctx.homes.length === 1) home = ctx.homes[0];
    else redirect("/select-home");
  }

  // Keep Better Auth's activeOrganizationId in sync with the home we resolved
  // so api-side code that reads session.activeOrganizationId stays consistent.
  if (home && home.organizationId !== ctx.activeOrganizationId) {
    try {
      await serverApi.post("/api/auth/organization/set-active", {
        organizationId: home.organizationId,
      });
    } catch {
      // Best-effort sync — if it fails the api endpoints can still resolve
      // membership from the home's organizationId on each request.
    }
  }

  if (!home) redirect("/onboarding");

  const activeOrg = ctx.organizations.find((o) => o.id === home.organizationId);
  const role: MemberRole = activeOrg?.role ?? "member";

  return {
    user: ctx.user,
    organizationId: home.organizationId,
    homeId: home.id,
    role,
  };
}

/**
 * Variant for callers that need the full context (e.g. the layout that renders
 * the home switcher).
 */
export async function requireAuthWithContext(): Promise<{
  auth: AuthContext;
  homes: MeContext["homes"];
  organizations: MeContext["organizations"];
}> {
  const auth = await requireAuth();
  // Re-fetch context after requireAuth has potentially set the cookie / org.
  const ctx = await serverApi.get<MeContext>("/v1/me/context");
  return {
    auth,
    homes: ctx.homes,
    organizations: ctx.organizations,
  };
}
