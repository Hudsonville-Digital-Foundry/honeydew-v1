# Rooms / Zones — Design Spec

**Goal:** Add structured rooms as entities in the home encyclopedia, replacing freetext `location` fields on inventory items and plants. Rooms organize the home by physical space — "the kitchen has these appliances, these maintenance items."

---

## Data Model

### New table: `rooms`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | UUID |
| `homeId` | text FK → homes.id | cascade delete |
| `name` | text NOT NULL | "Kitchen", "Primary bathroom", "Garage" |
| `floor` | text | nullable freetext — "1st", "Basement", "Attic" |
| `sortOrder` | integer NOT NULL | default 0, for display ordering |
| `createdAt` | timestamp NOT NULL | auto |
| `updatedAt` | timestamp NOT NULL | auto |

### Modified tables

**`inventoryItems`:** add `roomId` (text, nullable FK → rooms.id, ON DELETE SET NULL)

**`plants`:** add `roomId` (text, nullable FK → rooms.id, ON DELETE SET NULL)

Existing `location` text columns on both tables are kept (don't delete data). The UI prefers `roomId` when set, falls back to `location` string for display, then "Ungrouped" for items with neither.

---

## Core Types

### New type: `Room`

```typescript
export interface Room {
  id: string;
  homeId: string;
  name: string;
  floor: string | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}
```

### Modified types

- `InventoryItem`: add `roomId: string | null`
- `Plant`: add `roomId: string | null`

---

## Sync

### New sync collection: `rooms`

Follows the established pattern: Drizzle schema → sync collection → DbProvider → `useRooms()` hook. Table name: `"rooms"`. Supports insert, update, delete.

### Modified sync collections

- `inventoryItems`: serializer/deserializer adds `roomId` (string, no date conversion)
- `plants`: serializer/deserializer adds `roomId` (string, no date conversion)

---

## Migration

Single Drizzle migration covering:
1. `CREATE TABLE rooms` with all columns
2. `ALTER TABLE inventory_items ADD COLUMN room_id text REFERENCES rooms(id) ON DELETE SET NULL`
3. `ALTER TABLE plants ADD COLUMN room_id text REFERENCES rooms(id) ON DELETE SET NULL`

---

## UI

### Settings: Rooms management section

New section in `home-settings.tsx` below "About this home" (or as a sibling component `rooms-section.tsx` imported by `settings/page.tsx`, like `members-section.tsx`).

**Component:** `RoomsSection` (client component)

**Layout:**
- Section header: "Rooms" (text-xs font-medium text-aether-text-muted tracking-[0.02em])
- Card (`rounded-2xl bg-card px-5 whisper-lift`) listing rooms in `sortOrder` order
- Each row: room name (font-normal) + floor label if set (text-xs text-aether-text-muted) + delete button (Trash2, hover destructive)
- Below the card: "Add a room" button (whisper variant with Plus icon)
- Clicking "Add a room" reveals an inline form: ghost input for name (required), ghost input for floor (optional), "Add" anchor pill-sm + "Cancel" whisper text
- Empty state inside the card: "No rooms yet. Add rooms to organize your inventory by where things are in the home."

**Delete behavior:**
- Room with no linked inventory items or plants: delete immediately
- Room with linked items: show count — "This room has {n} items — they'll become ungrouped. Remove?" Confirm deletes the room; linked items' `roomId` becomes null via SET NULL FK.

**Data:** Uses `useRooms()` hook for the room list. Insert/delete via the rooms sync collection (offline-first). Uses `useInventoryItems()` and `usePlants()` to count linked items for delete confirmation.

### Inventory list page: room-based grouping

Currently groups by `inventoryItem.location` string. Change to:

1. Items with `roomId` → group under the room's name (resolved from `useRooms()`)
2. Items with no `roomId` but a `location` string → group under that string (legacy/unmigrated)
3. Items with neither → group under "Ungrouped"

Sort groups: rooms first (in `sortOrder`), then freetext locations alphabetically, then "Ungrouped" last.

### Inventory add sheet + detail page: room select

Replace the freetext `location` ghost input with a `<select>` dropdown populated from `useRooms()`:

```
<option value="">No room (optional)</option>
{rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
```

On the detail page, the "Location" EditableField row becomes a room select. The old `location` field is hidden from the UI (data preserved in DB but not shown).

When saving, set `roomId` to the selected room ID (or null). Don't touch the old `location` field — it's legacy data.

### Plant forms: same treatment

- Plant list page: if plants had location-based grouping, update to prefer `roomId`
- Add plant sheet: replace freetext location with room select
- Plant detail sheet: location field becomes room select

---

## Voice

- Settings section header: "Rooms"
- Add button: "Add a room"
- Submit: "Add"
- Empty state: "No rooms yet. Add rooms to organize your inventory by where things are in the home."
- Delete with items: "This room has {n} items — they'll become ungrouped. Remove?"
- Floor placeholder: "e.g. 1st, Basement"
- Name placeholder: "e.g. Kitchen"

---

## Out of scope

- Drag-and-drop reordering (sortOrder exists but manual reorder UI is polish)
- Room type enum (the name IS the type)
- Per-room square footage
- Room photos
- Tasks / maintenance items linked to rooms (future — only inventory + plants for now)
- Browsable room-based home view (future dedicated /rooms page)
- Auto-migration of existing freetext location values to roomId (users migrate manually by editing items)
