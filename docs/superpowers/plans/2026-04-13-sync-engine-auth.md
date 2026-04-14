# Sync Engine Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Authenticate all sync engine requests so only verified home members can push, pull, or open a WebSocket connection.

**Architecture:** The SyncClient reads the Better Auth session token from `authClient.getSession()` and attaches it as a `Bearer` header on HTTP requests and `?token=` on WebSocket upgrades. A Hono middleware in the sync engine validates the token against D1 using a minimal Better Auth instance, then verifies the caller is a member of the requested home. HTTP push/pull validates per-request; WebSocket validates once on upgrade and trusts the socket for its lifetime.

**Tech Stack:** Better Auth (session validation), Drizzle ORM (homeMembers query), Hono middleware, Cloudflare D1, `@honeydew/db` (shared schema)

---

## File Map

**Modified:**
- `apps/sync-engine/package.json` — add `better-auth`, `drizzle-orm`, `@honeydew/db` dependencies
- `apps/sync-engine/wrangler.jsonc` — fix missing comma (JSON syntax error); `DB` binding already declared
- `packages/sync-client/src/sync-client.ts` — add `getAuthToken` option; attach token on HTTP push and WS upgrade
- `apps/web/src/lib/db/provider.tsx` — pass `getAuthToken` callback to SyncClient
- `apps/sync-engine/src/index.ts` — add `DB` to Env, add auth middleware before sync route

---

### Task 1: Fix sync engine wrangler config and add dependencies

**Files:**
- Modify: `apps/sync-engine/wrangler.jsonc`
- Modify: `apps/sync-engine/package.json`

- [ ] **Step 1: Fix the JSON syntax error in wrangler.jsonc**

The `migrations` block is missing a trailing comma before `d1_databases`. Open `apps/sync-engine/wrangler.jsonc` and replace the broken section:

```jsonc
{
  "name": "honeydew-sync",
  "main": "src/index.ts",
  "compatibility_date": "2025-04-01",
  "compatibility_flags": ["nodejs_compat"],

  "durable_objects": {
    "bindings": [
      {
        "name": "HOME_SYNC",
        "class_name": "HomeSyncDO"
      }
    ]
  },

  "migrations": [
    {
      "tag": "v1",
      "new_classes": ["HomeSyncDO"]
    }
  ],

  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "honeydew-db",
      "database_id": "1b3bc62e-c4d7-4574-86f3-e57a5b311ca4"
    }
  ]
}
```

- [ ] **Step 2: Add dependencies to sync engine**

Open `apps/sync-engine/package.json` and add to `dependencies`:

```json
{
  "name": "@honeydew/sync-engine",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "wrangler dev",
    "deploy": "wrangler deploy",
    "typecheck": "tsc --noEmit",
    "lint": "biome check ."
  },
  "dependencies": {
    "@honeydew/core": "workspace:*",
    "@honeydew/db": "workspace:*",
    "better-auth": "^1.6.2",
    "drizzle-orm": "^0.45.2",
    "hono": "^4.7.0"
  },
  "devDependencies": {
    "@cloudflare/workers-types": "^4.0.0",
    "@honeydew/tsconfig": "workspace:*",
    "typescript": "^5.8.0",
    "wrangler": "^4.0.0"
  }
}
```

- [ ] **Step 3: Install dependencies**

```bash
bun install
```

Run from the repo root.

Expected: packages resolve without errors.

- [ ] **Step 4: Verify TypeScript still compiles**

```bash
cd apps/sync-engine && bun run typecheck
```

Expected: no errors (no code changes yet, just new deps available).

- [ ] **Step 5: Commit**

```bash
git add apps/sync-engine/wrangler.jsonc apps/sync-engine/package.json bun.lock
git commit -m "feat: add better-auth and drizzle deps to sync engine"
```

---

### Task 2: Add `getAuthToken` to SyncClient

**Files:**
- Modify: `packages/sync-client/src/sync-client.ts`

The SyncClient needs to:
1. Accept a `getAuthToken` callback in its options
2. Attach the token as `Authorization: Bearer <token>` on HTTP push
3. Append `?token=<token>` to the WebSocket URL on connect
4. Cache the token per connection attempt; re-fetch fresh on each reconnect

- [ ] **Step 1: Update `SyncClientOptions` and add token caching field**

Replace the `SyncClientOptions` interface and add the `_authToken` field:

```typescript
export interface SyncClientOptions {
  /** Base URL of the sync engine (e.g. https://sync.honeydew.app) */
  syncEngineUrl: string;
  /** Unique identifier for this client/device — one per browser tab */
  clientId: string;
  /** Home ID to sync */
  homeId: string;
  /** Returns a fresh Better Auth session token. Called before each new connection. */
  getAuthToken: () => Promise<string>;
}
```

Add to the class fields (after `private _messageListeners`):

```typescript
private _authToken: string | null = null;
```

- [ ] **Step 2: Add `_getToken()` helper and clear token on reconnect**

Add this private method to the class:

```typescript
private async _getToken(): Promise<string> {
  if (!this._authToken) {
    this._authToken = await this.opts.getAuthToken();
  }
  return this._authToken;
}
```

In the `connect()` method, reset the cached token so a fresh one is fetched on each new connection attempt. Add `this._authToken = null;` as the first line of `connect()`:

```typescript
connect(): void {
  this._authToken = null;  // ← add this
  this._closed = false;
  window.addEventListener("online", this._handleOnline);
  window.addEventListener("offline", this._handleOffline);
  if (!navigator.onLine) {
    this._setStatus("offline");
  } else {
    this._connectWs();
  }
}
```

Also reset in `_scheduleReconnect()` so each reconnect attempt gets a fresh token:

```typescript
private _scheduleReconnect(): void {
  this._reconnectTimer = setTimeout(() => {
    this._reconnectTimer = null;
    this._authToken = null;  // ← add this
    this._connectWs();
    this._reconnectDelay = Math.min(this._reconnectDelay * 2, 30_000);
  }, this._reconnectDelay);
}
```

- [ ] **Step 3: Attach token to WebSocket URL**

`_connectWs()` currently builds the URL as:
```typescript
const url = `${wsBase}/sync/${this.opts.homeId}/ws?clientId=${this.opts.clientId}`;
const ws = new WebSocket(url);
```

Replace it so the token is fetched first and appended:

```typescript
private async _connectWs(): Promise<void> {
  if (this._closed) return;
  const wsBase = this.opts.syncEngineUrl.replace(/^http/, "ws");
  const token = await this._getToken();
  const url = `${wsBase}/sync/${this.opts.homeId}/ws?clientId=${this.opts.clientId}&token=${encodeURIComponent(token)}`;
  const ws = new WebSocket(url);
  this._ws = ws;
  // ... rest of the method unchanged
```

Note: `_connectWs` was previously synchronous (`private _connectWs(): void`). Change the return type to `Promise<void>` and all call sites (`connect()`, `_handleOnline`, `_scheduleReconnect`) must now `void` the promise (they already don't await — just ensure they call `void this._connectWs()` or remain fire-and-forget).

The existing call sites use `this._connectWs()` without awaiting — that pattern is fine. No call site changes needed since the return value was always ignored.

- [ ] **Step 4: Attach token to HTTP push**

`_flush()` currently sends:
```typescript
const res = await fetch(`${this.opts.syncEngineUrl}/sync/${this.opts.homeId}/push`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
```

Replace with:

```typescript
private async _flush(mutations: SyncMutation[]): Promise<void> {
  const body: SyncPushRequest = {
    mutations,
    clientId: this.opts.clientId,
  };
  const token = await this._getToken();
  const res = await fetch(`${this.opts.syncEngineUrl}/sync/${this.opts.homeId}/push`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Sync push failed (${res.status}): ${await res.text()}`);
  }
}
```

- [ ] **Step 5: Verify TypeScript compiles**

```bash
cd packages/sync-client && bunx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add packages/sync-client/src/sync-client.ts
git commit -m "feat: add getAuthToken option to SyncClient, attach token to push and WS"
```

---

### Task 3: Pass `getAuthToken` from DbProvider

**Files:**
- Modify: `apps/web/src/lib/db/provider.tsx`

`DbProvider` creates the `SyncClient` in a `useState` initializer. We need to pass a `getAuthToken` callback that calls `authClient.getSession()` and returns the session token.

- [ ] **Step 1: Import authClient in provider.tsx**

Add to the existing imports at the top of `apps/web/src/lib/db/provider.tsx`:

```typescript
import { authClient } from "@/lib/auth-client";
```

- [ ] **Step 2: Pass `getAuthToken` to SyncClient**

The `SyncClient` constructor call currently reads:

```typescript
const client = new SyncClient({ syncEngineUrl, homeId, clientId });
```

Replace with:

```typescript
const client = new SyncClient({
  syncEngineUrl,
  homeId,
  clientId,
  getAuthToken: async () => {
    const result = await authClient.getSession();
    return result?.data?.session?.token ?? "";
  },
});
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd apps/web && bunx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/lib/db/provider.tsx
git commit -m "feat: pass getAuthToken from authClient.getSession to SyncClient"
```

---

### Task 4: Add auth middleware to sync engine

**Files:**
- Modify: `apps/sync-engine/src/index.ts`

This is the core security change. The middleware runs before every `/sync/:homeId/*` request, validates the token against D1, and verifies home membership.

- [ ] **Step 1: Replace `apps/sync-engine/src/index.ts` with the authenticated version**

```typescript
import * as schema from "@honeydew/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { cors } from "hono/cors";

export { HomeSyncDO } from "./home-sync-do";

interface Env {
  HOME_SYNC: DurableObjectNamespace;
  DB: D1Database;
}

/**
 * Minimal Better Auth instance for session validation only.
 * Created per-request because D1 bindings are request-scoped.
 * No plugins needed — we only use auth.api.getSession().
 */
function createSyncAuth(d1: D1Database) {
  return betterAuth({
    database: drizzleAdapter(drizzle(d1, { schema }), { provider: "sqlite" }),
    emailAndPassword: { enabled: true },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    trustedOrigins: [],
  });
}

const app = new Hono<{ Bindings: Env }>();

app.use("*", cors());

// Health check — no auth required
app.get("/", (c) => c.json({ service: "honeydew-sync", status: "ok" }));

// Auth middleware — runs before all /sync/:homeId/* routes
app.use("/sync/:homeId/*", async (c, next) => {
  const homeId = c.req.param("homeId");

  // Extract token from Authorization header (HTTP) or ?token= query param (WS upgrade)
  const authHeader = c.req.header("Authorization");
  const tokenFromHeader = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;
  const tokenFromQuery = new URL(c.req.url).searchParams.get("token");
  const token = tokenFromHeader ?? tokenFromQuery;

  if (!token) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  // Validate session via Better Auth
  const auth = createSyncAuth(c.env.DB);
  const sessionResult = await auth.api.getSession({
    headers: new Headers({ Authorization: `Bearer ${token}` }),
  });

  if (!sessionResult?.session) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  // Verify the user is a member of the requested home
  const db = drizzle(c.env.DB, { schema });
  const [membership] = await db
    .select()
    .from(schema.homeMembers)
    .where(
      and(
        eq(schema.homeMembers.userId, sessionResult.session.userId),
        eq(schema.homeMembers.homeId, homeId),
      ),
    )
    .limit(1);

  if (!membership) {
    return c.json({ error: "Forbidden" }, 403);
  }

  await next();
});

// Route sync requests to the appropriate Durable Object instance
// Each home gets its own DO keyed by homeId
app.all("/sync/:homeId/*", async (c) => {
  const homeId = c.req.param("homeId");
  const id = c.env.HOME_SYNC.idFromName(homeId);
  const stub = c.env.HOME_SYNC.get(id);

  const url = new URL(c.req.url);
  url.pathname = url.pathname.replace(`/sync/${homeId}`, "");

  return stub.fetch(new Request(url.toString(), c.req.raw));
});

export default app;
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd apps/sync-engine && bun run typecheck
```

Expected: no errors. If you see "cannot find module '@honeydew/db'" check that the workspace dep was added in Task 1 and `bun install` was run.

- [ ] **Step 3: Start the sync engine dev server and verify the health check still works**

```bash
cd apps/sync-engine && bun run dev
```

In another terminal:
```bash
curl http://localhost:8787/
```

Expected: `{"service":"honeydew-sync","status":"ok"}`

- [ ] **Step 4: Verify unauthenticated push is rejected**

```bash
curl -X POST http://localhost:8787/sync/fake-home-id/push \
  -H "Content-Type: application/json" \
  -d '{"mutations":[],"clientId":"test"}'
```

Expected: `{"error":"Unauthorized"}` with HTTP 401.

- [ ] **Step 5: Commit**

```bash
git add apps/sync-engine/src/index.ts
git commit -m "feat: add Better Auth session validation and homeMembers check to sync engine"
```

---

### Task 5: End-to-end verification

No automated test suite exists yet. Verify manually:

- [ ] **Step 1: Start both dev servers**

```bash
# Terminal 1 — sync engine
cd apps/sync-engine && bun run dev

# Terminal 2 — web app
cd apps/web && bun run dev
```

- [ ] **Step 2: Log in and open the app**

Navigate to `http://localhost:3000`, log in, and open the browser DevTools Network tab.

- [ ] **Step 3: Verify sync push includes auth header**

Filter network requests for `localhost:8787`. Open any push request to `/sync/:homeId/push`. Confirm:
- Request has `Authorization: Bearer <token>` header
- Response is `200` (not `401`)

- [ ] **Step 4: Verify WebSocket connection includes token**

In the Network tab, filter for `WS` (WebSocket). Find the connection to `ws://localhost:8787/sync/:homeId/ws`. Confirm:
- URL includes `?token=<value>`
- Connection status is `101 Switching Protocols` (not rejected)

- [ ] **Step 5: Verify unauthenticated request is blocked in the browser**

Open the browser console and run:
```javascript
fetch("http://localhost:8787/sync/any-id/push", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ mutations: [], clientId: "test" })
}).then(r => r.json()).then(console.log)
```

Expected: `{error: "Unauthorized"}`

- [ ] **Step 6: Commit (if any fixes were needed from testing)**

```bash
git add -p
git commit -m "fix: <describe any fixes>"
```
