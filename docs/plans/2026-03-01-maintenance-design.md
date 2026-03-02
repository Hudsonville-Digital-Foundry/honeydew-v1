# Maintenance Items — Design

## Overview

Recurring maintenance schedule for homes. Items auto-recur on completion with a minimal completion log. Displayed as a timeline grouped by urgency.

## Requirements

- CRUD for maintenance items (custom + seeded defaults)
- Auto-recurrence: completing an item calculates the next due date and cycles the item
- Completion history: date + who completed it (minimal, stored in a separate table)
- Timeline view grouped by urgency: Overdue, Due This Week, Due This Month, Upcoming, Seasonal
- Assignable to home members (schema already has `assigneeId`)
- Detail sheet for editing items and viewing completion history

## Approach

Follow the tasks feature pattern: server actions + queries in `src/features/maintenance/`, page at `src/app/(app)/maintenance/`, client components in `_components/`. Timeline grouping is the main UI differentiation from the tasks list.

## Data Layer

### New table: `maintenanceCompletions`

| Column | Type | Notes |
|--------|------|-------|
| id | UUID | PK |
| maintenanceItemId | UUID | FK → maintenanceItems, cascade delete |
| completedById | text | FK → user |
| completedAt | timestamp | defaults to now |

### Existing `maintenanceItems` — no structural changes needed

Already has: `intervalType` (days/months/seasonal), `intervalValue`, `season`, `lastCompletedAt`, `nextDueAt`, `assigneeId`.

### Completion recurrence logic

When an item is marked complete:
1. Insert a row in `maintenanceCompletions`
2. Set `lastCompletedAt` to now
3. Calculate `nextDueAt`:
   - `days` → lastCompletedAt + intervalValue days
   - `months` → lastCompletedAt + intervalValue months
   - `seasonal` → next occurrence of that season (spring=Mar 1, summer=Jun 1, fall=Sep 1, winter=Dec 1)

## Server Actions & Queries

### `src/features/maintenance/actions.ts`

- `createMaintenanceItem(data)` — create custom item, calculate initial `nextDueAt`
- `updateMaintenanceItem(id, data)` — edit title, description, interval, assignee
- `deleteMaintenanceItem(id)` — delete item (completions cascade)
- `completeMaintenanceItem(id)` — insert completion + update lastCompletedAt + recalculate nextDueAt (transaction)

All use `requireAuth()`, verify home scope, call `revalidatePath()`. Guests blocked from mutations.

### `src/features/maintenance/queries.ts`

- `getMaintenanceItems()` — all items for the home, ordered by nextDueAt, with assignee info
- `getMaintenanceItem(id)` — single item with completion history
- `getHomeMembers()` — reuse from tasks for assignee picker

## UI Components

### Route: `src/app/(app)/maintenance/page.tsx`

Server component. Fetches items and members, passes to client component.

### `_components/maintenance-timeline.tsx`

Main view. Groups items by urgency:
- **Overdue** — nextDueAt in the past (warning styling)
- **Due This Week** — nextDueAt within 7 days
- **Due This Month** — nextDueAt within 30 days
- **Upcoming** — nextDueAt beyond 30 days
- **Seasonal** — intervalType is seasonal with no nextDueAt yet

Each item shows: title, relative due date, assignee avatar, "Complete" button. Clicking opens detail sheet. "Add item" button at top.

### `_components/maintenance-detail-sheet.tsx`

Sheet panel (same pattern as tasks). Shows: title, description, interval config, assignee picker, season selector. Completion history at the bottom as a simple list (date + who). Edit/delete actions.

### `_components/create-maintenance-dialog.tsx`

Dialog for creating custom items. Fields: title, description, interval type, interval value, season (conditional), assignee.
