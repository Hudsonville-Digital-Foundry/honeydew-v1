# Web App Migration Implementation Plan (Plan 2 of 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate `apps/web` from a TanStack DB + WebSocket sync client architecture to a pure UI layer that consumes the Hono REST API built in Plan 1. Remove all direct D1/R2 access from the web app and delete the sync engine plumbing.

**Architecture:** Client components call `api.honeydewdone.app` via fetch; browser forwards the Better Auth session cookie automatically because it's scoped to `.honeydewdone.app`. Server Components call the API Worker through a Cloudflare Service Binding (~0ms, no public internet), forwarding the `cookie` header so the API's auth middleware can validate the session. React Query owns all client-side cache, mutations, and cross-tab consistency.

**Tech Stack:** Next.js 15 App Router, `@tanstack/react-query` v5, Better Auth client (with `apiKeyClient` + `magicLinkClient`), Cloudflare Workers Service Bindings, OpenNext for Cloudflare, TypeScript, Bun, Biome.

**Depends on:** Plan 1 (`docs/superpowers/plans/2026-04-23-api-worker.md`) must be implemented before migration starts. API deploy is gated until Task 15 of THIS plan is ready.

---

## File Map

### Delete entirely
| Path | Reason |
|------|--------|
| `packages/sync-client/` | Whole package no longer used |
| `apps/web/src/lib/db/` | TanStack DB collections + sync adapter + push utility |
| `apps/web/src/lib/use-sync-status.ts` | Sync status UI indicator |
| `apps/web/src/lib/auth.ts` | Better Auth server instance moves to API worker |
| `apps/web/src/app/api/auth/[...all]/route.ts` | Auth flows now hit `api.honeydewdone.app/auth/*` directly |
| `apps/web/src/app/api/documents/route.ts` | Replaced by `POST /v1/homes/:homeId/documents` |
| `apps/web/src/app/api/documents/[id]/route.ts` | Replaced by API worker |
| `apps/web/src/app/api/invites/route.ts` | Replaced by API worker |
| `apps/web/src/app/api/invites/accept/route.ts` | Replaced by API worker |
| `apps/web/src/app/api/report-links/route.ts` | Replaced by API worker |
| `apps/web/src/app/api/report-links/[id]/route.ts` | Replaced by API worker |
| `apps/web/src/app/api/report/[token]/route.ts` | Replaced by public `GET /v1/report/:token` |

### Create
| Path | Purpose |
|------|---------|
| `apps/web/src/lib/api/client.ts` | Client-side fetch wrapper (browser → `api.honeydewdone.app`) |
| `apps/web/src/lib/api/server.ts` | Server-side fetch wrapper (RSC → service binding) |
| `apps/web/src/lib/api/errors.ts` | Shared `ApiError` type (mirrors API worker's error shape) |
| `apps/web/src/lib/hooks/homes.ts` | React Query hooks for homes |
| `apps/web/src/lib/hooks/rooms.ts` | React Query hooks for rooms (canonical pattern) |
| `apps/web/src/lib/hooks/inventory.ts` | …inventory |
| `apps/web/src/lib/hooks/tasks.ts` | …tasks |
| `apps/web/src/lib/hooks/maintenance.ts` | …maintenance items + completions |
| `apps/web/src/lib/hooks/contractors.ts` | …contractors + contractor-links |
| `apps/web/src/lib/hooks/warranties.ts` | …warranties |
| `apps/web/src/lib/hooks/plants.ts` | …plants + care schedules + care completions + harvests |
| `apps/web/src/lib/hooks/documents.ts` | …documents + document-links (upload uses multipart) |
| `apps/web/src/lib/hooks/invites.ts` | …invites |
| `apps/web/src/lib/hooks/report-links.ts` | …report-links |
| `apps/web/src/lib/hooks/index.ts` | Re-export all |
| `apps/web/src/lib/providers/home-provider.tsx` | Replaces `DbProvider` — exposes `homeId`/`userId`/`climateZone` via context, no sync client |
| `apps/web/src/lib/providers/query-provider.tsx` | `QueryClientProvider` wrapper |

### Modify
| Path | Change |
|------|--------|
| `apps/web/package.json` | Remove `@honeydew/sync-client`, `@tanstack/db`, `@tanstack/react-store`, `drizzle-orm`. Add `@better-auth/api-key`. |
| `apps/web/wrangler.jsonc` | Remove `d1_databases` + `r2_buckets` bindings; add `services` binding pointing to `honeydew-api`; update `BETTER_AUTH_URL` var. |
| `apps/web/src/app/layout.tsx` | Wrap body in `<QueryProvider>` |
| `apps/web/src/app/(app)/layout.tsx` | Fetch home via `serverApi` instead of direct Drizzle query; swap `DbProvider` → `HomeProvider` |
| `apps/web/src/lib/auth-client.ts` | Set `baseURL: "https://api.honeydewdone.app"` + add `apiKeyClient` plugin |
| `apps/web/src/lib/require-auth.ts` | Drop direct Drizzle query for home membership; hit API worker via `serverApi` |
| `apps/web/src/env.d.ts` (or `cloudflare-env.d.ts`) | Update CloudflareEnv to drop D1/R2 bindings, add `API` service binding |
| `apps/web/src/app/(app)/dashboard/page.tsx` | Use React Query hooks |
| `apps/web/src/app/(app)/tasks/**/*.tsx` | Use React Query hooks |
| `apps/web/src/app/(app)/maintenance/**/*.tsx` | Use React Query hooks |
| `apps/web/src/app/(app)/plants/**/*.tsx` | Use React Query hooks |
| `apps/web/src/app/(app)/contractors/**/*.tsx` | Use React Query hooks |
| `apps/web/src/app/(app)/inventory/**/*.tsx` | Use React Query hooks |
| `apps/web/src/app/(app)/documents/**/*.tsx` | Use React Query hooks |
| `apps/web/src/app/(app)/settings/**/*.tsx` | Use React Query hooks (rooms, members, report-links sections) |
| `apps/web/src/app/report/[token]/page.tsx` | Fetch report via API worker (no direct D1) |
| `apps/web/src/app/(auth)/**/*.tsx` | No change — Better Auth client already abstracts the `baseURL` |

---

## Task 1: Dependencies, wrangler config, env types, auth client

**Files:**
- Modify: `apps/web/package.json`, `apps/web/wrangler.jsonc`, `apps/web/src/lib/auth-client.ts`, `apps/web/cloudflare-env.d.ts` (or equivalent)

- [ ] **Step 1: Update `apps/web/package.json` dependencies**

  Remove these lines from `dependencies`:
  ```
  "@honeydew/sync-client": "workspace:*",
  "@tanstack/db": "^0.6.4",
  "@tanstack/react-store": "^0.7.0",
  "drizzle-orm": "^0.45.2",
  ```

  Add this line (alphabetically, before `@honeydew/core`):
  ```
  "@better-auth/api-key": "^1.6.8",
  ```

  Keep `@tanstack/react-query`, `better-auth`, `@honeydew/core`, `@honeydew/db` (still used for types only), `@honeydew/ui`. Do NOT remove `@honeydew/db` — types are still imported (`Task`, `Room`, etc. come from `@honeydew/core`, but the schema package may still be referenced by some UI code; verify before deleting).

- [ ] **Step 2: Replace `apps/web/wrangler.jsonc` with:**

  ```jsonc
  {
    "name": "honeydew-web",
    "account_id": "a4d0d1d78d27ace242a34b77894fce25",
    "main": ".open-next/worker.js",
    "compatibility_date": "2025-04-01",
    "compatibility_flags": ["nodejs_compat"],
    "assets": {
      "directory": ".open-next/assets",
      "binding": "ASSETS"
    },
    "vars": {
      "BETTER_AUTH_URL": "https://api.honeydewdone.app",
      "NEXT_PUBLIC_API_URL": "https://api.honeydewdone.app"
    },
    "services": [
      {
        "binding": "API",
        "service": "honeydew-api"
      }
    ],
    "routes": [
      { "pattern": "honeydewdone.app", "custom_domain": true },
      { "pattern": "www.honeydewdone.app", "custom_domain": true }
    ],
    "observability": {
      "enabled": true,
      "head_sampling_rate": 1
    }
  }
  ```

- [ ] **Step 3: Update Cloudflare env types**

  Find the generated CloudflareEnv type (likely `apps/web/cloudflare-env.d.ts`, `apps/web/env.d.ts`, or regenerated via `bunx wrangler types`). Run `bunx wrangler types` from `apps/web/` to regenerate against the new `wrangler.jsonc`. Verify the output has:

  ```typescript
  interface CloudflareEnv {
    ASSETS: Fetcher;
    API: Fetcher;
    BETTER_AUTH_URL: string;
    NEXT_PUBLIC_API_URL: string;
  }
  ```

  No `DB: D1Database`, no `R2_BUCKET: R2Bucket`.

- [ ] **Step 4: Replace `apps/web/src/lib/auth-client.ts`**

  ```typescript
  "use client";

  import { apiKeyClient } from "@better-auth/api-key/client";
  import { magicLinkClient } from "better-auth/client/plugins";
  import { createAuthClient } from "better-auth/react";

  export const authClient = createAuthClient({
    baseURL: "https://api.honeydewdone.app",
    plugins: [magicLinkClient(), apiKeyClient()],
  });

  export const { signIn, signOut, signUp, useSession } = authClient;
  ```

  For local dev, Next.js will hit the deployed `api.honeydewdone.app` by default. If you run the API worker locally on `http://localhost:8788`, set `NEXT_PUBLIC_API_URL` in `.dev.vars` and thread it into `createAuthClient`'s `baseURL` via `process.env.NEXT_PUBLIC_API_URL ?? "https://api.honeydewdone.app"`. For this plan, the string literal is fine — we can switch to env-driven later if needed.

- [ ] **Step 5: Install and verify**

  ```bash
  cd /Users/mmcnees/Developer/honeydew && bun install
  cd apps/web && bun typecheck
  ```

  Typecheck will fail at this point because the old `src/lib/db/` still imports `@honeydew/sync-client` which we just removed from the deps. That's expected — Task 8 deletes those files. Don't try to fix it yet. Run lint anyway: `bun lint` (it may flag unused imports in files we're about to delete; ignore).

- [ ] **Step 6: Commit**

  ```bash
  git add apps/web/package.json apps/web/wrangler.jsonc apps/web/src/lib/auth-client.ts apps/web/cloudflare-env.d.ts bun.lock
  git commit -m "chore(web): drop sync-client/tanstack-db deps, add service binding, point auth-client at api worker"
  ```

  (Swap the `cloudflare-env.d.ts` path if the actual generated file lives elsewhere. `bun.lock` is at repo root.)

---

## Task 2: API client + server wrappers + error types

**Files:**
- Create: `apps/web/src/lib/api/errors.ts`, `apps/web/src/lib/api/client.ts`, `apps/web/src/lib/api/server.ts`, `apps/web/src/lib/api/index.ts`

- [ ] **Step 1: Create `apps/web/src/lib/api/errors.ts`**

  ```typescript
  export type ApiErrorCode =
    | "UNAUTHORIZED"
    | "FORBIDDEN"
    | "NOT_FOUND"
    | "VALIDATION_ERROR"
    | "CONFLICT"
    | "GONE"
    | "RATE_LIMITED"
    | "INTERNAL_ERROR";

  export class ApiError extends Error {
    constructor(
      public readonly status: number,
      public readonly code: ApiErrorCode | string,
      message: string,
    ) {
      super(message);
      this.name = "ApiError";
    }
  }

  export async function toApiError(response: Response): Promise<ApiError> {
    let code = "INTERNAL_ERROR";
    let message = response.statusText || "Request failed";
    try {
      const body = (await response.json()) as { error?: { code?: string; message?: string } };
      if (body?.error) {
        code = body.error.code ?? code;
        message = body.error.message ?? message;
      }
    } catch {
      // non-JSON response (e.g. 502 from a gateway) — keep defaults
    }
    return new ApiError(response.status, code, message);
  }
  ```

- [ ] **Step 2: Create `apps/web/src/lib/api/client.ts`**

  ```typescript
  "use client";

  import { toApiError } from "./errors";

  const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "https://api.honeydewdone.app";

  type JsonInit = Omit<RequestInit, "body"> & { json?: unknown };

  async function request<T>(path: string, init: JsonInit = {}): Promise<T> {
    const { json, headers, ...rest } = init;
    const finalHeaders: HeadersInit = {
      ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    };
    const body = json !== undefined ? JSON.stringify(json) : (rest as RequestInit).body;

    const res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      body,
      headers: finalHeaders,
      credentials: "include", // send Better Auth session cookie
    });

    if (!res.ok) throw await toApiError(res);

    if (res.status === 204) return undefined as T;

    const ct = res.headers.get("Content-Type") ?? "";
    if (!ct.includes("application/json")) return undefined as T;

    return (await res.json()) as T;
  }

  export const apiClient = {
    get: <T>(path: string, init?: Omit<JsonInit, "json">) => request<T>(path, { ...init, method: "GET" }),
    post: <T>(path: string, json?: unknown, init?: Omit<JsonInit, "json">) =>
      request<T>(path, { ...init, method: "POST", json }),
    patch: <T>(path: string, json?: unknown, init?: Omit<JsonInit, "json">) =>
      request<T>(path, { ...init, method: "PATCH", json }),
    delete: <T = void>(path: string, init?: Omit<JsonInit, "json">) =>
      request<T>(path, { ...init, method: "DELETE" }),
    /**
     * Multipart form upload. Pass a fully-formed `FormData`.
     * Do not set Content-Type manually — the browser sets the multipart boundary.
     */
    upload: async <T>(path: string, form: FormData): Promise<T> => {
      const res = await fetch(`${API_BASE}${path}`, {
        method: "POST",
        body: form,
        credentials: "include",
      });
      if (!res.ok) throw await toApiError(res);
      return (await res.json()) as T;
    },
  };
  ```

- [ ] **Step 3: Create `apps/web/src/lib/api/server.ts`**

  ```typescript
  import "server-only";
  import { getCloudflareContext } from "@opennextjs/cloudflare";
  import { headers } from "next/headers";
  import { toApiError } from "./errors";

  /**
   * Call the API worker from a Server Component via the Cloudflare Service Binding.
   * Forwards the inbound cookie so Better Auth can validate the session.
   *
   * The `http://internal` origin is a placeholder — service bindings ignore the
   * host and route directly to the bound worker. Using a real origin just keeps
   * the URL parser happy.
   */
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const { env } = await getCloudflareContext({ async: true });
    const cookieHeader = (await headers()).get("cookie") ?? "";

    const forwardedHeaders = new Headers(init.headers);
    if (cookieHeader && !forwardedHeaders.has("cookie")) {
      forwardedHeaders.set("cookie", cookieHeader);
    }

    const res = await env.API.fetch(
      new Request(`http://internal${path}`, { ...init, headers: forwardedHeaders }),
    );

    if (!res.ok) throw await toApiError(res);
    if (res.status === 204) return undefined as T;

    const ct = res.headers.get("Content-Type") ?? "";
    if (!ct.includes("application/json")) return undefined as T;

    return (await res.json()) as T;
  }

  export const serverApi = {
    get: <T>(path: string, init?: RequestInit) => request<T>(path, { ...init, method: "GET" }),
    post: <T>(path: string, body?: unknown, init?: RequestInit) =>
      request<T>(path, {
        ...init,
        method: "POST",
        body: body !== undefined ? JSON.stringify(body) : undefined,
        headers: { "Content-Type": "application/json", ...init?.headers },
      }),
  };
  ```

- [ ] **Step 4: Create `apps/web/src/lib/api/index.ts`**

  ```typescript
  export { apiClient } from "./client";
  export { ApiError, type ApiErrorCode } from "./errors";
  // serverApi intentionally NOT re-exported here — it's server-only.
  // Import from "@/lib/api/server" directly in Server Components.
  ```

- [ ] **Step 5: Typecheck + commit**

  ```bash
  cd apps/web && bun typecheck 2>&1 | head -40
  ```

  Expect pre-existing failures in `src/lib/db/` (deleted in Task 8) but no new errors in the files you just created. Ignore the old failures.

  ```bash
  git add apps/web/src/lib/api/
  git commit -m "feat(web): add api client/server wrappers and ApiError type"
  ```

---

## Task 3: React Query hooks — canonical rooms pattern

This task creates **one** hook file (rooms) that defines the patterns all other entities follow. Tasks 4–9 replicate the pattern per entity.

**Files:**
- Create: `apps/web/src/lib/hooks/rooms.ts`, `apps/web/src/lib/hooks/homes.ts`, `apps/web/src/lib/hooks/index.ts`

- [ ] **Step 1: Create `apps/web/src/lib/hooks/homes.ts`**

  ```typescript
  "use client";

  import type { Home } from "@honeydew/core";
  import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
  import { apiClient } from "@/lib/api";

  export const homesKey = ["homes"] as const;
  export const homeKey = (homeId: string) => ["homes", homeId] as const;

  export function useHomes() {
    return useQuery({
      queryKey: homesKey,
      queryFn: () => apiClient.get<Home[]>("/v1/homes"),
    });
  }

  export function useHome(homeId: string) {
    return useQuery({
      queryKey: homeKey(homeId),
      queryFn: () => apiClient.get<Home>(`/v1/homes/${homeId}`),
      enabled: Boolean(homeId),
    });
  }

  export function useUpdateHome(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (patch: Partial<Home>) => apiClient.patch<Home>(`/v1/homes/${homeId}`, patch),
      onSuccess: (home) => {
        qc.setQueryData(homeKey(homeId), home);
        qc.invalidateQueries({ queryKey: homesKey });
      },
    });
  }
  ```

- [ ] **Step 2: Create `apps/web/src/lib/hooks/rooms.ts` (canonical CRUD pattern)**

  ```typescript
  "use client";

  import type { Room } from "@honeydew/core";
  import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
  import { apiClient } from "@/lib/api";

  export const roomsKey = (homeId: string) => ["rooms", homeId] as const;
  export const roomKey = (homeId: string, id: string) => ["rooms", homeId, id] as const;

  export function useRooms(homeId: string) {
    return useQuery({
      queryKey: roomsKey(homeId),
      queryFn: () => apiClient.get<Room[]>(`/v1/homes/${homeId}/rooms`),
      enabled: Boolean(homeId),
    });
  }

  export type CreateRoomInput = {
    name: string;
    floor?: string | null;
    sortOrder?: number;
  };

  export function useCreateRoom(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: CreateRoomInput) =>
        apiClient.post<Room>(`/v1/homes/${homeId}/rooms`, input),
      onSuccess: () => qc.invalidateQueries({ queryKey: roomsKey(homeId) }),
    });
  }

  export type UpdateRoomInput = {
    id: string;
    name?: string;
    floor?: string | null;
    sortOrder?: number;
  };

  export function useUpdateRoom(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ id, ...patch }: UpdateRoomInput) =>
        apiClient.patch<Room>(`/v1/homes/${homeId}/rooms/${id}`, patch),
      onSuccess: (room) => {
        qc.setQueryData(roomKey(homeId, room.id), room);
        qc.invalidateQueries({ queryKey: roomsKey(homeId) });
      },
    });
  }

  export function useDeleteRoom(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/rooms/${id}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: roomsKey(homeId) }),
    });
  }
  ```

- [ ] **Step 3: Create `apps/web/src/lib/hooks/index.ts`**

  Start with:
  ```typescript
  export * from "./homes";
  export * from "./rooms";
  ```

  Tasks 4–9 append more re-exports as they add more hook files.

- [ ] **Step 4: Typecheck + commit**

  ```bash
  cd apps/web && bun typecheck 2>&1 | grep -E "src/lib/hooks" || echo "hooks clean"
  git add apps/web/src/lib/hooks/
  git commit -m "feat(web): react query hooks for homes + rooms (canonical pattern)"
  ```

  Expect pre-existing errors in `src/lib/db/` and `src/app/(app)/`; those go away in later tasks.

---

## Task 4: Hook files for inventory, tasks, contractors, warranties

These are all simple CRUD like rooms. Each hook file follows the rooms pattern exactly — adapt field names.

**Files:**
- Create: `apps/web/src/lib/hooks/inventory.ts`, `tasks.ts`, `contractors.ts`, `warranties.ts`
- Modify: `apps/web/src/lib/hooks/index.ts` (add re-exports)

- [ ] **Step 1: Create `apps/web/src/lib/hooks/inventory.ts`**

  Mirror the rooms.ts structure. Type is `InventoryItem` from `@honeydew/core`. Endpoint base is `/v1/homes/${homeId}/inventory`. Export hook names: `useInventoryItems`, `useCreateInventoryItem`, `useUpdateInventoryItem`, `useDeleteInventoryItem`. `CreateInventoryInput` includes all optional fields from the API's Zod schema (`name`, `category`, `location`, `roomId`, `manufacturer`, `modelNumber`, `serialNumber`, `installDate`, `purchasePrice`, `condition`, `color`, `dimensions`, `notes`). For dates, accept `Date | string` and JSON-serialize.

  Full file:

  ```typescript
  "use client";

  import type { InventoryItem } from "@honeydew/core";
  import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
  import { apiClient } from "@/lib/api";

  export const inventoryKey = (homeId: string) => ["inventory", homeId] as const;
  export const inventoryItemKey = (homeId: string, id: string) =>
    ["inventory", homeId, id] as const;

  export function useInventoryItems(homeId: string) {
    return useQuery({
      queryKey: inventoryKey(homeId),
      queryFn: () => apiClient.get<InventoryItem[]>(`/v1/homes/${homeId}/inventory`),
      enabled: Boolean(homeId),
    });
  }

  export type CreateInventoryInput = Partial<
    Omit<InventoryItem, "id" | "homeId" | "createdAt" | "updatedAt">
  > & { name: string };

  export function useCreateInventoryItem(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: CreateInventoryInput) =>
        apiClient.post<InventoryItem>(`/v1/homes/${homeId}/inventory`, input),
      onSuccess: () => qc.invalidateQueries({ queryKey: inventoryKey(homeId) }),
    });
  }

  export type UpdateInventoryInput = { id: string } & Partial<
    Omit<InventoryItem, "id" | "homeId" | "createdAt" | "updatedAt">
  >;

  export function useUpdateInventoryItem(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ id, ...patch }: UpdateInventoryInput) =>
        apiClient.patch<InventoryItem>(`/v1/homes/${homeId}/inventory/${id}`, patch),
      onSuccess: (item) => {
        qc.setQueryData(inventoryItemKey(homeId, item.id), item);
        qc.invalidateQueries({ queryKey: inventoryKey(homeId) });
      },
    });
  }

  export function useDeleteInventoryItem(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/inventory/${id}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: inventoryKey(homeId) }),
    });
  }
  ```

- [ ] **Step 2: Create `apps/web/src/lib/hooks/tasks.ts`**

  ```typescript
  "use client";

  import type { Task } from "@honeydew/core";
  import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
  import { apiClient } from "@/lib/api";

  export const tasksKey = (homeId: string) => ["tasks", homeId] as const;
  export const taskKey = (homeId: string, id: string) => ["tasks", homeId, id] as const;

  export function useTasks(homeId: string) {
    return useQuery({
      queryKey: tasksKey(homeId),
      queryFn: () => apiClient.get<Task[]>(`/v1/homes/${homeId}/tasks`),
      enabled: Boolean(homeId),
    });
  }

  export type CreateTaskInput = Partial<Omit<Task, "id" | "homeId" | "createdAt" | "updatedAt">> & {
    title: string;
  };

  export function useCreateTask(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: CreateTaskInput) =>
        apiClient.post<Task>(`/v1/homes/${homeId}/tasks`, input),
      onSuccess: () => qc.invalidateQueries({ queryKey: tasksKey(homeId) }),
    });
  }

  export type UpdateTaskInput = { id: string } & Partial<
    Omit<Task, "id" | "homeId" | "createdAt" | "updatedAt">
  >;

  export function useUpdateTask(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ id, ...patch }: UpdateTaskInput) =>
        apiClient.patch<Task>(`/v1/homes/${homeId}/tasks/${id}`, patch),
      onSuccess: (task) => {
        qc.setQueryData(taskKey(homeId, task.id), task);
        qc.invalidateQueries({ queryKey: tasksKey(homeId) });
      },
    });
  }

  export function useDeleteTask(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/tasks/${id}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: tasksKey(homeId) }),
    });
  }
  ```

- [ ] **Step 3: Create `apps/web/src/lib/hooks/contractors.ts`**

  Follows the same pattern. Adds two extra mutations for contractor-links:

  ```typescript
  "use client";

  import type { Contractor, ContractorLink } from "@honeydew/core";
  import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
  import { apiClient } from "@/lib/api";

  export const contractorsKey = (homeId: string) => ["contractors", homeId] as const;
  export const contractorKey = (homeId: string, id: string) => ["contractors", homeId, id] as const;

  export function useContractors(homeId: string) {
    return useQuery({
      queryKey: contractorsKey(homeId),
      queryFn: () => apiClient.get<Contractor[]>(`/v1/homes/${homeId}/contractors`),
      enabled: Boolean(homeId),
    });
  }

  export type CreateContractorInput = Partial<
    Omit<Contractor, "id" | "homeId" | "createdAt" | "updatedAt">
  > & { name: string };

  export function useCreateContractor(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: CreateContractorInput) =>
        apiClient.post<Contractor>(`/v1/homes/${homeId}/contractors`, input),
      onSuccess: () => qc.invalidateQueries({ queryKey: contractorsKey(homeId) }),
    });
  }

  export type UpdateContractorInput = { id: string } & Partial<
    Omit<Contractor, "id" | "homeId" | "createdAt" | "updatedAt">
  >;

  export function useUpdateContractor(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ id, ...patch }: UpdateContractorInput) =>
        apiClient.patch<Contractor>(`/v1/homes/${homeId}/contractors/${id}`, patch),
      onSuccess: (c) => {
        qc.setQueryData(contractorKey(homeId, c.id), c);
        qc.invalidateQueries({ queryKey: contractorsKey(homeId) });
      },
    });
  }

  export function useDeleteContractor(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/contractors/${id}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: contractorsKey(homeId) }),
    });
  }

  // ─── Contractor links ──────────────────────────────────────────────────────
  // Parent entities carry their own cache — invalidate them on link changes so
  // the parent's "contractors" list re-reads.

  export type LinkInput = {
    contractorId: string;
    entityType: "task" | "maintenance_item" | "inventory_item";
    entityId: string;
  };

  export function useLinkContractor(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ contractorId, entityType, entityId }: LinkInput) =>
        apiClient.post<ContractorLink>(`/v1/homes/${homeId}/contractors/${contractorId}/links`, {
          entityType,
          entityId,
        }),
      onSuccess: (_link, vars) => {
        qc.invalidateQueries({ queryKey: contractorsKey(homeId) });
        // Surface in parent entity's cache too; caller may additionally invalidate.
        qc.invalidateQueries({ queryKey: [vars.entityType, homeId, vars.entityId] });
      },
    });
  }

  export function useUnlinkContractor(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ contractorId, linkId }: { contractorId: string; linkId: string }) =>
        apiClient.delete(`/v1/homes/${homeId}/contractors/${contractorId}/links/${linkId}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: contractorsKey(homeId) }),
    });
  }
  ```

- [ ] **Step 4: Create `apps/web/src/lib/hooks/warranties.ts`**

  ```typescript
  "use client";

  import type { Warranty } from "@honeydew/core";
  import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
  import { apiClient } from "@/lib/api";

  export const warrantiesKey = (homeId: string) => ["warranties", homeId] as const;
  export const warrantyKey = (homeId: string, id: string) => ["warranties", homeId, id] as const;

  export function useWarranties(homeId: string) {
    return useQuery({
      queryKey: warrantiesKey(homeId),
      queryFn: () => apiClient.get<Warranty[]>(`/v1/homes/${homeId}/warranties`),
      enabled: Boolean(homeId),
    });
  }

  export type CreateWarrantyInput = Partial<
    Omit<Warranty, "id" | "homeId" | "createdAt" | "updatedAt">
  > & {
    inventoryItemId: string;
    name: string;
    expiresAt: Date | string;
  };

  export function useCreateWarranty(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: CreateWarrantyInput) =>
        apiClient.post<Warranty>(`/v1/homes/${homeId}/warranties`, input),
      onSuccess: () => qc.invalidateQueries({ queryKey: warrantiesKey(homeId) }),
    });
  }

  export type UpdateWarrantyInput = { id: string } & Partial<
    Omit<Warranty, "id" | "homeId" | "inventoryItemId" | "createdAt" | "updatedAt">
  >;

  export function useUpdateWarranty(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ id, ...patch }: UpdateWarrantyInput) =>
        apiClient.patch<Warranty>(`/v1/homes/${homeId}/warranties/${id}`, patch),
      onSuccess: (w) => {
        qc.setQueryData(warrantyKey(homeId, w.id), w);
        qc.invalidateQueries({ queryKey: warrantiesKey(homeId) });
      },
    });
  }

  export function useDeleteWarranty(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/warranties/${id}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: warrantiesKey(homeId) }),
    });
  }
  ```

- [ ] **Step 5: Update `apps/web/src/lib/hooks/index.ts`**

  ```typescript
  export * from "./contractors";
  export * from "./homes";
  export * from "./inventory";
  export * from "./rooms";
  export * from "./tasks";
  export * from "./warranties";
  ```

- [ ] **Step 6: Typecheck + commit**

  ```bash
  cd apps/web && bun typecheck 2>&1 | grep -E "src/lib/hooks/(inventory|tasks|contractors|warranties)\.ts" || echo "new hooks clean"
  git add apps/web/src/lib/hooks/
  git commit -m "feat(web): react query hooks for inventory, tasks, contractors, warranties"
  ```

---

## Task 5: Hook files for maintenance, plants, documents, invites, report-links

**Files:**
- Create: `apps/web/src/lib/hooks/maintenance.ts`, `plants.ts`, `documents.ts`, `invites.ts`, `report-links.ts`
- Modify: `apps/web/src/lib/hooks/index.ts`

- [ ] **Step 1: Create `apps/web/src/lib/hooks/maintenance.ts`**

  Mirrors tasks.ts plus a completions sub-resource. Logging a completion invalidates both `maintenanceKey` (item changes) and `maintenanceCompletionsKey`.

  ```typescript
  "use client";

  import type { MaintenanceCompletion, MaintenanceItem } from "@honeydew/core";
  import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
  import { apiClient } from "@/lib/api";

  export const maintenanceKey = (homeId: string) => ["maintenance", homeId] as const;
  export const maintenanceItemKey = (homeId: string, id: string) =>
    ["maintenance", homeId, id] as const;
  export const maintenanceCompletionsKey = (homeId: string) =>
    ["maintenance-completions", homeId] as const;

  export function useMaintenanceItems(homeId: string) {
    return useQuery({
      queryKey: maintenanceKey(homeId),
      queryFn: () => apiClient.get<MaintenanceItem[]>(`/v1/homes/${homeId}/maintenance`),
      enabled: Boolean(homeId),
    });
  }

  export type CreateMaintenanceInput = Partial<
    Omit<MaintenanceItem, "id" | "homeId" | "createdAt" | "updatedAt">
  > & {
    title: string;
    intervalType: "days" | "weeks" | "months" | "seasonal";
    intervalValue: number;
  };

  export function useCreateMaintenanceItem(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: CreateMaintenanceInput) =>
        apiClient.post<MaintenanceItem>(`/v1/homes/${homeId}/maintenance`, input),
      onSuccess: () => qc.invalidateQueries({ queryKey: maintenanceKey(homeId) }),
    });
  }

  export type UpdateMaintenanceInput = { id: string } & Partial<
    Omit<MaintenanceItem, "id" | "homeId" | "createdAt" | "updatedAt">
  >;

  export function useUpdateMaintenanceItem(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ id, ...patch }: UpdateMaintenanceInput) =>
        apiClient.patch<MaintenanceItem>(`/v1/homes/${homeId}/maintenance/${id}`, patch),
      onSuccess: (item) => {
        qc.setQueryData(maintenanceItemKey(homeId, item.id), item);
        qc.invalidateQueries({ queryKey: maintenanceKey(homeId) });
      },
    });
  }

  export function useDeleteMaintenanceItem(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/maintenance/${id}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: maintenanceKey(homeId) }),
    });
  }

  // ─── Completions ───────────────────────────────────────────────────────────
  // There's no top-level list endpoint for completions in the API — all pages
  // that need "recent completions across items" should query per-item or we
  // add a batched endpoint later. For now, expose the create/delete mutations
  // which the UI uses when logging/unlogging a completion on a specific item.

  export type LogCompletionInput = {
    itemId: string;
    completedAt?: Date | string;
    cost?: number;
    contractorId?: string;
    notes?: string;
  };

  export function useLogMaintenanceCompletion(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ itemId, ...body }: LogCompletionInput) =>
        apiClient.post<MaintenanceCompletion>(
          `/v1/homes/${homeId}/maintenance/${itemId}/completions`,
          body,
        ),
      onSuccess: (_c, vars) => {
        qc.invalidateQueries({ queryKey: maintenanceKey(homeId) });
        qc.invalidateQueries({ queryKey: maintenanceItemKey(homeId, vars.itemId) });
        qc.invalidateQueries({ queryKey: maintenanceCompletionsKey(homeId) });
      },
    });
  }

  export function useDeleteMaintenanceCompletion(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ itemId, completionId }: { itemId: string; completionId: string }) =>
        apiClient.delete(
          `/v1/homes/${homeId}/maintenance/${itemId}/completions/${completionId}`,
        ),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: maintenanceKey(homeId) });
        qc.invalidateQueries({ queryKey: maintenanceCompletionsKey(homeId) });
      },
    });
  }
  ```

  > **Note:** The prior app relied on a top-level `maintenanceCompletions` collection for the dashboard's "recent activity" and the history page. Since the API doesn't have a `GET /v1/homes/:homeId/maintenance/completions` endpoint yet, Task 9 of this plan replaces that data path with a client-side merge: query each item's completions individually via React Query's parallel queries, or add the batched endpoint to the API worker. Prefer adding the endpoint — document the decision in Task 9's report. **This is a real follow-up to call out.**

- [ ] **Step 2: Create `apps/web/src/lib/hooks/plants.ts`**

  ```typescript
  "use client";

  import type { Harvest, Plant, PlantCareSchedule } from "@honeydew/core";
  import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
  import { apiClient } from "@/lib/api";

  export const plantsKey = (homeId: string) => ["plants", homeId] as const;
  export const plantKey = (homeId: string, id: string) => ["plants", homeId, id] as const;
  export const plantSchedulesKey = (homeId: string, plantId: string) =>
    ["plants", homeId, plantId, "care-schedules"] as const;
  export const plantHarvestsKey = (homeId: string, plantId: string) =>
    ["plants", homeId, plantId, "harvests"] as const;

  export function usePlants(homeId: string) {
    return useQuery({
      queryKey: plantsKey(homeId),
      queryFn: () => apiClient.get<Plant[]>(`/v1/homes/${homeId}/plants`),
      enabled: Boolean(homeId),
    });
  }

  export type CreatePlantInput = Partial<Omit<Plant, "id" | "homeId" | "createdAt" | "updatedAt">> & {
    name: string;
    type: string;
  };

  export function useCreatePlant(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: CreatePlantInput) =>
        apiClient.post<Plant>(`/v1/homes/${homeId}/plants`, input),
      onSuccess: () => qc.invalidateQueries({ queryKey: plantsKey(homeId) }),
    });
  }

  export type UpdatePlantInput = { id: string } & Partial<
    Omit<Plant, "id" | "homeId" | "createdAt" | "updatedAt">
  >;

  export function useUpdatePlant(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ id, ...patch }: UpdatePlantInput) =>
        apiClient.patch<Plant>(`/v1/homes/${homeId}/plants/${id}`, patch),
      onSuccess: (plant) => {
        qc.setQueryData(plantKey(homeId, plant.id), plant);
        qc.invalidateQueries({ queryKey: plantsKey(homeId) });
      },
    });
  }

  export function useDeletePlant(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/plants/${id}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: plantsKey(homeId) }),
    });
  }

  export function usePlantCareSchedules(homeId: string, plantId: string) {
    return useQuery({
      queryKey: plantSchedulesKey(homeId, plantId),
      queryFn: () =>
        apiClient.get<PlantCareSchedule[]>(`/v1/homes/${homeId}/plants/${plantId}/care-schedules`),
      enabled: Boolean(homeId) && Boolean(plantId),
    });
  }

  export type CreateScheduleInput = {
    plantId: string;
    careType:
      | "water"
      | "fertilize"
      | "prune"
      | "repot"
      | "mow"
      | "aerate"
      | "weed"
      | "harvest"
      | "inspect"
      | "other";
    intervalType: "days" | "weeks" | "months" | "seasonal";
    intervalValue: number;
    season?: "spring" | "summer" | "fall" | "winter";
    assignedTo?: string;
    nextDueAt?: Date | string;
  };

  export function useCreatePlantCareSchedule(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ plantId, ...body }: CreateScheduleInput) =>
        apiClient.post<PlantCareSchedule>(
          `/v1/homes/${homeId}/plants/${plantId}/care-schedules`,
          body,
        ),
      onSuccess: (_s, vars) =>
        qc.invalidateQueries({ queryKey: plantSchedulesKey(homeId, vars.plantId) }),
    });
  }

  export function useDeletePlantCareSchedule(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ plantId, scheduleId }: { plantId: string; scheduleId: string }) =>
        apiClient.delete(
          `/v1/homes/${homeId}/plants/${plantId}/care-schedules/${scheduleId}`,
        ),
      onSuccess: (_v, vars) =>
        qc.invalidateQueries({ queryKey: plantSchedulesKey(homeId, vars.plantId) }),
    });
  }

  export function useLogPlantCareCompletion(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({
        plantId,
        scheduleId,
        completedAt,
        notes,
      }: {
        plantId: string;
        scheduleId: string;
        completedAt?: Date | string;
        notes?: string;
      }) =>
        apiClient.post(
          `/v1/homes/${homeId}/plants/${plantId}/care-schedules/${scheduleId}/completions`,
          { completedAt, notes },
        ),
      onSuccess: (_, vars) =>
        qc.invalidateQueries({ queryKey: plantSchedulesKey(homeId, vars.plantId) }),
    });
  }

  export function usePlantHarvests(homeId: string, plantId: string) {
    return useQuery({
      queryKey: plantHarvestsKey(homeId, plantId),
      queryFn: () =>
        apiClient.get<Harvest[]>(`/v1/homes/${homeId}/plants/${plantId}/harvests`),
      enabled: Boolean(homeId) && Boolean(plantId),
    });
  }

  export function useCreateHarvest(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({
        plantId,
        ...body
      }: {
        plantId: string;
        harvestedAt?: Date | string;
        quantity?: number;
        unit?: "lbs" | "oz" | "kg" | "g" | "count" | "bunches" | "other";
        notes?: string;
      }) => apiClient.post<Harvest>(`/v1/homes/${homeId}/plants/${plantId}/harvests`, body),
      onSuccess: (_h, vars) =>
        qc.invalidateQueries({ queryKey: plantHarvestsKey(homeId, vars.plantId) }),
    });
  }

  export function useDeleteHarvest(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ plantId, harvestId }: { plantId: string; harvestId: string }) =>
        apiClient.delete(`/v1/homes/${homeId}/plants/${plantId}/harvests/${harvestId}`),
      onSuccess: (_v, vars) =>
        qc.invalidateQueries({ queryKey: plantHarvestsKey(homeId, vars.plantId) }),
    });
  }
  ```

- [ ] **Step 3: Create `apps/web/src/lib/hooks/documents.ts`**

  ```typescript
  "use client";

  import type { Document, DocumentLink } from "@honeydew/core";
  import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
  import { apiClient } from "@/lib/api";

  export const documentsKey = (homeId: string) => ["documents", homeId] as const;
  export const documentKey = (homeId: string, id: string) => ["documents", homeId, id] as const;

  export function useDocuments(homeId: string) {
    return useQuery({
      queryKey: documentsKey(homeId),
      queryFn: () => apiClient.get<Document[]>(`/v1/homes/${homeId}/documents`),
      enabled: Boolean(homeId),
    });
  }

  export function useUploadDocument(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ file, category }: { file: File; category?: string }) => {
        const form = new FormData();
        form.append("file", file);
        if (category) form.append("category", category);
        return apiClient.upload<Document>(`/v1/homes/${homeId}/documents`, form);
      },
      onSuccess: () => qc.invalidateQueries({ queryKey: documentsKey(homeId) }),
    });
  }

  export function useUpdateDocument(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ id, ...patch }: { id: string; name?: string; category?: string | null }) =>
        apiClient.patch<Document>(`/v1/homes/${homeId}/documents/${id}`, patch),
      onSuccess: (doc) => {
        qc.setQueryData(documentKey(homeId, doc.id), doc);
        qc.invalidateQueries({ queryKey: documentsKey(homeId) });
      },
    });
  }

  export function useDeleteDocument(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/documents/${id}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: documentsKey(homeId) }),
    });
  }

  /**
   * Build a URL that streams the document file. Uses the public API base so the
   * browser can render PDFs / images inline. The Better Auth cookie is sent
   * automatically by the browser because the URL is same-site to the cookie.
   */
  export function buildDocumentFileUrl(homeId: string, id: string): string {
    const base = process.env.NEXT_PUBLIC_API_URL ?? "https://api.honeydewdone.app";
    return `${base}/v1/homes/${homeId}/documents/${id}`;
  }

  // ─── Document links ────────────────────────────────────────────────────────

  export function useLinkDocument(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({
        documentId,
        entityType,
        entityId,
      }: {
        documentId: string;
        entityType: "task" | "maintenance_item" | "contractor" | "plant" | "inventory_item";
        entityId: string;
      }) =>
        apiClient.post<DocumentLink>(`/v1/homes/${homeId}/documents/${documentId}/links`, {
          entityType,
          entityId,
        }),
      onSuccess: () => qc.invalidateQueries({ queryKey: documentsKey(homeId) }),
    });
  }

  export function useUnlinkDocument(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ documentId, linkId }: { documentId: string; linkId: string }) =>
        apiClient.delete(`/v1/homes/${homeId}/documents/${documentId}/links/${linkId}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: documentsKey(homeId) }),
    });
  }
  ```

- [ ] **Step 4: Create `apps/web/src/lib/hooks/invites.ts`**

  ```typescript
  "use client";

  import type { HomeInvite } from "@honeydew/core";
  import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
  import { apiClient } from "@/lib/api";

  export const invitesKey = (homeId: string) => ["invites", homeId] as const;

  export function useInvites(homeId: string) {
    return useQuery({
      queryKey: invitesKey(homeId),
      queryFn: () => apiClient.get<HomeInvite[]>(`/v1/homes/${homeId}/invites`),
      enabled: Boolean(homeId),
    });
  }

  export function useCreateInvite(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ email, role }: { email: string; role?: "owner" | "member" | "guest" }) =>
        apiClient.post<HomeInvite>(`/v1/homes/${homeId}/invites`, { email, role }),
      onSuccess: () => qc.invalidateQueries({ queryKey: invitesKey(homeId) }),
    });
  }

  export function useRevokeInvite(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (inviteId: string) =>
        apiClient.delete(`/v1/homes/${homeId}/invites/${inviteId}`),
      onSuccess: () => qc.invalidateQueries({ queryKey: invitesKey(homeId) }),
    });
  }

  export function useAcceptInvite() {
    return useMutation({
      mutationFn: ({ homeId, token }: { homeId: string; token: string }) =>
        apiClient.post<{ homeId: string; role: "owner" | "member" | "guest" }>(
          `/v1/homes/${homeId}/invites/accept`,
          { token },
        ),
    });
  }
  ```

- [ ] **Step 5: Create `apps/web/src/lib/hooks/report-links.ts`**

  ```typescript
  "use client";

  import type { HomeReportLink } from "@honeydew/core";
  import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
  import { apiClient } from "@/lib/api";

  export const reportLinksKey = (homeId: string) => ["report-links", homeId] as const;

  export function useReportLinks(homeId: string) {
    return useQuery({
      queryKey: reportLinksKey(homeId),
      queryFn: () => apiClient.get<HomeReportLink[]>(`/v1/homes/${homeId}/report-links`),
      enabled: Boolean(homeId),
    });
  }

  export function useCreateReportLink(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: { expiresInDays?: number } = {}) =>
        apiClient.post<HomeReportLink>(`/v1/homes/${homeId}/report-links`, input),
      onSuccess: () => qc.invalidateQueries({ queryKey: reportLinksKey(homeId) }),
    });
  }

  export function useRevokeReportLink(homeId: string) {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: string) => apiClient.patch(`/v1/homes/${homeId}/report-links/${id}`, {}),
      onSuccess: () => qc.invalidateQueries({ queryKey: reportLinksKey(homeId) }),
    });
  }
  ```

- [ ] **Step 6: Update `apps/web/src/lib/hooks/index.ts`**

  ```typescript
  export * from "./contractors";
  export * from "./documents";
  export * from "./homes";
  export * from "./inventory";
  export * from "./invites";
  export * from "./maintenance";
  export * from "./plants";
  export * from "./report-links";
  export * from "./rooms";
  export * from "./tasks";
  export * from "./warranties";
  ```

- [ ] **Step 7: Typecheck + commit**

  ```bash
  cd apps/web && bun typecheck 2>&1 | grep -E "src/lib/hooks/(maintenance|plants|documents|invites|report-links)\.ts" || echo "new hooks clean"
  git add apps/web/src/lib/hooks/
  git commit -m "feat(web): react query hooks for maintenance, plants, documents, invites, report-links"
  ```

---

## Task 6: QueryProvider + HomeProvider + root layout + app layout

**Files:**
- Create: `apps/web/src/lib/providers/query-provider.tsx`, `apps/web/src/lib/providers/home-provider.tsx`
- Modify: `apps/web/src/app/layout.tsx`, `apps/web/src/app/(app)/layout.tsx`, `apps/web/src/lib/require-auth.ts`

- [ ] **Step 1: Create `apps/web/src/lib/providers/query-provider.tsx`**

  ```typescript
  "use client";

  import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
  import { useState } from "react";

  export function QueryProvider({ children }: { children: React.ReactNode }) {
    const [client] = useState(
      () =>
        new QueryClient({
          defaultOptions: {
            queries: {
              staleTime: 30_000,
              refetchOnWindowFocus: true,
              refetchOnReconnect: true,
              retry: (failureCount, error) => {
                // Don't retry 4xx
                const status = (error as { status?: number } | null)?.status ?? 0;
                if (status >= 400 && status < 500) return false;
                return failureCount < 3;
              },
            },
          },
        }),
    );

    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  ```

- [ ] **Step 2: Create `apps/web/src/lib/providers/home-provider.tsx`**

  Replaces the old `DbProvider` with a minimal context that just carries home identity. No sync client, no collections.

  ```typescript
  "use client";

  import { createContext, useContext } from "react";

  type HomeContextValue = {
    homeId: string;
    userId: string;
    climateZone: string | null;
  };

  const HomeContext = createContext<HomeContextValue | null>(null);

  export function useHomeContext(): HomeContextValue {
    const ctx = useContext(HomeContext);
    if (!ctx) throw new Error("useHomeContext must be used within HomeProvider");
    return ctx;
  }

  /** Back-compat alias — matches the old `useDb()` call sites. */
  export const useDb = useHomeContext;

  export function HomeProvider({
    homeId,
    userId,
    climateZone,
    children,
  }: HomeContextValue & { children: React.ReactNode }) {
    return (
      <HomeContext.Provider value={{ homeId, userId, climateZone }}>
        {children}
      </HomeContext.Provider>
    );
  }
  ```

- [ ] **Step 3: Wrap root layout with QueryProvider**

  Modify `apps/web/src/app/layout.tsx` — wrap the `<body>` content with `<QueryProvider>`. Diff:

  ```tsx
  // Add import:
  import { QueryProvider } from "@/lib/providers/query-provider";

  // Inside the RootLayout return, wrap children:
  <body>
    <QueryProvider>
      {children}
    </QueryProvider>
  </body>
  ```

  Keep all existing fonts/metadata/body classes. Do not wrap the entire `<html>` in the provider — only children inside `<body>`.

- [ ] **Step 4: Replace `apps/web/src/app/(app)/layout.tsx`**

  ```typescript
  import type { Home } from "@honeydew/core";
  import { ApiError } from "@/lib/api/errors";
  import { serverApi } from "@/lib/api/server";
  import { HomeProvider } from "@/lib/providers/home-provider";
  import { requireAuth } from "@/lib/require-auth";
  import { AppShell } from "./_components/app-shell";

  export const dynamic = "force-dynamic";

  export default async function AppLayout({ children }: { children: React.ReactNode }) {
    const { user, homeId } = await requireAuth();

    let home: Home | null = null;
    try {
      home = await serverApi.get<Home>(`/v1/homes/${homeId}`);
    } catch (err) {
      // If the API rejects (403/404/etc), fall through to a blank shell rather
      // than crashing the app layout.
      if (!(err instanceof ApiError)) throw err;
    }

    return (
      <HomeProvider homeId={homeId} userId={user.id} climateZone={home?.climateZone ?? null}>
        <AppShell
          homeName={home?.name ?? "Home"}
          homeId={homeId}
          userId={user.id}
          climateZone={home?.climateZone ?? null}
        >
          {children}
        </AppShell>
      </HomeProvider>
    );
  }
  ```

- [ ] **Step 5: Update `apps/web/src/lib/require-auth.ts`**

  Read the existing file (`cat apps/web/src/lib/require-auth.ts`) and identify the direct Drizzle membership query. Replace it with:

  ```typescript
  import type { Home } from "@honeydew/core";
  import { redirect } from "next/navigation";
  import { serverApi } from "@/lib/api/server";
  import { getSession } from "@/lib/session"; // or wherever session access lives

  export async function requireAuth(): Promise<{
    user: { id: string; email: string };
    homeId: string;
  }> {
    const session = await getSession();
    if (!session?.user) redirect("/login");

    let homes: Home[] = [];
    try {
      homes = await serverApi.get<Home[]>("/v1/homes");
    } catch {
      redirect("/login");
    }
    if (homes.length === 0) redirect("/onboarding");

    return { user: session.user, homeId: homes[0].id };
  }
  ```

  > **Implementation note:** the existing `require-auth.ts` probably accesses the Better Auth server instance via `createAuth(env.DB)`. Since we're dropping `auth.ts` (Task 11) and `env.DB` (Task 1), the session check must use the API worker's cookie-validation. The simplest way in a Server Component: do an unauthenticated-safe check by calling `GET /v1/homes` — if the call returns 401, redirect. That's what the code above does. If the existing `require-auth.ts` has additional responsibilities (logging, custom redirect paths), preserve them.

- [ ] **Step 6: Typecheck + commit**

  ```bash
  cd apps/web && bun typecheck 2>&1 | tail -20
  ```

  Expected: pre-existing errors still from deleted-but-not-removed `src/lib/db/` imports in pages; no NEW errors in the files you just touched. Commit anyway:

  ```bash
  git add apps/web/src/lib/providers apps/web/src/app/layout.tsx apps/web/src/app/\(app\)/layout.tsx apps/web/src/lib/require-auth.ts
  git commit -m "feat(web): QueryProvider, HomeProvider, app layout via service binding"
  ```

---

## Task 7: Migrate tasks, inventory, contractors pages

This is the first of five migration tasks. The transformation pattern is the same in every client component:

### Migration pattern (apply verbatim)

**Old (TanStack DB):**
```tsx
"use client";
import { useDb, useTasks } from "@/lib/db";
const { homeId, userId } = useDb();
const { data: tasks, collection: tasksCollection } = useTasks();
// …
tasksCollection.insert({ id: crypto.randomUUID(), homeId, title, …, createdAt: new Date(), updatedAt: new Date() });
tasksCollection.update(id, (draft) => { draft.status = "done"; });
tasksCollection.delete(id);
```

**New (React Query):**
```tsx
"use client";
import { useDb } from "@/lib/providers/home-provider"; // or @/lib/hooks
import { useTasks, useCreateTask, useUpdateTask, useDeleteTask } from "@/lib/hooks";
const { homeId, userId } = useDb();
const { data: tasks = [], isLoading } = useTasks(homeId);
const createTask = useCreateTask(homeId);
const updateTask = useUpdateTask(homeId);
const deleteTask = useDeleteTask(homeId);
// …
createTask.mutate({ title, /* no id, no homeId, no timestamps */ });
updateTask.mutate({ id, status: "done" });
deleteTask.mutate(id);
```

Key differences:
- **ID generation happens on the server.** Remove all `crypto.randomUUID()` for new rows.
- **No manual timestamps.** `createdAt`/`updatedAt` are set by the API.
- **`homeId` isn't in the body** — it's in the URL.
- **Use `data ?? []`** when the query is loading, to keep render logic simple.
- **Loading / error states** are now available via `isLoading` / `isError` on queries, and `isPending` / `error` on mutations. Add spinners where the old code showed stale data.

### For hooks that returned `collection` in the old `{data, collection}` shape:

Every `collection.insert(...)` / `.update(...)` / `.delete(...)` call needs to move to the matching mutation hook. For components that both read and mutate the same list, declare the mutation hooks at the top alongside `const { data } = useX(homeId)`.

### Features migrated in Task 7

- **Tasks** — `apps/web/src/app/(app)/tasks/page.tsx`, `_components/task-row.tsx`, `_components/task-detail-sheet.tsx`, `_components/add-task-sheet.tsx`
- **Inventory** — `apps/web/src/app/(app)/inventory/page.tsx`, `[id]/page.tsx`, `_components/add-item-sheet.tsx`, `_components/inventory-row.tsx`, `_components/warranty-section.tsx` (warranties hooks)
- **Contractors** — `apps/web/src/app/(app)/contractors/page.tsx`, `_components/add-contractor-sheet.tsx`, `_components/contractor-row.tsx`, `_components/contractor-detail-sheet.tsx`

- [ ] **Step 1: Migrate all three features**

  For each component file listed above:
  1. Replace `from "@/lib/db"` imports with a mix of `from "@/lib/providers/home-provider"` (for `useDb`) and `from "@/lib/hooks"` (for the React Query hooks).
  2. Replace `const { data, collection } = useX()` with `const { data = [], isLoading } = useX(homeId)` plus separate `const createX = useCreateX(homeId)` etc.
  3. Replace every `collection.insert(...)` / `.update(...)` / `.delete(...)` call with the mutation-hook's `.mutate(...)`.
  4. Remove `crypto.randomUUID()`, `createdAt: new Date()`, `updatedAt: new Date()`, `homeId` from mutation inputs — those are server-side now.
  5. If a component's action was previously fire-and-forget (e.g. `collection.insert(...)` without awaiting), now it's the same — React Query mutations return immediately but run async; callers can await `.mutateAsync(...)` if they need to block.
  6. For dialogs that close on submit, replace the logic around the old call site with:
     ```tsx
     await createTask.mutateAsync({ title });
     onClose();
     ```

- [ ] **Step 2: Typecheck + lint**

  ```bash
  cd apps/web && bun typecheck 2>&1 | grep -E "src/app/\(app\)/(tasks|inventory|contractors)" || echo "migrated pages clean"
  cd apps/web && bun lint 2>&1 | tail -20
  ```

  If a typecheck error points to `@honeydew/core` types not matching the hook input types, the API's Zod schema may have narrower types than the Drizzle row type. Update the hook's `CreateXInput` type to match what the UI sends.

- [ ] **Step 3: Commit**

  ```bash
  git add apps/web/src/app/\(app\)/tasks apps/web/src/app/\(app\)/inventory apps/web/src/app/\(app\)/contractors
  git commit -m "feat(web): migrate tasks, inventory, contractors to react query"
  ```

---

## Task 8: Migrate maintenance, plants, documents pages

Same pattern as Task 7. Features:

- **Maintenance** — `page.tsx`, `history/page.tsx`, `_components/*.tsx` under `apps/web/src/app/(app)/maintenance/`
- **Plants** — `page.tsx`, `_components/*.tsx` under `apps/web/src/app/(app)/plants/`
- **Documents** — `page.tsx`, `_components/*.tsx` under `apps/web/src/app/(app)/documents/`

- [ ] **Step 1: Apply the Task 7 migration pattern to all three features.**

  Special cases:

  - **Maintenance history page + dashboard "recent completions"**: the old code pulled from `maintenanceCompletions` collection (a top-level view). There's no top-level completions endpoint. Two options:
    1. **Per-item parallel queries** — `useQueries({...})` iterating over items, each fetching its own completions list. Works, but expensive for many items.
    2. **Add an endpoint to the API worker** — `GET /v1/homes/:homeId/maintenance/completions` that lists all completions across items, ordered by `completedAt desc`. Preferred.

     **Pick option 2**: stop here, add the endpoint to `apps/api/src/routes/maintenance.ts` (follow the same pattern as the existing completions routes), commit it to the API in a separate commit (`feat(api): list all maintenance completions for a home`), then add a `useAllMaintenanceCompletions(homeId)` hook to `apps/web/src/lib/hooks/maintenance.ts` that queries it, and use that hook in the history page + dashboard.

  - **Document upload**: `useUploadDocument(homeId).mutateAsync({ file, category })` replaces the old FormData POST to `/api/documents`. File inputs pass `e.target.files?.[0]` directly.

  - **Document file preview / download**: URLs now come from `buildDocumentFileUrl(homeId, id)` (exported from `@/lib/hooks/documents`). The browser will include the session cookie because it's same-site.

  - **Plant care schedules and harvests** — each plant's detail sheet uses `usePlantCareSchedules(homeId, plantId)`, `usePlantHarvests(homeId, plantId)`, and the matching create/delete/complete mutations.

- [ ] **Step 2: Typecheck + lint + commit**

  ```bash
  cd apps/web && bun typecheck && bun lint
  git add apps/web/src/app/\(app\)/maintenance apps/web/src/app/\(app\)/plants apps/web/src/app/\(app\)/documents apps/api/src/routes/maintenance.ts apps/web/src/lib/hooks/maintenance.ts
  git commit -m "feat(web): migrate maintenance, plants, documents to react query"
  ```

  If the API change was needed (option 2 above), that earlier commit was `feat(api): list all maintenance completions for a home` — keep it separate so Plan 1's API deploy includes it.

---

## Task 9: Migrate dashboard + settings + app-shell

**Features:**
- `apps/web/src/app/(app)/dashboard/page.tsx`
- `apps/web/src/app/(app)/_components/app-shell.tsx` (drop `use-sync-status` import; remove the sync-status pill if it exists)
- `apps/web/src/app/(app)/settings/page.tsx` + `_components/{rooms-section,members-section,report-links-section,home-settings}.tsx`

- [ ] **Step 1: Migrate each file to React Query**

  Same pattern as prior tasks. Dashboard currently reads from `useTasks`, `useMaintenanceItems`, `useMaintenanceCompletions`, `useWarranties`, `useInventoryItems`, plus `useSyncStatus`. After migration:

  ```tsx
  const { homeId, climateZone } = useDb();
  const { data: tasks = [] } = useTasks(homeId);
  const { data: maintenance = [] } = useMaintenanceItems(homeId);
  const { data: completions = [] } = useAllMaintenanceCompletions(homeId);
  const { data: warranties = [] } = useWarranties(homeId);
  const { data: inventoryItems = [] } = useInventoryItems(homeId);
  // no more useSyncStatus — delete that line and any UI that renders the status
  ```

  Settings sections: `rooms-section.tsx` uses `useRooms` + `useCreateRoom` + `useUpdateRoom` + `useDeleteRoom`. `members-section.tsx` uses `useInvites` + `useCreateInvite` + `useRevokeInvite`. `report-links-section.tsx` uses `useReportLinks` + `useCreateReportLink` + `useRevokeReportLink`. `home-settings.tsx` uses `useUpdateHome(homeId)`.

- [ ] **Step 2: Settings page becomes a Client Component if it wasn't already**

  The settings page was previously partially Server Component. After migration to hooks it needs to be `"use client"` OR split into a server page that renders the client sections. Simpler: mark the whole page `"use client"`.

  Keep the home-level data fetch (homeName etc) in the server layout where it already exists.

- [ ] **Step 3: Typecheck + lint + commit**

  ```bash
  cd apps/web && bun typecheck && bun lint
  git add apps/web/src/app/\(app\)/dashboard apps/web/src/app/\(app\)/settings apps/web/src/app/\(app\)/_components
  git commit -m "feat(web): migrate dashboard and settings to react query"
  ```

---

## Task 10: Migrate report page + accept-invite page + auth pages

**Files:**
- Modify: `apps/web/src/app/report/[token]/page.tsx`, `apps/web/src/app/(auth)/accept-invite/page.tsx`
- Review: `apps/web/src/app/(auth)/{login,register,onboarding}/**/*.tsx`

- [ ] **Step 1: Migrate `apps/web/src/app/report/[token]/page.tsx`**

  This is a Server Component. Replace the direct Drizzle queries + `getCloudflareContext` with a single `serverApi` call:

  ```typescript
  import { notFound } from "next/navigation";
  import { ApiError } from "@/lib/api/errors";
  import { serverApi } from "@/lib/api/server";
  import { ReportView } from "./_components/report-view"; // whatever the existing render comp is named

  export const dynamic = "force-dynamic";

  type ReportResponse = {
    home: Record<string, unknown> | null;
    rooms: Record<string, unknown>[];
    inventory: Record<string, unknown>[];
    warranties: Record<string, unknown>[];
    maintenance: Record<string, unknown>[];
    completions: Record<string, unknown>[];
    contractors: Record<string, unknown>[];
    documents: Record<string, unknown>[];
    plants: Record<string, unknown>[];
    reportLink: { createdAt: string; expiresAt: string };
  };

  export default async function PublicReportPage({
    params,
  }: {
    params: Promise<{ token: string }>;
  }) {
    const { token } = await params;
    let data: ReportResponse;
    try {
      data = await serverApi.get<ReportResponse>(`/v1/report/${token}`);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 410)) notFound();
      throw err;
    }
    return <ReportView data={data} />;
  }
  ```

  The existing `_components/report-view.tsx` should already accept the same shape (it was built for the deleted Next.js API). If its prop types reference Drizzle row types (Date objects), adjust to accept the ISO-string shape the API returns.

- [ ] **Step 2: Migrate `apps/web/src/app/(auth)/accept-invite/page.tsx`**

  Replace any direct POST to `/api/invites/accept` with `useAcceptInvite()` hook. It's a client component that renders a form + calls the mutation:

  ```tsx
  "use client";
  import { useRouter, useSearchParams } from "next/navigation";
  import { useEffect } from "react";
  import { useAcceptInvite } from "@/lib/hooks";

  export default function AcceptInvitePage() {
    const params = useSearchParams();
    const router = useRouter();
    const homeId = params.get("homeId");
    const token = params.get("token");
    const accept = useAcceptInvite();

    useEffect(() => {
      if (homeId && token) {
        accept.mutate(
          { homeId, token },
          { onSuccess: () => router.push("/dashboard") },
        );
      }
    }, [homeId, token, accept, router]);

    // loading / error UI
    return /* existing render, using accept.isPending / accept.error */ null;
  }
  ```

  Keep whatever existing UI the page had — just route the POST through the hook.

- [ ] **Step 3: Verify auth pages need no changes**

  `apps/web/src/app/(auth)/login/page.tsx`, `register/page.tsx`, `onboarding/page.tsx` should already use `authClient.signIn.*` / `signUp.*` / etc. from `@/lib/auth-client`. Now that `auth-client.ts` points at `api.honeydewdone.app`, all these flows go to the API worker with zero UI code changes. Quick scan to confirm — no edits unless something specifically mentions `/api/auth/` or D1.

- [ ] **Step 4: Typecheck + lint + commit**

  ```bash
  cd apps/web && bun typecheck && bun lint
  git add apps/web/src/app/report apps/web/src/app/\(auth\)/accept-invite
  git commit -m "feat(web): migrate report + accept-invite to api worker"
  ```

---

## Task 11: Delete the old sync plumbing

**Files:**
- Delete: `apps/web/src/lib/db/` (entire directory)
- Delete: `apps/web/src/lib/use-sync-status.ts`
- Delete: `apps/web/src/lib/auth.ts`
- Delete: `apps/web/src/app/api/` (entire directory — all routes are gone)
- Delete: `packages/sync-client/` (entire package)

- [ ] **Step 1: Verify no remaining imports**

  ```bash
  cd /Users/mmcnees/Developer/honeydew && grep -rn '@honeydew/sync-client\|@/lib/db\|use-sync-status\|@/lib/auth"' apps/web/src/ packages/ || echo "clean"
  ```

  Expected output: `clean`. If anything still imports these, fix those references first.

- [ ] **Step 2: Delete directories**

  ```bash
  rm -rf apps/web/src/lib/db
  rm -f apps/web/src/lib/use-sync-status.ts
  rm -f apps/web/src/lib/auth.ts
  rm -rf apps/web/src/app/api
  rm -rf packages/sync-client
  ```

- [ ] **Step 3: Remove `@honeydew/sync-client` from the root workspace if declared**

  `packages/sync-client` was a workspace package. Check if anything else references it:
  ```bash
  grep -rn '@honeydew/sync-client' --include=package.json
  ```
  Expected: no matches (Task 1 already removed it from `apps/web/package.json`).

  If the root `package.json` or `turbo.json` has an explicit reference, remove it.

  Run `bun install` to refresh the workspace after the package deletion:
  ```bash
  cd /Users/mmcnees/Developer/honeydew && bun install
  ```

- [ ] **Step 4: Full typecheck + lint**

  ```bash
  cd /Users/mmcnees/Developer/honeydew && bun run typecheck
  cd /Users/mmcnees/Developer/honeydew && bun run lint
  ```

  Both must pass across the whole workspace.

- [ ] **Step 5: Commit**

  ```bash
  git add -A
  git commit -m "chore(web): remove sync client, TanStack DB collections, Next.js api routes, Better Auth server instance"
  ```

  `-A` here is fine because by this point every pre-existing "unrelated" change in the working tree has either been addressed or should be included.

  > **If the working tree still has unrelated changes** from prior sessions (the ~75 files mentioned in Plan 1 task reports): triage them first. Stash or commit them separately before running this `-A` add. Verify with `git status` before committing.

---

## Task 12: Final verification (types, lint, build, local smoke test)

**Files:** none

- [ ] **Step 1: Full workspace typecheck + lint**

  ```bash
  cd /Users/mmcnees/Developer/honeydew && bun run typecheck
  cd /Users/mmcnees/Developer/honeydew && bun run lint
  ```

  Both clean.

- [ ] **Step 2: Build Next.js production bundle**

  ```bash
  cd apps/web && bun run build
  ```

  Expected: `✓ Compiled successfully` with no errors.

- [ ] **Step 3: Boot API worker + web app together**

  Terminal 1:
  ```bash
  cd apps/api && bun dev
  ```
  Expected: Ready on `http://localhost:8787` (or 8788 if other worker is active).

  Terminal 2:
  ```bash
  cd apps/web && bun dev
  ```
  Expected: Ready on `http://localhost:3000`.

  But: the web app's `auth-client.ts` points at `https://api.honeydewdone.app` (the deployed worker). For a truly local end-to-end dev loop, either:
  - Override `NEXT_PUBLIC_API_URL=http://localhost:8787` in `apps/web/.env.local` and restart Next, OR
  - Test against the deployed API worker after Task 14 deploys it.

  Prefer the latter — simpler, and exercises the real cross-subdomain cookie path.

- [ ] **Step 4: Manual smoke checklist**

  Against local Next + deployed API (or fully local if you wired the env override above):
  - `/login` → magic link flow: email gets logged by the API worker; paste the link; lands on dashboard.
  - Dashboard renders tasks + maintenance + warranties without errors.
  - Create a task — appears in the list.
  - Open a maintenance item, log a completion — item's "last completed" updates.
  - Upload a document — appears in documents page, clicking the row opens the stream URL.
  - Settings → invite a user — appears in pending invites.
  - Settings → create a report link, copy the URL, open it in a private window — report renders.
  - Hard refresh on each page — data persists (this was the original bug that started this whole migration).

  Any bug: fix it. Don't mark Task 12 complete with known issues.

- [ ] **Step 5: No commit needed**

  This is verification only. Any fix commits happen under their originating task.

---

## Task 13: Wire up production env + coordinated deploy

> **Gate:** only start this task once Task 12's smoke tests all pass.

**Files:** none (deploy-only)

- [ ] **Step 1: Verify the Service Binding target**

  The web app's `wrangler.jsonc` binds to `service: "honeydew-api"`. For this binding to resolve at deploy time, the API worker must already be deployed under that exact name. Check:

  ```bash
  cd apps/api && bunx wrangler deployments list 2>&1 | head -5
  ```

  If no `honeydew-api` deployment exists yet: **run Plan 1's Task 18 now** — deploy the API worker. At this point the old `honeydew-sync` worker is still running; the new API just adds capacity, doesn't take anything down.

- [ ] **Step 2: Deploy the web app**

  ```bash
  cd apps/web && bun run deploy
  ```

  This runs `opennextjs-cloudflare build && wrangler deploy`. Expected: both succeed. Service binding `API` resolves to `honeydew-api`.

  Verify:
  ```bash
  curl -i https://honeydewdone.app/ | head -5
  ```

- [ ] **Step 3: Verify end-to-end in production**

  - Log in at `https://honeydewdone.app/login` with a test account.
  - Run the Task 12 manual smoke checklist against production.
  - Hard-refresh every page — data persists.

- [ ] **Step 4: Retire the old sync worker**

  Once production is confirmed healthy, the `honeydew-sync` Worker is dead weight.

  ```bash
  bunx wrangler delete --name honeydew-sync --config apps/api/wrangler.jsonc
  ```

  (Wrangler will prompt for confirmation.)

  Optionally remove the `sync.honeydewdone.app` custom domain binding in the Cloudflare dashboard if you want to free the DNS record.

- [ ] **Step 5: No commit needed**

---

## Notes for migration subagents

### Incremental commit discipline

Working tree has accumulated unrelated modifications from prior sessions. At the start of Plan 2, run:

```bash
cd /Users/mmcnees/Developer/honeydew && git status
```

If ~75 files are modified with no clear origin, triage:
1. `git diff --stat` to identify what they are
2. Either stash (`git stash push -m "pre-plan2 residual changes"`) or review + commit as a `chore:` commit before starting Task 1

Plan 2's commits should each contain only the files explicitly listed in their task.

### Skipping steps that are already done

Some task descriptions here reference "the old file X" — in a clean branch cut after Plan 1, those files still exist. If a subagent finds a file already in the new shape (e.g. from a prior partial attempt), skip forward; only do work that's still needed.

### When the UI types don't match the API types

The old `@honeydew/core` type definitions match the Drizzle row shape (Date objects, some fields non-nullable). The API returns dates as ISO strings and treats more fields as nullable. Two options:
1. Widen the `@honeydew/core` types to match the API shape and cast at boundaries inside the API worker.
2. Define API-response types in `apps/web/src/lib/api/types.ts` that mirror the API's Zod schemas exactly.

**Prefer option 2** for this migration — keep `@honeydew/core` as the Drizzle-row source of truth (still used by the API internally) and have the web app use API-response types that match the actual wire shape. The hook files in Task 3–5 already lean this way (they accept input types that are subsets of the core types, and they treat all `date` fields as `Date | string` at boundaries).

If a hook file ends up with frequent casts, add a dedicated `apps/web/src/lib/api/types.ts` with the API-response shapes and import from there instead of `@honeydew/core` in the hooks.
