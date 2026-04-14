# Plants Feature Design

## Goal

Add full plant management to Honeydew: add/edit/delete plants, link care tasks, log harvests, and autocomplete species from a curated static dataset. Plants are scoped to a home and integrated with the existing task system for care work.

---

## Architecture

Plants follow the same offline-first sync pattern as tasks, maintenance, and contractors. Three sync collections handle the data layer (`plants`, `harvests`, `plantTasks`). The UI follows the established sheet-based pattern: list page → detail sheet + add sheet.

Care work uses the existing task system — no new scheduling tables are introduced. A `plantTasks` join table links tasks to plants. Plant detail shows upcoming and overdue linked tasks inline.

Species autocomplete uses a curated static dataset bundled in `packages/core`. This data is owned by Honeydew and will serve as the foundation for future care recommendations and knowledge features.

---

## Data Layer

### Schema changes

**`plants` table** — add `species` column (nullable text). Stores the scientific or common species name selected via autocomplete or entered free-form. Change `type` column from a DB-level enum to a plain `text` column — the eight default type values (houseplant, outdoor_ornamental, vegetable, herb, fruit, tree_shrub, lawn, other) become UI suggestions rather than DB constraints, allowing users to add new types.

**New `plantTasks` table** — join table linking plants to tasks:

```
id          text PK (UUID)
plantId     text NOT NULL → plants.id (cascade delete)
taskId      text NOT NULL → tasks.id (cascade delete)
homeId      text NOT NULL → homes.id (cascade delete)
createdAt   integer (timestamp)
UNIQUE INDEX on (plantId, taskId)
```

**`documentLinks.entityType` enum** — add `'plant'` so documents can be attached to plants via the existing document linking infrastructure.

**`plantCareSchedules` and `plantCareCompletions`** — already in schema, not wired to sync layer in this iteration. Tasks replace them for care work.

### Drizzle migration

Run `bun db:generate` then `bun db:migrate` from `packages/db` after schema changes.

### Core types (`packages/core/src/types.ts`)

Add `species` to the existing `Plant` interface:

```typescript
export interface Plant {
  id: string;
  homeId: string;
  name: string;
  species: string | null;   // ← new
  type: string;             // freeform text, not PlantType enum
  location: string | null;
  zone: string | null;
  isEdible: boolean;
  notes: string | null;
  plantedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
```

Add `PlantTask` interface:

```typescript
export interface PlantTask {
  id: string;
  plantId: string;
  taskId: string;
  homeId: string;
  createdAt: Date;
}
```

Update `DocumentLink.entityType` union to include `'plant'`:

```typescript
export interface DocumentLink {
  id: string;
  documentId: string;
  entityType: "task" | "maintenance_item" | "contractor" | "plant";
  entityId: string;
  homeId: string;
  createdAt: Date;
}
```

### Species dataset (`packages/core/src/data/plant-species.ts`)

A curated static list used for autocomplete. Each entry:

```typescript
export interface PlantSpecies {
  commonName: string;       // e.g. "Monstera"
  scientificName: string;   // e.g. "Monstera deliciosa"
  type: PlantType;          // maps to existing PlantType enum
}

export const PLANT_SPECIES: PlantSpecies[] = [ ... ];
```

Coverage: ~300–500 entries across houseplants, vegetables, herbs, fruits, trees/shrubs, and lawn species. Fuzzy search matches on both `commonName` and `scientificName`. The autocomplete resolves to the `scientificName` string which is stored in `plants.species`.

### Sync collections

Three new collections following the exact `tasks.ts` pattern:

| Collection | Table | File |
|---|---|---|
| `createPlantsCollection` | `plants` | `apps/web/src/lib/db/collections/plants.ts` |
| `createHarvestsCollection` | `harvests` | `apps/web/src/lib/db/collections/harvests.ts` |
| `createPlantTasksCollection` | `plant_tasks` | `apps/web/src/lib/db/collections/plant-tasks.ts` |

Each has `deserialize`, `serialize`, and three push handlers (`onInsert`, `onUpdate`, `onDelete`).

### Provider and hooks

- `DbProvider` (`apps/web/src/lib/db/provider.tsx`) — add `plants`, `harvests`, `plantTasks` collections to `DbCollections` type and initializer
- `apps/web/src/lib/db/hooks.ts` — add `usePlants()`, `useHarvests()`, `usePlantTasks()`
- `apps/web/src/lib/db/index.ts` — export new hooks and collection types

---

## UI

### `/plants` page (`apps/web/src/app/(app)/plants/page.tsx`)

Flat list of all plants for the home. Sorted: plants with overdue linked tasks first, then alphabetically by name. No grouping in V1.

State: `selectedPlantId` drives the detail sheet (same pattern as tasks page).

### `plant-row.tsx`

Displays per row:
- Plant name (bold)
- Species in muted text if set (e.g. *Monstera deliciosa*)
- Type badge (e.g. "Houseplant")
- Location if set
- Task indicator: red dot if any linked task is overdue, orange dot if any due within 7 days, nothing otherwise

### `add-plant-sheet.tsx`

Fields:
- **Name** (required text input) — what you call your plant
- **Species** (optional combobox with autocomplete) — fuzzy search across `PLANT_SPECIES`; free-form entry allowed
- **Type** (required combobox) — shows the eight default types as suggestions; if the user types a value not in the list, an inline confirmation appears ("Add '[value]' as a type?") before accepting it. Stored as plain text in the DB.
- **Location** (optional text — e.g. "Kitchen windowsill")
- **Zone** (optional text — e.g. "Zone 7b")
- **Edible** (toggle, off by default) — reveals harvest section in detail when on
- **Planted date** (optional date picker)
- **Notes** (optional textarea)

### `plant-detail-sheet.tsx`

Three sections:

**Info** — all fields from the add sheet, inline-editable. Name and species at the top, type badge, then secondary fields.

**Care tasks** — shows all linked tasks with their status and due date. Tasks overdue or due within 7 days are visually highlighted. Two actions:
- "Add care task" — opens a mini task creation form (title, priority, due date) that creates a task and links it to this plant in one step
- "Link existing task" — attach an already-created task by searching by title

Unlinking removes the `plantTask` row; the task itself is not deleted.

**Harvests** (only rendered when `isEdible = true`) — log form at the top: quantity (number), unit (select from `HarvestUnit` enum), date (default today), notes (optional). Below the form: reverse-chronological list of past harvests showing quantity + unit + date + notes.

---

## File Map

**Modified:**
- `packages/db/src/schema/plants.ts` — add `species` column to `plants` table; add `plantTasks` table + relations
- `packages/db/src/schema/document-links.ts` — add `'plant'` to `entityType` enum
- `packages/core/src/types.ts` — add `species` to `Plant`; add `PlantTask`; update `DocumentLink.entityType`
- `apps/web/src/lib/db/provider.tsx` — add plants/harvests/plantTasks collections
- `apps/web/src/lib/db/hooks.ts` — add `usePlants`, `useHarvests`, `usePlantTasks`
- `apps/web/src/lib/db/index.ts` — export new hooks and types

**Created:**
- `packages/core/src/data/plant-species.ts` — static species dataset (~300–500 entries)
- `apps/web/src/lib/db/collections/plants.ts` — plants sync collection
- `apps/web/src/lib/db/collections/harvests.ts` — harvests sync collection
- `apps/web/src/lib/db/collections/plant-tasks.ts` — plant-tasks sync collection
- `apps/web/src/app/(app)/plants/page.tsx` — plants list page
- `apps/web/src/app/(app)/plants/_components/plant-row.tsx`
- `apps/web/src/app/(app)/plants/_components/add-plant-sheet.tsx`
- `apps/web/src/app/(app)/plants/_components/plant-detail-sheet.tsx`

**Not changed:**
- `apps/web/src/components/app-nav.tsx` — `/plants` nav item already present
- `packages/db/src/schema/tasks.ts` — no changes to tasks schema
- `plantCareSchedules` / `plantCareCompletions` — in schema, not wired

---

## Security Notes

- `plantTasks` rows include `homeId` — the sync engine auth middleware already validates home membership before any sync operation
- Harvest `harvestedById` is set from `useSession()` on the client at the time of logging; only authenticated home members can reach the harvest form, so this is safe within the existing auth model

---

## Out of Scope

- Care schedule automation (generating tasks from `plantCareSchedules`)
- Care product recommendations (future, enabled by species data)
- Per-species care guidance in the UI
- Document attachment to plants (schema supports it via `documentLinks entityType='plant'`, but no UI in this iteration)
- Plant photo upload
