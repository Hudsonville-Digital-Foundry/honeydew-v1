import * as schema from "@honeydew/db";
import { and, eq } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { getDb } from "../lib/db";
import { forbidden, notFound } from "../lib/errors";
import type { AppEnv } from "../types";

/**
 * Verify the authenticated user is a member of the organization that owns
 * `:homeId`, and attach `userRole` (their role in that org) to the context.
 *
 * Sources the role directly from the `member` table (mirrored in Drizzle via
 * the auth-codegen schema) instead of going through `auth.api.listMembers`.
 * That avoids a Better Auth session lookup, so this middleware works under
 * the MCP trust-header path (where there's no session cookie or bearer
 * token, just the resolved userId).
 *
 * Both lookups are memoized in per-isolate maps with a short TTL. A single
 * dashboard load typically fans out to 8-10 entity calls in the same
 * isolate; without caching that's 8-10× the DB roundtrips for an
 * effectively-immutable mapping. With the cache the first call pays, the
 * rest are pure memory hits.
 *
 * Assumes `authMiddleware` has already run and set `userId`.
 */
export const homeMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const homeId = c.req.param("homeId");
  if (!homeId) throw forbidden("Missing homeId in path");

  const userId = c.get("userId");
  const db = getDb(c.env.DB);

  let organizationId = getCachedHomeOrg(homeId);
  if (!organizationId) {
    const [home] = await db
      .select({ organizationId: schema.homes.organizationId })
      .from(schema.homes)
      .where(eq(schema.homes.id, homeId))
      .limit(1);
    if (!home) throw notFound("Home");
    organizationId = home.organizationId;
    setCachedHomeOrg(homeId, organizationId);
  }

  let role = getCachedMemberRole(organizationId, userId);
  if (!role) {
    const [me] = await db
      .select({ role: schema.member.role })
      .from(schema.member)
      .where(
        and(eq(schema.member.organizationId, organizationId), eq(schema.member.userId, userId)),
      )
      .limit(1);
    if (!me) throw forbidden("Not a member of this home");
    role = me.role;
    setCachedMemberRole(organizationId, userId, role);
  }

  const normalizedRole = normalizeRole(role);
  c.set("userRole", normalizedRole);

  // Guest role is read-only across the home scope. Anything that mutates
  // home data is blocked at the entry point so individual routes don't have
  // to remember the gate. Read-only actions that happen to be POSTs (none
  // currently exist under /v1/homes/:homeId/*) would need an explicit
  // exception path here — none today; will revisit if/when one shows up.
  if (normalizedRole === "guest" && c.req.method !== "GET" && c.req.method !== "HEAD") {
    throw forbidden("Guest accounts have read-only access to this home");
  }

  return next();
});

/**
 * Better Auth org roles default to "owner" / "admin" / "member". We squash
 * them into the legacy three-tier owner/member/guest used elsewhere in the
 * api so existing role-gated logic keeps working without per-call updates.
 */
function normalizeRole(role: string): "owner" | "member" | "guest" {
  if (role === "owner") return "owner";
  if (role === "admin") return "owner";
  if (role === "guest") return "guest";
  return "member";
}

/** Helper — throws unless the current context has the owner role. */
export function requireOwner(role: "owner" | "member" | "guest"): void {
  if (role !== "owner") throw forbidden("Owner role required");
}

/**
 * Reject guests entirely from a route. Use for entire entity types whose
 * data is sensitive enough that a guest shouldn't see *any* of it
 * (inventory item details, documents). For partial exposure (e.g. hide a
 * cost field but keep the rest), scrub at the per-route serializer instead.
 */
export function requireNonGuest(role: "owner" | "member" | "guest"): void {
  if (role === "guest") {
    throw forbidden("Guest accounts don't have access to this section");
  }
}

/**
 * Hono middleware that blocks guests from an entire router/sub-route. Apply
 * after `homeMiddleware` so `userRole` is set. Used for entity types whose
 * sidebar entry is `guestHidden` — without this, a guest typing the URL
 * directly would still get a populated response.
 */
export const guestBlockedMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  requireNonGuest(c.get("userRole"));
  return next();
});

// ─── Per-isolate membership cache ────────────────────────────────────────
//
// Workers isolates are reused across requests at the same colo, so a module-
// level Map persists between calls until the isolate is evicted. We use it
// to absorb dashboard fan-out: the first /v1/homes/{id}/* call hits D1, the
// next 7-10 in the same isolate read from memory.
//
// 60s TTL — long enough to cover a dashboard burst, short enough that role
// changes (member → admin, etc.) and home transfers propagate within a
// minute even if the user keeps the page open.
//
// Negative results are NOT cached: a 404 home or non-member is rare and
// caching them risks pinning a stale denial after the underlying state
// changes.

const HOME_ORG_TTL_MS = 60_000;
const MEMBER_ROLE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 1000; // cheap eviction guardrail

type Cached<T> = { value: T; expiresAt: number };

const homeOrgCache = new Map<string, Cached<string>>();
const memberRoleCache = new Map<string, Cached<string>>();

function getCachedHomeOrg(homeId: string): string | null {
  const hit = homeOrgCache.get(homeId);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) {
    homeOrgCache.delete(homeId);
    return null;
  }
  return hit.value;
}

function setCachedHomeOrg(homeId: string, organizationId: string): void {
  if (homeOrgCache.size >= MAX_CACHE_ENTRIES) homeOrgCache.clear();
  homeOrgCache.set(homeId, {
    value: organizationId,
    expiresAt: Date.now() + HOME_ORG_TTL_MS,
  });
}

function memberCacheKey(organizationId: string, userId: string): string {
  return `${organizationId}:${userId}`;
}

function getCachedMemberRole(organizationId: string, userId: string): string | null {
  const hit = memberRoleCache.get(memberCacheKey(organizationId, userId));
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) {
    memberRoleCache.delete(memberCacheKey(organizationId, userId));
    return null;
  }
  return hit.value;
}

function setCachedMemberRole(organizationId: string, userId: string, role: string): void {
  if (memberRoleCache.size >= MAX_CACHE_ENTRIES) memberRoleCache.clear();
  memberRoleCache.set(memberCacheKey(organizationId, userId), {
    value: role,
    expiresAt: Date.now() + MEMBER_ROLE_TTL_MS,
  });
}

/**
 * Invalidate cache entries — wired into Better Auth's
 * afterUpdateMemberRole / afterRemoveMember hooks (apps/api/src/auth.ts)
 * so a demote or removal punches through the 60s TTL window immediately.
 * Without this, a guest just promoted to admin would still be blocked from
 * writes for up to a minute on every isolate they hit (and worse, an
 * admin demoted to guest would keep their write access for that window).
 */
export function invalidateMembershipCache(opts: {
  homeId?: string;
  organizationId?: string;
  userId?: string;
}): void {
  if (opts.homeId) homeOrgCache.delete(opts.homeId);
  if (opts.organizationId && opts.userId) {
    memberRoleCache.delete(memberCacheKey(opts.organizationId, opts.userId));
  } else if (opts.organizationId) {
    for (const key of memberRoleCache.keys()) {
      if (key.startsWith(`${opts.organizationId}:`)) memberRoleCache.delete(key);
    }
  }
}
