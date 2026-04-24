# Hono REST API + Web App Migration Design

## Goal

Replace the Cloudflare Durable Object sync engine with a proper Hono REST API on Cloudflare Workers. The API worker becomes the single source of truth for all data and auth. The Next.js web app becomes a pure UI layer with no direct database access.

## Context

The existing `apps/sync-engine` is a Hono worker with Better Auth bearer auth, a D1 binding, and CORS middleware already in place. It currently routes all writes through a Durable Object for LWW conflict resolution — a design intended for future offline-first mobile sync that adds significant complexity with no current benefit. The web app uses TanStack DB + a custom WebSocket sync client for all data, resulting in data that does not persist reliably across page reloads.

This design replaces the sync engine with a full REST API, migrates all existing Next.js API routes into it, and replaces the web app's TanStack DB collections with React Query hooks.

---

## Architecture

### Two access paths, one API

```
Browser (auth flows)  ──────────────────(HTTPS)──────────────▶  api.honeydewdone.app
                                                                        │
Next.js Server Components  ──(Cloudflare Service Binding, ~0ms)────────┤  D1 + R2
                                                                        │
Client components / React Query  ────────────(HTTPS)───────────────────┤
                                                                        │
Mobile / third-party  ──────────────(HTTPS + API key)──────────────────┘
```

- `apps/sync-engine` is renamed to `apps/api` and redeployed to `api.honeydewdone.app`
- `apps/web` has no D1 binding — it is a pure UI layer
- The Cloudflare Service Binding wires the Next.js Worker to the API Worker for internal calls (no DNS, no TLS, no public internet)
- All callers — browser, Server Components, mobile, third-party — authenticate the same way

### Bindings on the API Worker

| Binding | Type | Purpose |
|---------|------|---------|
| `DB` | D1 | All application data + Better Auth tables |
| `FILES` | R2 | Document storage (moved from web app) |
| `RATE_LIMITER` | RateLimit | Cloudflare native rate limiting |

### What is deleted

- `HomeSyncDO` Durable Object class and all sync-specific routes
- `packages/sync-client` package
- `apps/web/src/lib/db/` (collections, sync adapter, push utility, serialize helpers)
- `apps/web/src/lib/use-sync-status.ts`
- `apps/web/src/lib/auth.ts` (Better Auth server instance moves to API worker)
- All Next.js API routes under `apps/web/src/app/api/`
- D1 and R2 bindings from `apps/web/wrangler.jsonc`
- `@tanstack/db`, `@honeydew/sync-client` dependencies from `apps/web`

---

## Auth

### Three caller types, one middleware

**Browser sessions** — Better Auth issues a session cookie scoped to `.honeydewdone.app`. All login, signup, and magic-link flows target `api.honeydewdone.app/auth/*` directly. Next.js never touches credentials.

**Service binding (Server Components)** — The Next.js Worker forwards the incoming request's `cookie` header to the API Worker. Better Auth validates the session token from the cookie on every call.

**API keys** — Better Auth's `apiKey` plugin. Users create keys via `POST /auth/api-key`. Keys are scoped to a user account and sent as `Authorization: Bearer <key>`. Intended for the future mobile app and third-party integrations.

### Better Auth configuration (API worker)

```typescript
betterAuth({
  baseURL: "https://api.honeydewdone.app",
  database: drizzleAdapter(drizzle(env.DB, { schema }), { provider: "sqlite" }),
  emailAndPassword: { enabled: true },
  plugins: [bearer(), magicLink(), apiKey()],
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true },
  },
  advanced: {
    cookiePrefix: "honeydew",
    crossSubDomainCookies: { enabled: true, domain: ".honeydewdone.app" },
  },
  trustedOrigins: ["https://honeydewdone.app"],
})
```

### Auth client (web app)

```typescript
// apps/web/src/lib/auth-client.ts
export const authClient = createAuthClient({
  baseURL: "https://api.honeydewdone.app",
})
```

The existing `/auth/[...all]` Next.js route handler is deleted. The browser calls the API worker directly for all auth flows.

### Auth middleware (API worker)

Applied to all `/v1/*` routes:

1. Extract token — `Authorization: Bearer` header or session cookie
2. Validate via `auth.api.getSession()` — handles session tokens and API keys identically
3. Attach `user` to Hono context
4. Home membership check — verify the user is a member of `:homeId` (for home-scoped routes)
5. Role check — owner-only routes (`report-links`, certain `invites` actions) check `role === "owner"`

---

## Routes

### Versioning

All resource routes are prefixed `/v1/`. Better Auth routes have no version prefix. Docs at `/docs`. OpenAPI spec at `/openapi.json`.

### Home routes

```
GET    /v1/homes                           List homes for authenticated user
POST   /v1/homes                           Create home (any authenticated user; creator becomes owner)
GET    /v1/homes/:homeId                   Get home details (any member)
PATCH  /v1/homes/:homeId                   Update home settings (owner only)
```

### Resource routes (repeated pattern for each entity)

```
GET    /v1/homes/:homeId/rooms             List
POST   /v1/homes/:homeId/rooms             Create
GET    /v1/homes/:homeId/rooms/:id         Get
PATCH  /v1/homes/:homeId/rooms/:id         Update
DELETE /v1/homes/:homeId/rooms/:id         Delete
```

Entities following this pattern: `rooms`, `inventory`, `maintenance`, `plants`, `tasks`, `contractors`, `warranties`

### Nested resources

Some entities are sub-resources with their own CRUD:

```
POST   /v1/homes/:homeId/maintenance/:id/completions       Log a completion
DELETE /v1/homes/:homeId/maintenance/:id/completions/:cid  Delete a completion

GET    /v1/homes/:homeId/plants/:id/care-schedules         List care schedules
POST   /v1/homes/:homeId/plants/:id/care-schedules         Create care schedule
PATCH  /v1/homes/:homeId/plants/:id/care-schedules/:sid    Update schedule
DELETE /v1/homes/:homeId/plants/:id/care-schedules/:sid    Delete schedule
POST   /v1/homes/:homeId/plants/:id/care-schedules/:sid/completions  Log completion

GET    /v1/homes/:homeId/plants/:id/harvests               List harvests
POST   /v1/homes/:homeId/plants/:id/harvests               Record harvest
DELETE /v1/homes/:homeId/plants/:id/harvests/:hid          Delete harvest
```

### Link resources (junction tables)

Document links and contractor links are managed as sub-resources of their parent entity:

```
POST   /v1/homes/:homeId/documents/:id/links               Link document to an entity
DELETE /v1/homes/:homeId/documents/:id/links/:lid          Remove link

POST   /v1/homes/:homeId/contractors/:id/links             Link contractor to an entity
DELETE /v1/homes/:homeId/contractors/:id/links/:lid        Remove link
```

Both accept `{ entityType, entityId }` in the request body.

### Documents

```
GET    /v1/homes/:homeId/documents         List documents
POST   /v1/homes/:homeId/documents         Upload (multipart/form-data → R2)
GET    /v1/homes/:homeId/documents/:id     Stream file from R2
PATCH  /v1/homes/:homeId/documents/:id     Update category
DELETE /v1/homes/:homeId/documents/:id     Delete from R2 + D1
```

### Invites

```
GET    /v1/homes/:homeId/invites           List pending invites (owner only)
POST   /v1/homes/:homeId/invites           Create invite (email + 7-day token)
POST   /v1/homes/:homeId/invites/accept    Accept invite by token (requires session)
DELETE /v1/homes/:homeId/invites/:id       Revoke invite (owner only)
```

### Report links

```
GET    /v1/homes/:homeId/report-links      List active report links (owner only)
POST   /v1/homes/:homeId/report-links      Create report link (owner only)
PATCH  /v1/homes/:homeId/report-links/:id  Revoke link (owner only)
GET    /v1/report/:token                   Public read-only home report (no auth)
```

### Rate limiting

Cloudflare native `RateLimit` binding, applied as middleware:
- Authenticated routes: keyed by `user.id`
- Public routes (`/v1/report/:token`): keyed by IP

Limits configured in `wrangler.jsonc`. A rate limit middleware wrapper in `src/lib/rate-limit.ts` applies the binding and returns `429` with a `Retry-After` header on breach.

---

## API Worker File Structure

```
apps/api/src/
  index.ts                  — OpenAPIHono app, middleware wiring, route mounting, Scalar docs
  auth.ts                   — Better Auth instance factory
  middleware/
    auth.ts                 — Token extraction, getSession(), user attachment
    home.ts                 — Home membership + role verification
  routes/
    homes.ts
    rooms.ts
    inventory.ts
    maintenance.ts
    plants.ts
    tasks.ts
    contractors.ts
    warranties.ts
    documents.ts
    invites.ts
    report-links.ts
  lib/
    db.ts                   — Drizzle instance factory
    r2.ts                   — R2 upload, stream, delete helpers
    rate-limit.ts           — RateLimit middleware wrapper
```

Each route file creates a sub-`OpenAPIHono` app, defines its Zod request/response schemas, registers routes with `app.openapi(route, handler)`, and exports the app. `index.ts` mounts all sub-apps and registers the Scalar UI.

### OpenAPI route definition pattern

```typescript
// routes/rooms.ts
const listRoomsRoute = createRoute({
  method: "get",
  path: "/v1/homes/{homeId}/rooms",
  tags: ["Rooms"],
  security: [{ bearerAuth: [] }],
  request: {
    params: z.object({ homeId: z.string() }),
  },
  responses: {
    200: {
      content: { "application/json": { schema: z.array(RoomSchema) } },
      description: "List of rooms",
    },
    401: { description: "Unauthorized" },
    403: { description: "Not a member of this home" },
  },
})

router.openapi(listRoomsRoute, async (c) => {
  const { homeId } = c.req.valid("param")
  const db = drizzle(c.env.DB, { schema })
  const rooms = await db.select().from(schema.rooms).where(eq(schema.rooms.homeId, homeId))
  return c.json(rooms)
})
```

---

## Error Handling

All errors return a consistent shape:

```json
{ "error": { "code": "NOT_FOUND", "message": "Room not found" } }
```

| Scenario | Status | Code |
|----------|--------|------|
| Missing / invalid token | 401 | `UNAUTHORIZED` |
| Valid token, not a home member | 403 | `FORBIDDEN` |
| Resource not found | 404 | `NOT_FOUND` |
| Zod validation failure | 422 | `VALIDATION_ERROR` |
| Rate limit exceeded | 429 | `RATE_LIMITED` |
| Unhandled server error | 500 | `INTERNAL_ERROR` |

A global error handler in `index.ts` catches all thrown errors. Route handlers throw typed errors; no try/catch in individual handlers.

---

## Web App Migration

### What changes in `apps/web`

**`wrangler.jsonc`**
- Remove `d1_databases` binding
- Remove `r2_buckets` binding
- Add `services` binding pointing to `apps/api`

**`src/lib/`**
- Delete: `auth.ts`, `db/` directory, `use-sync-status.ts`
- Add: `auth-client.ts` (Better Auth client with `baseURL`), `api-client.ts` (fetch wrapper), `hooks/` directory

**`src/app/api/`**
- Delete entirely (all routes move to API worker)

### API client

Two separate clients — one for each context:

```typescript
// apps/web/src/lib/api/server.ts  (Server Components only — import with "server-only")
// Uses Cloudflare Service Binding via getCloudflareContext()
import { getCloudflareContext } from "@opennextjs/cloudflare"

export async function serverApi(path: string, init?: RequestInit) {
  const { env } = await getCloudflareContext()
  const req = new Request(`http://internal${path}`, init)
  return env.API.fetch(req)  // API is the service binding name in wrangler.jsonc
}

// apps/web/src/lib/api/client.ts  (client components — used via React Query hooks)
// Uses public URL with session cookie forwarded automatically by the browser
export const API_BASE = "https://api.honeydewdone.app"
```

`serverApi` forwards the incoming request's `cookie` header so Better Auth can validate the session:
```typescript
import { headers } from "next/headers"
const data = await serverApi(`/v1/homes/${homeId}/rooms`, {
  headers: { cookie: (await headers()).get("cookie") ?? "" },
})
```

### React Query hooks pattern

```typescript
// apps/web/src/lib/hooks/use-rooms.ts
export function useRooms(homeId: string) {
  return useQuery({
    queryKey: ["rooms", homeId],
    queryFn: () => apiClient.get(`/v1/homes/${homeId}/rooms`),
  })
}

export function useCreateRoom(homeId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateRoomInput) =>
      apiClient.post(`/v1/homes/${homeId}/rooms`, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rooms", homeId] }),
  })
}
```

React Query's `refetchOnWindowFocus` and `refetchOnReconnect` handle multi-tab consistency automatically — no WebSocket or polling infrastructure needed.

### Server Components

```typescript
// In a Next.js Server Component
import { headers } from "next/headers"

const rooms = await apiClient.get(`/v1/homes/${homeId}/rooms`, {
  // Forward session cookie for auth via service binding
  headers: { cookie: (await headers()).get("cookie") ?? "" },
})
```

---

## Implementation Order

This project requires two sequential implementation plans:

### Plan 1 — API Worker
Rename sync engine, restructure into the file layout above, add all resource routes with Zod/OpenAPI schemas, move Better Auth (with `apiKey` plugin), add Scalar docs, configure rate limiting, move R2 binding, migrate document handling. Deployable and fully testable independently — the web app is untouched.

### Plan 2 — Web App Migration
Delete sync client, TanStack DB, and all Next.js API routes. Add React Query provider, `api-client.ts`, all React Query hooks. Add service binding. Update auth client. Switch Server Components to use API client. The web app depends on Plan 1 being deployed to production.

---

## Packages affected

| Package | Change |
|---------|--------|
| `apps/sync-engine` | Renamed to `apps/api`, restructured |
| `apps/web` | Loses D1/R2 bindings, gains service binding; sync/TanStack removed |
| `packages/sync-client` | Deleted |
| `packages/db` | Unchanged — schema stays as-is |
| `packages/core` | Unchanged — domain types stay as-is |
| `packages/ui` | Unchanged |
