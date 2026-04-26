# Global Search Design

**Date:** 2026-04-25
**Status:** Approved, ready for implementation plan

## Summary

A client-side search system for the authenticated Honeydew app. A single MiniSearch index, populated from existing TanStack Query caches, powers two surfaces: a global Cmd-K palette in the topbar, and a drop-in scoped search component for individual pages. Existing per-page filters stay as-is.

## Goals

- Open-anywhere, fast typeahead across every entity in the active home.
- Action commands ("Go to dashboard", "Add a chore", "Sign out") in the same palette.
- A reusable component for per-page scoped search (v1 ships on inventory only).
- Ground for the eventual offline build — the same index is what an offline app would query.

## Non-goals (v1)

- Server-side search (FTS, Elasticsearch, etc.).
- Search analytics or query history.
- Recent searches (we keep recently-viewed entities, not query strings).
- Match-term highlighting in result rows.
- Scoped search on more than the inventory page.
- Voice / NLP / AI ranking.
- Web Worker index build (deferred until ~50k records become realistic).

## Architecture

```
auth resolves
   │
   ▼
<SearchProvider>  (mounted in (app)/layout.tsx)
   │  owns:
   │   - MiniSearch instance
   │   - QueryCache subscription
   │   - throttled prefetch
   │
   ├──► prefetchAllSearchSources()  →  TanStack Query caches
   │       (3 in flight at a time, off the main thread)
   │
   └──► subscribe(QueryCache)
           │
           │  on cache update for a tracked query
           ▼
        adapter(entity) → IndexDoc
           │
           ▼
        index.removeAll(type) + index.addAll(docs)

Consumers (read-only):
   - <CommandPalette>     in app-topbar
   - <ScopedSearch type>  on individual pages
```

A single index, two consumers, one freshness model.

## Data layer

### Searchable entities (v1)

tasks, inventory items, contractors, documents, maintenance items, plants, rooms, warranties.

### IndexDoc shape

```ts
type SearchableType =
  | "task"
  | "inventory"
  | "contractor"
  | "document"
  | "maintenance"
  | "plant"
  | "room"
  | "warranty";

type IndexDoc = {
  id: string;              // composite: `${type}:${entityId}`
  type: SearchableType;    // for filtering + grouping
  entityId: string;        // raw id for navigation
  title: string;           // primary display field
  subtitle?: string;       // secondary line (room, contractor name, etc.)
  body?: string;           // notes/descriptions — searched, not shown
  href: string;            // navigation target on Enter / click
  icon: string;            // MSym name for the result row
  keywords?: string[];     // synonyms ("HVAC" for furnace items, etc.)
};
```

### Adapters

One pure function per entity, colocated with the entity hook:

```
apps/web/src/lib/search/adapters/
  tasks.ts          # task → IndexDoc
  inventory.ts
  contractors.ts
  documents.ts
  maintenance.ts
  plants.ts
  rooms.ts
  warranties.ts
```

Adapters are imported by the provider's subscriber. They are pure and unit-testable in isolation.

### Freshness model

`useSearchIndex` subscribes to TanStack Query's `queryClient.getQueryCache()`. When a tracked query updates:

1. Identify the entity type from the query key.
2. Run the matching adapter over the new data.
3. Replace docs of that type in the index (`removeAll(type)` + `addAll(newDocs)`).

No explicit invalidation. Mutations that the rest of the app already invalidates (e.g. add task → invalidate `["tasks", homeId]`) trigger the cache update, which triggers the index update.

### Initial population

On `(app)` mount, `prefetchAllSearchSources(queryClient, homeId)` fires `queryClient.prefetchQuery(...)` calls for every searchable type, with a concurrency limit of 3.

The provider exposes `isReady` (true once every type has populated at least once) and `indexedTypes` (the set already populated). The palette renders partial results before `isReady` and shows an "indexing X…" hint for types still loading.

### MiniSearch config

```ts
new MiniSearch<IndexDoc>({
  fields: ["title", "subtitle", "body", "keywords"],
  storeFields: ["id", "type", "entityId", "title", "subtitle", "href", "icon"],
  searchOptions: {
    boost: { title: 3, subtitle: 1.5, keywords: 2 },
    prefix: true,
    fuzzy: 0.2,
  },
});
```

## Components

### `<SearchProvider>`

Mounted inside `(app)/layout.tsx`. Owns the MiniSearch instance, cache subscription, and prefetch orchestration. Exposes a typed context:

```ts
type SearchContextValue = {
  search: (query: string, opts?: { type?: SearchableType }) => SearchResult[];
  isReady: boolean;
  indexedTypes: Set<SearchableType>;
};
```

Resets and rebuilds when the active home changes (subscribes to home-context).

### `<CommandPalette>`

Cmd-K overlay built on shadcn's `<Command>` primitive (cmdk). Installed in v1 via `bunx shadcn add command` (lands in `packages/ui`). Replaces the disabled placeholder in [app-topbar.tsx](apps/web/src/app/(app)/_components/app-topbar.tsx). Opens globally on `⌘K` / `Ctrl+K`.

**Sections (in render order):**
1. **Pages / actions** — the static action-commands list (always visible when query is non-empty and matches; visible by default when query is empty).
2. **One section per entity type** — grouped, sorted by relevance score within group.

**Empty-query state:**
- Action commands.
- Recently-viewed entities (last 5, stored in localStorage as a small ring buffer keyed by `${type}:${entityId}`).

### `<ScopedSearch type="inventory" placeholder="Search inventory…" />`

Inline (not modal) page-level component. Same engine, restricted to one type. v1 ships only on the inventory page as the proof-of-fit. Other pages keep their existing filter UIs.

### `<SearchResultRow>`

Shared row UI for both palette and scoped variant: type icon, title, subtitle, type pill, keyboard-highlight state. No match-term highlighting (out of scope).

### Action commands

Static list (not in the MiniSearch index — a separate cmdk group):

```ts
[
  { label: "Go to dashboard", href: "/dashboard", icon: "dashboard" },
  { label: "Go to inventory", href: "/inventory", icon: "inventory_2" },
  { label: "Go to maintenance", href: "/maintenance", icon: "build_circle" },
  { label: "Go to tasks", href: "/tasks", icon: "checklist" },
  { label: "Go to documents", href: "/documents", icon: "description" },
  { label: "Go to contractors", href: "/contractors", icon: "handyman" },
  { label: "Add a chore", action: () => openSheet("task"), icon: "checklist" },
  { label: "Add maintenance", action: () => openSheet("maintenance"), icon: "build_circle" },
  { label: "Add an item", action: () => openSheet("inventory"), icon: "inventory_2" },
  { label: "Add a contractor", action: () => openSheet("contractor"), icon: "handyman" },
  { label: "Switch home", action: () => router.push("/select-home"), icon: "home" },
  { label: "Sign out", action: signOut, icon: "logout" },
];
```

The capture-sheet actions reuse the existing AddSheet plumbing in the topbar via a small context bus (`SheetTriggerProvider`) — exposes `openSheet(kind)` so the palette doesn't need to render the sheets itself.

## Keyboard UX

- `⌘K` / `Ctrl+K` anywhere in the `(app)` shell opens the palette (works inside inputs — keydown listener on document, preventDefault when matched).
- `Esc` closes.
- `↑/↓` moves highlight (cmdk default).
- `Enter` navigates to entity `href` or runs the action.
- `⌘↵` (entity result) — browser opens link in new tab (we don't override).
- Closing restores focus to the trigger element (cmdk default).

## File layout

```
apps/web/src/lib/search/
  index.ts                 # re-exports
  provider.tsx             # <SearchProvider>, context, useSearchIndex hook
  minisearch-config.ts     # field weights, fuzzy/prefix settings
  adapters/
    tasks.ts
    inventory.ts
    contractors.ts
    documents.ts
    maintenance.ts
    plants.ts
    rooms.ts
    warranties.ts
  actions.ts               # static action-commands list + sheet-bus type
  prefetch.ts              # throttled prefetchAllSearchSources
  recents.ts               # recently-viewed localStorage helpers

apps/web/src/components/search/
  command-palette.tsx
  scoped-search.tsx
  search-result-row.tsx
```

## Risks and open questions

- **Document body content is not indexed.** We only have document titles and metadata client-side. PDF text is not extracted. Acceptable for v1; real doc-content search is a future server-side concern.
- **Multi-home isolation.** The index is keyed to the active home. The provider must reset and rebuild when the home-context changes (handled by listening to home-context).
- **Memory at scale.** ~5MB index footprint at 10k records. Fine. Cache updates replace docs (no leak). At ~50k records, move index build to a Web Worker.
- **Sheet trigger bus.** A new context (`SheetTriggerProvider`) replaces the current direct prop wiring of `AddTaskSheet`/`AddMaintenanceItemSheet`/etc. in the topbar. The topbar dropdown migrates to use it as well so there's only one trigger path.

## Dependencies

- New: `minisearch` (~10 KB gz).
- New: `cmdk` (added by `bunx shadcn add command` from `apps/web`; lands in `packages/ui`).
- Existing: `@tanstack/react-query`, `next/navigation`.

No backend changes. No new tables. No new endpoints.
