# Maintenance History — Design Spec

**Goal:** Wire up the existing `maintenanceCompletions` table as a synced, permanent chronological log of all maintenance work done on the home. Enrich it with cost tracking and contractor links. Surface it in the UI as per-item history in the detail sheet and a global timeline page.

**Filter:** "Would this be valuable to the next owner?" — Yes. "Roof replaced June 2024, $18K, by Apex Roofing" is exactly the kind of record that saves the next owner money and builds trust during a sale.

---

## Data Model

### Modified table: `maintenanceCompletions`

Current columns (unchanged):
| Column | Type | Notes |
|---|---|---|
| `id` | text PK | UUID |
| `itemId` | text FK → maintenanceItems.id | cascade delete |
| `completedById` | text NOT NULL | user ID of who completed it |
| `completedAt` | timestamp NOT NULL | when the work was done |
| `notes` | text | freetext |

New columns:
| Column | Type | Notes |
|---|---|---|
| `homeId` | text FK → homes.id | cascade delete — required for sync collection pattern (scopes to home) |
| `cost` | integer | nullable, stored in cents |
| `contractorId` | text FK → contractors.id | nullable, ON DELETE SET NULL — who did the work |

The `contractorId` is a direct FK (not entity linking) because the relationship is 1:1 — one contractor did this specific job.

### No new tables

The completions table already exists. This is enrichment + wiring.

---

## Core Types

### New type: `MaintenanceCompletion`

```typescript
export interface MaintenanceCompletion {
  id: string;
  itemId: string;
  homeId: string;
  completedById: string;
  completedAt: Date;
  cost: number | null;
  contractorId: string | null;
  notes: string | null;
}
```

---

## Sync

### New sync collection: `maintenanceCompletions`

Follows the established collection pattern:
- Drizzle schema modified in `packages/db/src/schema/maintenance.ts` (add homeId, cost, contractorId columns)
- Sync collection in `apps/web/src/lib/db/collections/maintenance-completions.ts`
- `createMaintenanceCompletionsCollection()` with serialize/deserialize
- Synced table name: `"maintenance_completions"`
- Supports **insert and delete only** — no update. A completion is a historical fact. If wrong, delete and re-enter.
- Registered in `DbProvider`, exposed via `useMaintenanceCompletions()` hook

### Modified completion flow

Today, `maintenance-item-row.tsx` `handleComplete` does:
1. `collection.update(item.id, draft => { draft.lastCompletedAt = now; draft.nextDueAt = recalculated; })`

New flow:
1. Same update on the maintenance item (lastCompletedAt + nextDueAt) — instant, no added friction
2. ALSO insert a `MaintenanceCompletion` record: `{ id: uuid, itemId: item.id, homeId, completedById: currentUserId, completedAt: now, cost: null, contractorId: null, notes: null }`
3. The completion record is the permanent history; `lastCompletedAt` on the item is a convenience cache

This requires passing the current user's ID into the component. The `useDb()` hook returns `homeId` but not `userId`. We need to either:
- Add `userId` to the `DbCollections` context (passed from the server layout which has the session)
- Or read it from the auth client

Recommended: add `userId` to the `DbProvider` props and context, passed from `apps/web/src/app/(app)/layout.tsx` which already calls `requireAuth()` and has `user.id`.

---

## UI

### 1. Completion enrichment in maintenance detail sheet

Add a "History" section to `maintenance-detail-sheet.tsx`, after the existing contractors section.

**Content:**
- Section header: "History" (text-xs font-medium text-aether-text-muted tracking-[0.02em])
- List of completions where `itemId === item.id`, sorted newest-first
- Each completion row shows:
  - Date: formatted "Jun 12, 2024"
  - Cost: formatted as currency if set, otherwise omitted
  - Contractor: name if contractorId resolves, otherwise omitted
  - Notes: shown if set, truncated to 2 lines
  - "Add details" link if both cost and contractorId are null — reveals inline ghost inputs for cost (number), contractor (select from existing contractors), and notes (textarea). Save button applies changes by deleting the old completion and inserting a corrected one (since completions are insert/delete only).
- Delete action per completion: muted text, hover-destructive, with Trash2 icon
- Empty state: "No completions logged yet."

### 2. Global timeline page at `/maintenance/history`

A chronological feed of all completions across all maintenance items.

**Layout:**
- Back link: "← Maintenance" linking to `/maintenance`
- H1: "Maintenance history" (text-3xl font-light text-aether-text tracking-[-0.02em])
- Subtitle: "{n} completions logged"
- Completions grouped by month ("April 2026", "March 2026"), newest-first
- Each row: maintenance item title (looked up by itemId) + date + cost + contractor name + notes
- Rows in rounded-2xl bg-card px-5 whisper-lift cards per month group
- Row spacing: py-4 first:pt-5 last:pb-5

**Empty state:** "No maintenance has been logged yet. Complete a maintenance item to start the record."

### 3. Navigation to the timeline

On the maintenance list page (`/maintenance`), add a "History" link in the header area, next to the subtitle. Small text link: "View history →" linking to `/maintenance/history`. Uses whisper styling (text-aether-text-muted, hover text-aether-forest).

No new sidebar entry — this is a sub-view of maintenance.

---

## Voice (per VOICE.md)

- History section header: "History"
- Empty completions: "No completions logged yet."
- Add details link: "Add details"
- Timeline page title: "Maintenance history"
- Timeline empty state: "No maintenance has been logged yet. Complete a maintenance item to start the record."
- History link on maintenance page: "View history →"
- Delete completion: no confirmation needed (it's a data correction, not destructive — the underlying maintenance schedule is unaffected)

---

## Migration

A single Drizzle migration covering:
1. `ALTER TABLE maintenance_completions ADD COLUMN home_id text NOT NULL REFERENCES homes(id) ON DELETE CASCADE`
2. `ALTER TABLE maintenance_completions ADD COLUMN cost integer`
3. `ALTER TABLE maintenance_completions ADD COLUMN contractor_id text REFERENCES contractors(id) ON DELETE SET NULL`

Note: SQLite doesn't enforce NOT NULL on ALTER ADD COLUMN for existing rows. Since the table has no data in production yet (completions were never inserted), this is safe.

---

## DbProvider change

Add `userId: string` to `DbProvider` props and the `DbCollections` context type. Passed from `apps/web/src/app/(app)/layout.tsx` which already has the authenticated user from `requireAuth()`. This is needed so components can set `completedById` on completion records without an additional auth client call.

---

## Out of scope

- Photo attachments on completions (needs R2 integration — future)
- Editing a completion in-place (insert/delete only for simplicity — "delete and re-enter" is the correction path)
- Activity feed on dashboard showing recent completions (uses this data but is a separate feature)
- Cost aggregation / reporting ("you've spent $X on maintenance this year")
