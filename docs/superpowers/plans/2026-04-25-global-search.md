# Global Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A client-side MiniSearch index, populated from existing TanStack Query caches, surfacing as a global Cmd-K palette in the topbar plus a drop-in scoped search component used on the inventory page in v1.

**Architecture:** Single MiniSearch index owned by `<SearchProvider>` mounted in `(app)/layout.tsx`. Per-entity adapters project cache data into `IndexDoc`. The provider subscribes to `queryClient.getQueryCache()`, runs adapters on cache updates, and replaces docs by type. Two consumers read the same index: a Cmd-K palette in the topbar and a `<ScopedSearch type>` component for individual pages.

**Tech Stack:** Next.js App Router, TanStack Query, MiniSearch, cmdk via shadcn/ui, Tailwind v4, TypeScript.

**Spec:** [docs/superpowers/specs/2026-04-25-global-search-design.md](../specs/2026-04-25-global-search-design.md)

**Note on testing:** This repo has no test runner yet (per CLAUDE.md). Verification per task is `bun typecheck` + targeted manual smoke tests via curl or browser. Plan structure preserves the discipline of small, committable units.

---

## Task 1: Install dependencies

**Files:**
- Modify: `apps/web/package.json` (minisearch dependency)
- Modify: `packages/ui/src/components/command.tsx` (created by shadcn)
- Modify: `packages/ui/src/index.ts` (re-export Command primitives)
- Modify: `packages/ui/package.json` (cmdk dependency, auto-added by shadcn)

- [ ] **Step 1: Add minisearch to apps/web**

```bash
cd apps/web && bun add minisearch
```

- [ ] **Step 2: Add the shadcn Command primitive**

```bash
cd apps/web && bunx shadcn add command
```

This installs `cmdk` and creates `packages/ui/src/components/command.tsx` (the path follows `components.json` aliasing).

- [ ] **Step 3: Re-export from packages/ui barrel**

Open `packages/ui/src/index.ts`. Add the Command exports next to existing re-exports:

```ts
export {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "./components/command";
```

- [ ] **Step 4: Verify**

```bash
bun typecheck
```

Expected: PASS across all packages.

- [ ] **Step 5: Commit**

```bash
git add apps/web/package.json apps/web/bun.lock packages/ui/package.json packages/ui/bun.lock packages/ui/src/components/command.tsx packages/ui/src/index.ts
git commit -m "chore(web): add minisearch + shadcn command primitive"
```

---

## Task 2: Search types and MiniSearch config

**Files:**
- Create: `apps/web/src/lib/search/types.ts`
- Create: `apps/web/src/lib/search/minisearch-config.ts`

- [ ] **Step 1: Create the types file**

`apps/web/src/lib/search/types.ts`:

```ts
export type SearchableType =
  | "task"
  | "inventory"
  | "contractor"
  | "document"
  | "maintenance"
  | "plant"
  | "room"
  | "warranty";

export type IndexDoc = {
  id: string;
  type: SearchableType;
  entityId: string;
  title: string;
  subtitle?: string;
  body?: string;
  href: string;
  icon: string;
  keywords?: string[];
};

export type SearchResult = IndexDoc & { score: number };

export const SEARCHABLE_TYPES: readonly SearchableType[] = [
  "task",
  "inventory",
  "contractor",
  "document",
  "maintenance",
  "plant",
  "room",
  "warranty",
] as const;

export const TYPE_LABEL: Record<SearchableType, string> = {
  task: "Tasks",
  inventory: "Inventory",
  contractor: "Contractors",
  document: "Documents",
  maintenance: "Maintenance",
  plant: "Plants",
  room: "Rooms",
  warranty: "Warranties",
};

export const TYPE_ICON: Record<SearchableType, string> = {
  task: "checklist",
  inventory: "inventory_2",
  contractor: "handyman",
  document: "description",
  maintenance: "build_circle",
  plant: "potted_plant",
  room: "meeting_room",
  warranty: "verified",
};
```

- [ ] **Step 2: Create the MiniSearch config**

`apps/web/src/lib/search/minisearch-config.ts`:

```ts
import MiniSearch from "minisearch";
import type { IndexDoc } from "./types";

export function createIndex(): MiniSearch<IndexDoc> {
  return new MiniSearch<IndexDoc>({
    fields: ["title", "subtitle", "body", "keywords"],
    storeFields: ["id", "type", "entityId", "title", "subtitle", "href", "icon"],
    searchOptions: {
      boost: { title: 3, subtitle: 1.5, keywords: 2 },
      prefix: true,
      fuzzy: 0.2,
    },
  });
}
```

- [ ] **Step 3: Verify**

```bash
bun typecheck
```

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/lib/search/types.ts apps/web/src/lib/search/minisearch-config.ts
git commit -m "feat(search): types + minisearch config"
```

---

## Task 3: Recently-viewed helper

**Files:**
- Create: `apps/web/src/lib/search/recents.ts`

- [ ] **Step 1: Implement the helper**

`apps/web/src/lib/search/recents.ts`:

```ts
import type { SearchableType } from "./types";

const STORAGE_KEY = "honeydew:search-recents-v1";
const MAX_RECENTS = 5;

export type Recent = { type: SearchableType; entityId: string };

function read(): Recent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRecent) : [];
  } catch {
    return [];
  }
}

function write(recents: Recent[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(recents.slice(0, MAX_RECENTS)));
  } catch {}
}

function isRecent(value: unknown): value is Recent {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Recent).type === "string" &&
    typeof (value as Recent).entityId === "string"
  );
}

export function getRecents(): Recent[] {
  return read();
}

export function pushRecent(recent: Recent): void {
  const current = read().filter(
    (r) => !(r.type === recent.type && r.entityId === recent.entityId),
  );
  write([recent, ...current]);
}

export function clearRecents(): void {
  write([]);
}
```

- [ ] **Step 2: Verify**

```bash
bun typecheck
```

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/lib/search/recents.ts
git commit -m "feat(search): recently-viewed entity localStorage helper"
```

---

## Task 4: Per-entity adapters

**Files:**
- Create: `apps/web/src/lib/search/adapters/index.ts`
- Create: `apps/web/src/lib/search/adapters/tasks.ts`
- Create: `apps/web/src/lib/search/adapters/inventory.ts`
- Create: `apps/web/src/lib/search/adapters/contractors.ts`
- Create: `apps/web/src/lib/search/adapters/documents.ts`
- Create: `apps/web/src/lib/search/adapters/maintenance.ts`
- Create: `apps/web/src/lib/search/adapters/plants.ts`
- Create: `apps/web/src/lib/search/adapters/rooms.ts`
- Create: `apps/web/src/lib/search/adapters/warranties.ts`

Each adapter exports a pure function `(items, homeId) → IndexDoc[]`. Read entity types from `@honeydew/core` and match field names. Verify field names by opening `packages/core/src/types.ts` if uncertain — adjust the projection if a field doesn't exist.

- [ ] **Step 1: Tasks adapter**

`apps/web/src/lib/search/adapters/tasks.ts`:

```ts
import type { Task } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function tasksToDocs(tasks: Task[]): IndexDoc[] {
  return tasks.map((t) => ({
    id: `task:${t.id}`,
    type: "task" as const,
    entityId: t.id,
    title: t.title,
    subtitle: t.priority ? `${t.priority} priority` : undefined,
    body: t.description ?? undefined,
    href: "/tasks",
    icon: "checklist",
  }));
}
```

- [ ] **Step 2: Inventory adapter**

`apps/web/src/lib/search/adapters/inventory.ts`:

```ts
import type { InventoryItem } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function inventoryToDocs(items: InventoryItem[]): IndexDoc[] {
  return items.map((i) => ({
    id: `inventory:${i.id}`,
    type: "inventory" as const,
    entityId: i.id,
    title: i.name,
    subtitle: [i.brand, i.model].filter(Boolean).join(" · ") || undefined,
    body: i.notes ?? undefined,
    href: `/inventory/${i.id}`,
    icon: "inventory_2",
    keywords: i.serialNumber ? [i.serialNumber] : undefined,
  }));
}
```

- [ ] **Step 3: Contractors adapter**

`apps/web/src/lib/search/adapters/contractors.ts`:

```ts
import type { Contractor } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function contractorsToDocs(items: Contractor[]): IndexDoc[] {
  return items.map((c) => ({
    id: `contractor:${c.id}`,
    type: "contractor" as const,
    entityId: c.id,
    title: c.name,
    subtitle: c.specialty ?? c.companyName ?? undefined,
    body: c.notes ?? undefined,
    href: "/contractors",
    icon: "handyman",
    keywords: [c.email, c.phone].filter((v): v is string => Boolean(v)),
  }));
}
```

- [ ] **Step 4: Documents adapter**

`apps/web/src/lib/search/adapters/documents.ts`:

```ts
import type { Document } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function documentsToDocs(items: Document[]): IndexDoc[] {
  return items.map((d) => ({
    id: `document:${d.id}`,
    type: "document" as const,
    entityId: d.id,
    title: d.title,
    subtitle: d.category ?? undefined,
    body: d.notes ?? undefined,
    href: "/documents",
    icon: "description",
  }));
}
```

- [ ] **Step 5: Maintenance adapter**

`apps/web/src/lib/search/adapters/maintenance.ts`:

```ts
import type { MaintenanceItem } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function maintenanceToDocs(items: MaintenanceItem[]): IndexDoc[] {
  return items.map((m) => ({
    id: `maintenance:${m.id}`,
    type: "maintenance" as const,
    entityId: m.id,
    title: m.title,
    subtitle: m.frequency ?? undefined,
    body: m.description ?? undefined,
    href: "/maintenance",
    icon: "build_circle",
  }));
}
```

- [ ] **Step 6: Plants adapter**

`apps/web/src/lib/search/adapters/plants.ts`:

```ts
import type { Plant } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function plantsToDocs(items: Plant[]): IndexDoc[] {
  return items.map((p) => ({
    id: `plant:${p.id}`,
    type: "plant" as const,
    entityId: p.id,
    title: p.name,
    subtitle: p.species ?? undefined,
    body: p.notes ?? undefined,
    href: "/plants",
    icon: "potted_plant",
  }));
}
```

- [ ] **Step 7: Rooms adapter**

`apps/web/src/lib/search/adapters/rooms.ts`:

```ts
import type { Room } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function roomsToDocs(items: Room[]): IndexDoc[] {
  return items.map((r) => ({
    id: `room:${r.id}`,
    type: "room" as const,
    entityId: r.id,
    title: r.name,
    subtitle: r.zone ?? undefined,
    href: "/dashboard",
    icon: "meeting_room",
  }));
}
```

- [ ] **Step 8: Warranties adapter**

`apps/web/src/lib/search/adapters/warranties.ts`:

```ts
import type { Warranty } from "@honeydew/core";
import type { IndexDoc } from "../types";

export function warrantiesToDocs(items: Warranty[]): IndexDoc[] {
  return items.map((w) => ({
    id: `warranty:${w.id}`,
    type: "warranty" as const,
    entityId: w.id,
    title: w.name,
    subtitle: w.itemName ?? undefined,
    body: w.notes ?? undefined,
    href: "/inventory",
    icon: "verified",
  }));
}
```

- [ ] **Step 9: Adapter barrel**

`apps/web/src/lib/search/adapters/index.ts`:

```ts
export { tasksToDocs } from "./tasks";
export { inventoryToDocs } from "./inventory";
export { contractorsToDocs } from "./contractors";
export { documentsToDocs } from "./documents";
export { maintenanceToDocs } from "./maintenance";
export { plantsToDocs } from "./plants";
export { roomsToDocs } from "./rooms";
export { warrantiesToDocs } from "./warranties";
```

- [ ] **Step 10: Verify**

```bash
bun typecheck
```

Expected: PASS. If a field name like `t.description` or `w.itemName` does not exist on the core type, fix the projection — keep the type assertion strict.

- [ ] **Step 11: Commit**

```bash
git add apps/web/src/lib/search/adapters/
git commit -m "feat(search): per-entity index adapters"
```

---

## Task 5: Prefetch helper

**Files:**
- Create: `apps/web/src/lib/search/prefetch.ts`

- [ ] **Step 1: Implement throttled prefetcher**

`apps/web/src/lib/search/prefetch.ts`:

```ts
import type { QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import {
  contractorsKey,
  documentsKey,
  inventoryKey,
  maintenanceKey,
  plantsKey,
  roomsKey,
  tasksKey,
  warrantiesKey,
} from "@/lib/hooks";

const CONCURRENCY = 3;

type PrefetchSpec = {
  type: import("./types").SearchableType;
  queryKey: readonly unknown[];
  queryFn: () => Promise<unknown>;
};

export function buildPrefetchSpecs(homeId: string): PrefetchSpec[] {
  return [
    { type: "task", queryKey: tasksKey(homeId), queryFn: () => apiClient.get(`/v1/homes/${homeId}/tasks`) },
    { type: "inventory", queryKey: inventoryKey(homeId), queryFn: () => apiClient.get(`/v1/homes/${homeId}/inventory`) },
    { type: "contractor", queryKey: contractorsKey(homeId), queryFn: () => apiClient.get(`/v1/homes/${homeId}/contractors`) },
    { type: "document", queryKey: documentsKey(homeId), queryFn: () => apiClient.get(`/v1/homes/${homeId}/documents`) },
    { type: "maintenance", queryKey: maintenanceKey(homeId), queryFn: () => apiClient.get(`/v1/homes/${homeId}/maintenance`) },
    { type: "plant", queryKey: plantsKey(homeId), queryFn: () => apiClient.get(`/v1/homes/${homeId}/plants`) },
    { type: "room", queryKey: roomsKey(homeId), queryFn: () => apiClient.get(`/v1/homes/${homeId}/rooms`) },
    { type: "warranty", queryKey: warrantiesKey(homeId), queryFn: () => apiClient.get(`/v1/homes/${homeId}/warranties`) },
  ];
}

export async function prefetchAllSearchSources(
  queryClient: QueryClient,
  homeId: string,
): Promise<void> {
  const specs = buildPrefetchSpecs(homeId);
  const queue = [...specs];
  const workers = Array.from({ length: CONCURRENCY }, () => worker(queue, queryClient));
  await Promise.all(workers);
}

async function worker(queue: PrefetchSpec[], queryClient: QueryClient): Promise<void> {
  while (true) {
    const spec = queue.shift();
    if (!spec) return;
    try {
      await queryClient.prefetchQuery({ queryKey: spec.queryKey, queryFn: spec.queryFn });
    } catch {
      /* swallow — partial index is acceptable */
    }
  }
}
```

> **Note:** open `apps/web/src/lib/api/client.ts` and existing `useTasks`/etc. hooks to confirm the exact `apiClient` import path and `queryFn` shape. If the hooks use `apiClient.get<Task[]>(...)` style or a different helper, mirror that. The prefetch must produce data with the same shape the cache subscriber expects.

- [ ] **Step 2: Verify**

```bash
bun typecheck
```

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/lib/search/prefetch.ts
git commit -m "feat(search): throttled prefetch of all searchable sources"
```

---

## Task 6: SearchProvider

**Files:**
- Create: `apps/web/src/lib/search/provider.tsx`
- Create: `apps/web/src/lib/search/index.ts`

- [ ] **Step 1: Implement the provider**

`apps/web/src/lib/search/provider.tsx`:

```tsx
"use client";

import type { QueryCacheNotifyEvent } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import type MiniSearch from "minisearch";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  contractorsToDocs,
  documentsToDocs,
  inventoryToDocs,
  maintenanceToDocs,
  plantsToDocs,
  roomsToDocs,
  tasksToDocs,
  warrantiesToDocs,
} from "./adapters";
import { createIndex } from "./minisearch-config";
import { prefetchAllSearchSources } from "./prefetch";
import type { IndexDoc, SearchResult, SearchableType } from "./types";
import { SEARCHABLE_TYPES } from "./types";

type Ctx = {
  search: (query: string, opts?: { type?: SearchableType; limit?: number }) => SearchResult[];
  isReady: boolean;
  indexedTypes: Set<SearchableType>;
};

const SearchContext = createContext<Ctx | null>(null);

const ADAPTERS: Record<SearchableType, (data: unknown) => IndexDoc[]> = {
  task: (d) => tasksToDocs((d ?? []) as Parameters<typeof tasksToDocs>[0]),
  inventory: (d) => inventoryToDocs((d ?? []) as Parameters<typeof inventoryToDocs>[0]),
  contractor: (d) => contractorsToDocs((d ?? []) as Parameters<typeof contractorsToDocs>[0]),
  document: (d) => documentsToDocs((d ?? []) as Parameters<typeof documentsToDocs>[0]),
  maintenance: (d) => maintenanceToDocs((d ?? []) as Parameters<typeof maintenanceToDocs>[0]),
  plant: (d) => plantsToDocs((d ?? []) as Parameters<typeof plantsToDocs>[0]),
  room: (d) => roomsToDocs((d ?? []) as Parameters<typeof roomsToDocs>[0]),
  warranty: (d) => warrantiesToDocs((d ?? []) as Parameters<typeof warrantiesToDocs>[0]),
};

const KEY_TO_TYPE: Record<string, SearchableType> = {
  tasks: "task",
  inventory: "inventory",
  contractors: "contractor",
  documents: "document",
  maintenance: "maintenance",
  plants: "plant",
  rooms: "room",
  warranties: "warranty",
};

function typeFromQueryKey(queryKey: readonly unknown[]): SearchableType | null {
  const head = queryKey[0];
  if (typeof head !== "string") return null;
  return KEY_TO_TYPE[head] ?? null;
}

export function SearchProvider({ homeId, children }: { homeId: string; children: ReactNode }) {
  const queryClient = useQueryClient();
  const indexRef = useRef<MiniSearch<IndexDoc> | null>(null);
  const idsByTypeRef = useRef<Map<SearchableType, Set<string>>>(new Map());
  if (!indexRef.current) indexRef.current = createIndex();

  const [indexedTypes, setIndexedTypes] = useState<Set<SearchableType>>(new Set());

  const replaceType = useCallback((type: SearchableType, data: unknown) => {
    const index = indexRef.current;
    if (!index) return;
    const docs = ADAPTERS[type](data);
    const existing = idsByTypeRef.current.get(type);
    if (existing && existing.size > 0) {
      for (const id of existing) index.discard(id);
    }
    if (docs.length) index.addAll(docs);
    idsByTypeRef.current.set(type, new Set(docs.map((d) => d.id)));
    setIndexedTypes((prev) => {
      if (prev.has(type)) return prev;
      const next = new Set(prev);
      next.add(type);
      return next;
    });
  }, []);

  // Reset on home change
  useEffect(() => {
    indexRef.current = createIndex();
    idsByTypeRef.current = new Map();
    setIndexedTypes(new Set());

    const TYPE_TO_KEY: Record<SearchableType, string> = Object.fromEntries(
      Object.entries(KEY_TO_TYPE).map(([k, t]) => [t, k]),
    ) as Record<SearchableType, string>;

    // Hydrate from existing cache before subscribing
    for (const type of SEARCHABLE_TYPES) {
      const queries = queryClient.getQueriesData({ queryKey: [TYPE_TO_KEY[type], homeId] });
      for (const [, data] of queries) {
        if (data !== undefined) replaceType(type, data);
      }
    }

    // Subscribe to future cache updates
    const unsubscribe = queryClient
      .getQueryCache()
      .subscribe((event: QueryCacheNotifyEvent) => {
        if (event.type !== "updated" && event.type !== "added") return;
        const key = event.query.queryKey;
        if (key.length < 2 || key[1] !== homeId) return;
        const type = typeFromQueryKey(key);
        if (!type) return;
        replaceType(type, event.query.state.data);
      });

    // Kick off background prefetch
    void prefetchAllSearchSources(queryClient, homeId);

    return unsubscribe;
  }, [homeId, queryClient, replaceType]);

  const value = useMemo<Ctx>(() => {
    return {
      search: (query, opts) => {
        const index = indexRef.current;
        if (!index || !query.trim()) return [];
        const results = index.search(query, {
          filter: opts?.type ? (r) => r.type === opts.type : undefined,
        });
        const limit = opts?.limit ?? 50;
        return results.slice(0, limit) as SearchResult[];
      },
      isReady: indexedTypes.size === SEARCHABLE_TYPES.length,
      indexedTypes,
    };
  }, [indexedTypes]);

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export function useSearch(): Ctx {
  const ctx = useContext(SearchContext);
  if (!ctx) throw new Error("useSearch must be used within a SearchProvider");
  return ctx;
}
```

- [ ] **Step 2: Barrel export**

`apps/web/src/lib/search/index.ts`:

```ts
export { SearchProvider, useSearch } from "./provider";
export type { IndexDoc, SearchResult, SearchableType } from "./types";
export { SEARCHABLE_TYPES, TYPE_ICON, TYPE_LABEL } from "./types";
export { getRecents, pushRecent } from "./recents";
```

- [ ] **Step 3: Verify**

```bash
bun typecheck
```

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/lib/search/provider.tsx apps/web/src/lib/search/index.ts
git commit -m "feat(search): provider with cache subscription + home reset"
```

---

## Task 7: Mount SearchProvider in (app) layout

**Files:**
- Modify: `apps/web/src/app/(app)/_components/app-shell.tsx` (or wherever the home-id-aware client tree begins; verify by reading the file)

- [ ] **Step 1: Wrap children with SearchProvider**

Open `apps/web/src/app/(app)/_components/app-shell.tsx`. The `HomeProvider` already supplies `homeId` via `useHomeContext`. Pull `homeId` from there and wrap the rendered children:

```tsx
"use client";

import { useHomeContext } from "@/lib/providers/home-provider";
import { SearchProvider } from "@/lib/search";
// ...existing imports...

export function AppShell({ children }: { children: React.ReactNode }) {
  const { homeId } = useHomeContext();
  return (
    <SearchProvider homeId={homeId}>
      {/* existing AppShell layout, topbar, etc. */}
      {children}
    </SearchProvider>
  );
}
```

> Open the actual file first. The existing AppShell may have a different structure (e.g. it renders the topbar inside). Place `<SearchProvider>` so it wraps everything that needs to call `useSearch()` (topbar + page content).

- [ ] **Step 2: Verify**

```bash
bun typecheck
```

Expected: PASS.

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/dashboard
```

Expected: `307` (auth redirect for unauthenticated curl) or `200`. NOT `500`.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/(app)/_components/app-shell.tsx
git commit -m "feat(search): mount SearchProvider in (app) shell"
```

---

## Task 8: Sheet trigger context

**Files:**
- Create: `apps/web/src/app/(app)/_components/sheet-trigger-provider.tsx`
- Modify: `apps/web/src/app/(app)/_components/app-topbar.tsx`
- Modify: `apps/web/src/app/(app)/_components/app-shell.tsx` (mount the provider)

- [ ] **Step 1: Create the provider**

`apps/web/src/app/(app)/_components/sheet-trigger-provider.tsx`:

```tsx
"use client";

import { type ReactNode, createContext, useCallback, useContext, useState } from "react";
import { AddContractorSheet } from "../contractors/_components/add-contractor-sheet";
import { AddItemSheet as AddInventoryItemSheet } from "../inventory/_components/add-item-sheet";
import { AddItemSheet as AddMaintenanceItemSheet } from "../maintenance/_components/add-item-sheet";
import { AddTaskSheet } from "../tasks/_components/add-task-sheet";

export type CaptureKind = "task" | "maintenance" | "inventory" | "contractor";

type Ctx = { openSheet: (kind: CaptureKind) => void };

const SheetTriggerContext = createContext<Ctx | null>(null);

export function SheetTriggerProvider({ children }: { children: ReactNode }) {
  const [capture, setCapture] = useState<CaptureKind | null>(null);

  const openSheet = useCallback((kind: CaptureKind) => setCapture(kind), []);

  return (
    <SheetTriggerContext.Provider value={{ openSheet }}>
      {children}
      <AddTaskSheet
        open={capture === "task"}
        onOpenChange={(o) => !o && setCapture(null)}
        hideTrigger
      />
      <AddMaintenanceItemSheet
        open={capture === "maintenance"}
        onOpenChange={(o) => !o && setCapture(null)}
        hideTrigger
      />
      <AddInventoryItemSheet
        open={capture === "inventory"}
        onOpenChange={(o) => !o && setCapture(null)}
        hideTrigger
      />
      <AddContractorSheet
        open={capture === "contractor"}
        onOpenChange={(o) => !o && setCapture(null)}
        hideTrigger
      />
    </SheetTriggerContext.Provider>
  );
}

export function useSheetTrigger(): Ctx {
  const ctx = useContext(SheetTriggerContext);
  if (!ctx) throw new Error("useSheetTrigger must be used within SheetTriggerProvider");
  return ctx;
}
```

- [ ] **Step 2: Mount in app-shell**

In `apps/web/src/app/(app)/_components/app-shell.tsx`, wrap children:

```tsx
<SearchProvider homeId={homeId}>
  <SheetTriggerProvider>
    {/* existing tree */}
  </SheetTriggerProvider>
</SearchProvider>
```

- [ ] **Step 3: Refactor app-topbar to use the context**

Open `apps/web/src/app/(app)/_components/app-topbar.tsx`. Remove the local `useState<CaptureKind | null>`, the four `<Add*Sheet>` mounts at the bottom, and the `setCapture` calls in the dropdown. Replace dropdown handlers with `openSheet(opt.kind)`:

```tsx
import { useSheetTrigger } from "./sheet-trigger-provider";

// inside AppTopbar:
const { openSheet } = useSheetTrigger();

// dropdown item:
<DropdownMenuItem
  key={opt.kind}
  onSelect={(e) => {
    e.preventDefault();
    openSheet(opt.kind);
  }}
  className="flex min-h-[44px] items-center gap-3"
>
  …
</DropdownMenuItem>
```

Delete the topbar's `<AddTaskSheet>`, `<AddMaintenanceItemSheet>`, `<AddInventoryItemSheet>`, `<AddContractorSheet>` mounts — they live in `SheetTriggerProvider` now.

- [ ] **Step 4: Verify**

```bash
bun typecheck
```

Expected: PASS.

Open the running dev app, click "New" in the topbar, confirm each Add sheet still opens.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/(app)/_components/sheet-trigger-provider.tsx apps/web/src/app/(app)/_components/app-shell.tsx apps/web/src/app/(app)/_components/app-topbar.tsx
git commit -m "refactor(app): hoist add-sheet triggers into a context"
```

---

## Task 9: Action commands list

**Files:**
- Create: `apps/web/src/lib/search/actions.ts`

- [ ] **Step 1: Define the static list**

`apps/web/src/lib/search/actions.ts`:

```ts
import type { CaptureKind } from "@/app/(app)/_components/sheet-trigger-provider";

export type ActionCommand = {
  id: string;
  label: string;
  icon: string;
  href?: string;
  sheet?: CaptureKind;
  meta?: "navigate" | "create" | "system";
};

export const ACTION_COMMANDS: readonly ActionCommand[] = [
  { id: "go-dashboard", label: "Go to dashboard", icon: "dashboard", href: "/dashboard", meta: "navigate" },
  { id: "go-tasks", label: "Go to tasks", icon: "checklist", href: "/tasks", meta: "navigate" },
  { id: "go-maintenance", label: "Go to maintenance", icon: "build_circle", href: "/maintenance", meta: "navigate" },
  { id: "go-inventory", label: "Go to inventory", icon: "inventory_2", href: "/inventory", meta: "navigate" },
  { id: "go-documents", label: "Go to documents", icon: "description", href: "/documents", meta: "navigate" },
  { id: "go-contractors", label: "Go to contractors", icon: "handyman", href: "/contractors", meta: "navigate" },
  { id: "go-plants", label: "Go to plants", icon: "potted_plant", href: "/plants", meta: "navigate" },
  { id: "go-electrical", label: "Go to electrical", icon: "electrical_services", href: "/electrical", meta: "navigate" },
  { id: "go-settings", label: "Settings", icon: "settings", href: "/settings", meta: "navigate" },

  { id: "add-task", label: "Add a chore", icon: "checklist", sheet: "task", meta: "create" },
  { id: "add-maintenance", label: "Add maintenance", icon: "build_circle", sheet: "maintenance", meta: "create" },
  { id: "add-inventory", label: "Add an item", icon: "inventory_2", sheet: "inventory", meta: "create" },
  { id: "add-contractor", label: "Add a contractor", icon: "handyman", sheet: "contractor", meta: "create" },

  { id: "switch-home", label: "Switch home", icon: "home", href: "/select-home", meta: "system" },
] as const;
```

- [ ] **Step 2: Verify**

```bash
bun typecheck
```

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/lib/search/actions.ts
git commit -m "feat(search): static action-commands list"
```

---

## Task 10: SearchResultRow

**Files:**
- Create: `apps/web/src/components/search/search-result-row.tsx`

- [ ] **Step 1: Implement the row**

`apps/web/src/components/search/search-result-row.tsx`:

```tsx
import { MSym } from "@/components/msym";
import { TYPE_LABEL, type SearchableType } from "@/lib/search";

type Props = {
  icon: string;
  title: string;
  subtitle?: string;
  type?: SearchableType;
};

export function SearchResultRow({ icon, title, subtitle, type }: Props) {
  return (
    <div className="flex w-full items-center gap-3 px-1 py-1">
      <MSym name={icon} size={18} className="shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm text-foreground">{title}</div>
        {subtitle && <div className="truncate text-xs text-muted-foreground">{subtitle}</div>}
      </div>
      {type && (
        <span className="shrink-0 rounded-full border border-border/40 bg-card px-2 py-0.5 text-[10px] font-mono uppercase tracking-wide text-muted-foreground">
          {TYPE_LABEL[type]}
        </span>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify**

```bash
bun typecheck
```

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/search/search-result-row.tsx
git commit -m "feat(search): shared SearchResultRow component"
```

---

## Task 11: CommandPalette

**Files:**
- Create: `apps/web/src/components/search/command-palette.tsx`

- [ ] **Step 1: Implement the palette**

`apps/web/src/components/search/command-palette.tsx`:

```tsx
"use client";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@honeydew/ui";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useSheetTrigger } from "@/app/(app)/_components/sheet-trigger-provider";
import {
  SEARCHABLE_TYPES,
  TYPE_LABEL,
  getRecents,
  pushRecent,
  useSearch,
  type SearchResult,
  type SearchableType,
} from "@/lib/search";
import { ACTION_COMMANDS } from "@/lib/search/actions";
import { SearchResultRow } from "./search-result-row";

export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const { openSheet } = useSheetTrigger();
  const { search, isReady, indexedTypes } = useSearch();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const results = useMemo(() => search(query, { limit: 50 }), [search, query, /* re-run when index updates */ indexedTypes]);

  const grouped = useMemo(() => groupByType(results), [results]);

  const recents = !query ? getRecents() : [];

  const close = () => onOpenChange(false);

  const navigate = (href: string, type?: SearchableType, entityId?: string) => {
    if (type && entityId) pushRecent({ type, entityId });
    router.push(href);
    close();
  };

  const filteredActions = ACTION_COMMANDS.filter((a) =>
    !query ? true : a.label.toLowerCase().includes(query.toLowerCase()),
  );

  const indexingHint =
    !isReady &&
    `Indexing ${SEARCHABLE_TYPES.filter((t) => !indexedTypes.has(t)).map((t) => TYPE_LABEL[t].toLowerCase()).join(", ")}…`;

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Search tasks, inventory, docs…"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        {filteredActions.length > 0 && (
          <CommandGroup heading={query ? "Actions" : "Quick actions"}>
            {filteredActions.map((a) => (
              <CommandItem
                key={a.id}
                value={a.id + " " + a.label}
                onSelect={() => {
                  if (a.href) {
                    router.push(a.href);
                    close();
                    return;
                  }
                  if (a.sheet) {
                    openSheet(a.sheet);
                    close();
                  }
                }}
              >
                <SearchResultRow icon={a.icon} title={a.label} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {!query && recents.length > 0 && (
          <CommandGroup heading="Recently viewed">
            {recents.map((r) => {
              const hit = findInResults(results, r.type, r.entityId);
              if (!hit) return null;
              return (
                <CommandItem
                  key={`${r.type}:${r.entityId}`}
                  value={hit.id + " " + hit.title}
                  onSelect={() => navigate(hit.href, hit.type, hit.entityId)}
                >
                  <SearchResultRow
                    icon={hit.icon}
                    title={hit.title}
                    subtitle={hit.subtitle}
                    type={hit.type}
                  />
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}

        {SEARCHABLE_TYPES.map((type) => {
          const hits = grouped[type];
          if (!hits || hits.length === 0) return null;
          return (
            <CommandGroup key={type} heading={TYPE_LABEL[type]}>
              {hits.map((hit) => (
                <CommandItem
                  key={hit.id}
                  value={hit.id + " " + hit.title}
                  onSelect={() => navigate(hit.href, hit.type, hit.entityId)}
                >
                  <SearchResultRow
                    icon={hit.icon}
                    title={hit.title}
                    subtitle={hit.subtitle}
                    type={hit.type}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          );
        })}

        {indexingHint && (
          <div className="px-3 py-2 text-[11px] font-light text-muted-foreground">
            {indexingHint}
          </div>
        )}
      </CommandList>
    </CommandDialog>
  );
}

function groupByType(results: SearchResult[]): Partial<Record<SearchableType, SearchResult[]>> {
  const out: Partial<Record<SearchableType, SearchResult[]>> = {};
  for (const r of results) {
    (out[r.type] ??= []).push(r);
  }
  return out;
}

function findInResults(
  results: SearchResult[],
  type: SearchableType,
  entityId: string,
): SearchResult | undefined {
  return results.find((r) => r.type === type && r.entityId === entityId);
}
```

- [ ] **Step 2: Verify**

```bash
bun typecheck
```

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/search/command-palette.tsx
git commit -m "feat(search): CommandPalette overlay with grouped results + actions"
```

---

## Task 12: Replace topbar placeholder + global ⌘K hotkey

**Files:**
- Modify: `apps/web/src/app/(app)/_components/app-topbar.tsx`

- [ ] **Step 1: Add the palette and hotkey**

In `apps/web/src/app/(app)/_components/app-topbar.tsx`, add state + hotkey listener and replace the disabled `<input>`:

```tsx
"use client";

import { useEffect, useState } from "react";
import { CommandPalette } from "@/components/search/command-palette";
// ...existing imports...

// inside AppTopbar:
const [paletteOpen, setPaletteOpen] = useState(false);

useEffect(() => {
  function onKey(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      setPaletteOpen((o) => !o);
    }
  }
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}, []);
```

Replace the search-input block (the existing `<div className="relative hidden md:block">…</div>`) with a clickable trigger:

```tsx
<button
  type="button"
  onClick={() => setPaletteOpen(true)}
  className="hidden md:flex h-9 w-72 items-center gap-2 rounded-md border border-border/40 bg-card px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
>
  <MSym name="search" size={16} />
  <span className="flex-1 text-left">Search tasks, inventory, docs…</span>
  <kbd className="font-mono text-[10px]">⌘ K</kbd>
</button>
```

At the end of the component's returned JSX, render the palette:

```tsx
<CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
```

- [ ] **Step 2: Verify**

```bash
bun typecheck
```

Expected: PASS.

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/dashboard
```

Expected: NOT 500.

In the browser: open the app, press ⌘K, palette should open. Type a few characters from a known inventory item or task — confirm hits. Click a result → navigates to the right page. Click an "Add" action → sheet opens.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/(app)/_components/app-topbar.tsx
git commit -m "feat(search): wire CommandPalette into the topbar with ⌘K hotkey"
```

---

## Task 13: ScopedSearch component

**Files:**
- Create: `apps/web/src/components/search/scoped-search.tsx`

- [ ] **Step 1: Implement the inline scoped search**

`apps/web/src/components/search/scoped-search.tsx`:

```tsx
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MSym } from "@/components/msym";
import { pushRecent, useSearch, type SearchableType } from "@/lib/search";
import { SearchResultRow } from "./search-result-row";

export function ScopedSearch({
  type,
  placeholder,
  className,
}: {
  type: SearchableType;
  placeholder?: string;
  className?: string;
}) {
  const router = useRouter();
  const { search } = useSearch();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const results = query ? search(query, { type, limit: 8 }) : [];

  return (
    <div className={`relative ${className ?? ""}`}>
      <div className="flex items-center gap-2 rounded-md border border-border/40 bg-card px-3 py-1.5">
        <MSym name="search" size={16} className="text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder ?? "Search…"}
          className="w-full bg-transparent text-base sm:text-sm text-foreground outline-none placeholder:text-muted-foreground/70"
        />
      </div>
      {open && results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-md border border-border/40 bg-card shadow-md">
          {results.map((hit) => (
            <button
              key={hit.id}
              type="button"
              className="block w-full text-left px-3 py-2 hover:bg-accent"
              onMouseDown={(e) => {
                e.preventDefault();
                pushRecent({ type: hit.type, entityId: hit.entityId });
                router.push(hit.href);
                setOpen(false);
                setQuery("");
              }}
            >
              <SearchResultRow icon={hit.icon} title={hit.title} subtitle={hit.subtitle} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify**

```bash
bun typecheck
```

Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/search/scoped-search.tsx
git commit -m "feat(search): ScopedSearch component for per-page typeahead"
```

---

## Task 14: Use ScopedSearch on the inventory page

**Files:**
- Modify: `apps/web/src/app/(app)/inventory/page.tsx`

- [ ] **Step 1: Wire it in**

Open `apps/web/src/app/(app)/inventory/page.tsx`. Add the import and place `<ScopedSearch>` in the actions slot of the page header (next to Add):

```tsx
import { ScopedSearch } from "@/components/search/scoped-search";
// ...

<PageHeader
  title="Inventory"
  description={…}
  actions={
    <>
      <ScopedSearch type="inventory" placeholder="Search inventory…" className="w-64" />
      <AddItemSheet />
    </>
  }
/>
```

> If the inventory page already has a filter input, leave it alone. ScopedSearch is additive in v1.

- [ ] **Step 2: Verify**

```bash
bun typecheck
```

Expected: PASS.

In the browser: visit `/inventory`, type a known item name in the new search box, confirm a dropdown of hits, clicking a hit navigates to `/inventory/[id]`.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/(app)/inventory/page.tsx
git commit -m "feat(search): scoped search on the inventory page"
```

---

## Task 15: End-to-end smoke check

- [ ] **Step 1: Full typecheck across the repo**

```bash
bun typecheck
```

Expected: PASS across all 7 packages.

- [ ] **Step 2: Smoke checklist (browser, dev server)**

Verify in order:

1. Login. Wait ~1 second. Open ⌘K. Type 2 letters of a known item — see hits across multiple groups (Inventory, Maintenance, Tasks).
2. Click an inventory hit. URL is `/inventory/<id>`. Reopen ⌘K with empty query — that item appears under "Recently viewed".
3. With empty query, the actions group is visible. Click "Add a chore" — task sheet opens.
4. Add a new task via the sheet, save. Reopen ⌘K, search for its title — appears immediately (no manual refresh).
5. Switch home (if multiple homes available). Reopen ⌘K — only items from the new home appear; previous home's items are gone.
6. On `/inventory`, the in-page ScopedSearch box returns the same hits as the palette filtered to inventory.
7. Mobile (responsive): ⌘K trigger button is hidden on `<md` viewports. Opening the palette via no other path than keyboard is acceptable for v1 — out of scope to fix here.

- [ ] **Step 3: Update TODO.md**

In `TODO.md` under `Active`, mark `Build search functionality` complete by removing it. Commit:

```bash
git add TODO.md
git commit -m "docs: drop search from TODO (shipped)"
```

---

## Open follow-ups (out of scope for this plan)

- Mobile palette trigger (touch-friendly entry point — currently desktop-only).
- Match-term highlighting in result rows.
- ScopedSearch rollout to other pages (tasks, contractors, documents, maintenance).
- Web Worker index build (for >50k records).
- Server-side document body indexing (PDF text extraction).
