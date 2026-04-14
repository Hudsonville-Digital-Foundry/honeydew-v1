# Sync Engine Auth Design

## Goal

Add authentication and authorization to the Honeydew sync engine so that only verified home members can push, pull, or establish a WebSocket connection for a given home.

## Current State

The Hono worker routes any request matching `/sync/:homeId/*` directly to the `HomeSyncDO` Durable Object with no credential check. The `SyncClient` sends push/pull HTTP requests and WebSocket upgrades with no auth headers. Any client that knows a `homeId` (a UUID — not secret) can read or overwrite that home's data.

---

## Approach

Use the **Better Auth Hono integration** (`auth.api.getSession()`) as middleware in the sync engine, validating against the same D1 database used by the web app. The SyncClient passes the Better Auth session token as a `Bearer` header on HTTP requests and as a `?token=` query parameter on WebSocket upgrades.

- **HTTP push/pull**: validate on every request (stateless)
- **WebSocket**: validate once on the upgrade request; the established socket is trusted for its lifetime

Session invalidation is immediate — no TTL gap. The sync engine never needs a separate secret or token-minting endpoint.

---

## Data Flow

### Client side

1. `DbProvider` calls `authClient.getSession()` on mount to retrieve `session.token`
2. Passes `getAuthToken: () => Promise<string>` to `SyncClient` constructor
3. `SyncClient` calls `getAuthToken()` before the first connection and caches the result
4. On HTTP push: attaches `Authorization: Bearer <token>` header
5. On WS upgrade: appends `?token=<token>` to the WebSocket URL
6. On reconnect: re-fetches a fresh token via `getAuthToken()`

### Server side (sync engine Hono middleware)

For all `/sync/:homeId/*` routes, before forwarding to the DO:

1. Extract token from `Authorization: Bearer` header or `?token=` query param
2. Call `auth.api.getSession({ headers })` — validates the session against D1 `session` table
3. If no valid session → `401 Unauthorized`
4. Query `homeMembers` for `(userId, homeId)` — verifies the user belongs to this home
5. If no membership → `403 Forbidden`
6. Forward request to the DO

The DO itself requires no auth changes — it trusts that the Hono layer has validated all inbound requests.

---

## File Map

**Modified:**
- `packages/sync-client/src/sync-client.ts` — add `getAuthToken: () => Promise<string>` to `SyncClientOptions`; attach token on HTTP push, HTTP pull, and WS upgrade
- `apps/web/src/lib/db/provider.tsx` — call `authClient.getSession()` on mount; pass `getAuthToken` to `SyncClient`
- `apps/sync-engine/src/index.ts` — add Better Auth Hono middleware; inline auth config pointing to D1 binding; validate session and homeMembers membership before routing to DO
- `apps/sync-engine/wrangler.jsonc` — add `DB` D1 binding (currently only present in the web app's wrangler config)

**Note on `createAuth`:** The web app's `auth.ts` uses Next.js-specific imports (`getCloudflareContext`, `next/headers`) and cannot be shared directly. The sync engine will inline a minimal Better Auth config — `betterAuth({ database: drizzle(env.DB), ... })` — sufficient for session validation only.

**No changes needed:**
- `apps/sync-engine/src/home-sync-do.ts` — DO trusts the Hono layer
- `packages/core/src/types.ts` — no new types required
- `packages/db/` — no schema changes; `session` and `homeMembers` tables already exist

---

## Auth Middleware Detail

```typescript
// apps/sync-engine/src/index.ts

import { createAuth } from "@honeydew/web/lib/auth"; // or inline the auth config

app.use("/sync/:homeId/*", async (c, next) => {
  const homeId = c.req.param("homeId");

  // Extract token from header or query param (WS upgrade uses query param)
  const authHeader = c.req.header("Authorization");
  const tokenFromHeader = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;
  const tokenFromQuery = new URL(c.req.url).searchParams.get("token");
  const token = tokenFromHeader ?? tokenFromQuery;

  if (!token) return c.json({ error: "Unauthorized" }, 401);

  // Validate session via Better Auth
  const auth = createAuth(c.env.DB);
  const sessionResult = await auth.api.getSession({
    headers: new Headers({ Authorization: `Bearer ${token}` }),
  });

  if (!sessionResult?.session) return c.json({ error: "Unauthorized" }, 401);

  // Verify home membership
  const db = drizzle(c.env.DB);
  const [membership] = await db
    .select()
    .from(homeMembers)
    .where(
      and(
        eq(homeMembers.userId, sessionResult.session.userId),
        eq(homeMembers.homeId, homeId),
      ),
    )
    .limit(1);

  if (!membership) return c.json({ error: "Forbidden" }, 403);

  await next();
});
```

---

## SyncClient Changes

```typescript
export interface SyncClientOptions {
  syncEngineUrl: string;
  clientId: string;
  homeId: string;
  /** Called before each connection attempt to get a fresh auth token. */
  getAuthToken: () => Promise<string>;
}
```

- `_flush()` (HTTP push): add `Authorization: Bearer <token>` header
- `_connectWs()`: append `?token=<token>` to the WebSocket URL
- Cache token per connection attempt; re-fetch on reconnect

---

## DbProvider Changes

```typescript
// On mount, inside DbProvider
const session = await authClient.getSession();
const token = session?.data?.session?.token ?? "";

const client = new SyncClient({
  syncEngineUrl: process.env.NEXT_PUBLIC_SYNC_ENGINE_URL!,
  clientId,
  homeId,
  getAuthToken: async () => {
    const s = await authClient.getSession();
    return s?.data?.session?.token ?? "";
  },
});
```

---

## Security Notes

- **Revocation is immediate**: invalidating a session in D1 stops all future sync requests; the only gap is an open WebSocket (trusted for its lifetime, closes on tab close or DO hibernation)
- **homeId is not a secret**: auth relies on session validity + membership check, not on the homeId being hard to guess
- **The DO remains unprotected at the network level**: requests can still reach it if someone bypasses the Hono worker; this is acceptable for now — Cloudflare's routing makes the DO URL non-discoverable in practice
- **CORS**: the existing `hono/cors` middleware must remain before the auth middleware

---

## Out of Scope

- Per-mutation authorization (e.g., role-based write restrictions) — deferred
- Sync engine rate limiting — deferred
- Revoking WebSocket connections on session invalidation — deferred
