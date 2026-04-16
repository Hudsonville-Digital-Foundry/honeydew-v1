# Rooms / Zones Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add structured rooms as entities, replacing freetext `location` fields on inventory items and plants with a `roomId` FK, managed via a settings UI section.

**Architecture:** New `rooms` table + sync collection following the established pattern. Add nullable `roomId` FK to `inventoryItems` and `plants`. Build a RoomsSection in settings for CRUD. Update inventory list page grouping to use rooms. Update inventory + plant forms to use a room select dropdown.

**Tech Stack:** Drizzle ORM (SQLite/D1), TanStack DB collections, Next.js, Aether Mist design tokens

**Spec:** `docs/superpowers/specs/2026-04-16-rooms-zones-design.md`

**No test suite exists.** Steps use `bun typecheck` for verification.

---

## File Structure

### New files

| File | Responsibility |
|---|---|
| `packages/db/src/schema/rooms.ts` | Drizzle schema for rooms table |
| `apps/web/src/lib/db/collections/rooms.ts` | Rooms sync collection |
| `apps/web/src/app/(app)/settings/_components/rooms-section.tsx` | Room management UI in settings |

### Modified files

| File | Changes |
|---|---|
| `packages/core/src/types.ts` | Add Room type, add roomId to InventoryItem + Plant |
| `packages/db/src/schema/index.ts` | Export rooms schema |
| `packages/db/src/schema/inventory.ts` | Add roomId FK column |
| `packages/db/src/schema/plants.ts` | Add roomId FK column |
| `packages/db/migrations/0005_*.sql` | Generated migration |
| `apps/web/src/lib/db/collections/inventory.ts` | Serialize/deserialize roomId |
| `apps/web/src/lib/db/collections/plants.ts` | Serialize/deserialize roomId |
| `apps/web/src/lib/db/provider.tsx` | Register rooms collection |
| `apps/web/src/lib/db/hooks.ts` | Add useRooms hook |
| `apps/web/src/lib/db/index.ts` | Export rooms collection + hook |
| `apps/web/src/app/(app)/settings/page.tsx` | Load rooms, render RoomsSection |
| `apps/web/src/app/(app)/inventory/page.tsx` | Group by roomId instead of location string |
| `apps/web/src/app/(app)/inventory/_components/add-item-sheet.tsx` | Replace location input with room select |
| `apps/web/src/app/(app)/inventory/[id]/page.tsx` | Replace location EditableField with room select |
| `apps/web/src/app/(app)/plants/_components/add-plant-sheet.tsx` | Replace location input with room select |

---

### Task 1: Core type + schema + migration

**Files:**
- Modify: `packages/core/src/types.ts`
- Create: `packages/db/src/schema/rooms.ts`
- Modify: `packages/db/src/schema/index.ts`
- Modify: `packages/db/src/schema/inventory.ts`
- Modify: `packages/db/src/schema/plants.ts`
- Generate: `packages/db/migrations/0005_*.sql`

- [ ] **Step 1: Add Room type + roomId to InventoryItem and Plant**

In `packages/core/src/types.ts`:

Add after the Inventory section:

```typescript
// ─── Rooms ──────────────────────────────────────────────────────────────────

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

Add `roomId: string | null;` to the `InventoryItem` interface (after `location`).

Add `roomId: string | null;` to the `Plant` interface (after `location`).

- [ ] **Step 2: Create rooms Drizzle schema**

Create `packages/db/src/schema/rooms.ts`:

```typescript
import { relations } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

export const rooms = sqliteTable("rooms", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  floor: text("floor"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const roomsRelations = relations(rooms, ({ one }) => ({
  home: one(homes, { fields: [rooms.homeId], references: [homes.id] }),
}));
```

- [ ] **Step 3: Export from schema index**

In `packages/db/src/schema/index.ts`, add:

```typescript
export * from "./rooms";
```

- [ ] **Step 4: Add roomId FK to inventory schema**

In `packages/db/src/schema/inventory.ts`:

Add import: `import { rooms } from "./rooms";`

Add column after `location`:

```typescript
roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
```

- [ ] **Step 5: Add roomId FK to plants schema**

In `packages/db/src/schema/plants.ts`:

Add import: `import { rooms } from "./rooms";`

Add column after `location`:

```typescript
roomId: text("room_id").references(() => rooms.id, { onDelete: "set null" }),
```

- [ ] **Step 6: Generate migration**

```bash
cd packages/db && bun db:generate
```

Should produce: CREATE TABLE rooms + two ALTER TABLE ADD COLUMN for roomId.

- [ ] **Step 7: Run typecheck**

```bash
bun typecheck
```

Expected: errors from sync collections missing roomId. Fixed in next task.

- [ ] **Step 8: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add packages/core/src/types.ts packages/db/src/schema/ packages/db/migrations/
git commit -m "feat: add rooms table, roomId FK on inventory + plants, Room type + migration"
```

---

### Task 2: Rooms sync collection + provider + hook + update inventory/plant serializers

**Files:**
- Create: `apps/web/src/lib/db/collections/rooms.ts`
- Modify: `apps/web/src/lib/db/collections/inventory.ts`
- Modify: `apps/web/src/lib/db/collections/plants.ts`
- Modify: `apps/web/src/lib/db/provider.tsx`
- Modify: `apps/web/src/lib/db/hooks.ts`
- Modify: `apps/web/src/lib/db/index.ts`

- [ ] **Step 1: Create rooms sync collection**

Create `apps/web/src/lib/db/collections/rooms.ts`:

```typescript
import type { Room } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): Room {
  return {
    id: row.id as string,
    homeId: row.homeId as string,
    name: row.name as string,
    floor: (row.floor as string | null) ?? null,
    sortOrder: (row.sortOrder as number) ?? 0,
    createdAt: fromTsRequired(row.createdAt),
    updatedAt: fromTsRequired(row.updatedAt),
  };
}

function serialize(room: Partial<Room>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (room.id !== undefined) out.id = room.id;
  if (room.homeId !== undefined) out.homeId = room.homeId;
  if (room.name !== undefined) out.name = room.name;
  if (room.floor !== undefined) out.floor = room.floor ?? null;
  if (room.sortOrder !== undefined) out.sortOrder = room.sortOrder;
  if (room.createdAt !== undefined) out.createdAt = toTs(room.createdAt);
  if (room.updatedAt !== undefined) out.updatedAt = toTs(room.updatedAt);
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createRoomsCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "rooms", type, rowId, data);

  return createCollection<Room, string>({
    id: `rooms:${homeId}`,
    getKey: (room) => room.id,
    sync: createSyncAdapter<Room, string>({
      table: "rooms",
      client,
      syncEngineUrl,
      homeId,
      deserialize,
    }),
    onInsert: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("insert", m.key, serialize(m.modified));
      }
    },
    onUpdate: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("update", m.key, serialize(m.modified));
      }
    },
    onDelete: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("delete", m.key, null);
      }
    },
  });
}

export type RoomsCollection = ReturnType<typeof createRoomsCollection>;
```

- [ ] **Step 2: Add roomId to inventory sync collection**

In `apps/web/src/lib/db/collections/inventory.ts`:

In `deserialize()`, add after the `location` line:
```typescript
roomId: (row.roomId as string | null) ?? null,
```

In `serialize()`, add after the `location` block:
```typescript
if (item.roomId !== undefined) out.roomId = item.roomId ?? null;
```

- [ ] **Step 3: Add roomId to plants sync collection**

In `apps/web/src/lib/db/collections/plants.ts`, read the file first to find the deserialize/serialize functions. Add `roomId` to both following the same pattern as inventory.

In `deserialize()`, add after the `location` line:
```typescript
roomId: (row.roomId as string | null) ?? null,
```

In `serialize()`, add after the `location` block:
```typescript
if (plant.roomId !== undefined) out.roomId = plant.roomId ?? null;
```

- [ ] **Step 4: Register rooms in DbProvider**

In `apps/web/src/lib/db/provider.tsx`:

Add import:
```typescript
import { type RoomsCollection, createRoomsCollection } from "./collections/rooms";
```

Add `rooms: RoomsCollection;` to the `DbCollections` type.

Add `rooms: createRoomsCollection(opts),` in the useState initializer.

- [ ] **Step 5: Add useRooms hook**

In `apps/web/src/lib/db/hooks.ts`:

Add `Room` to the `@honeydew/core` import, then add:

```typescript
export function useRooms() {
  const { rooms } = useDb();
  const [items, setItems] = useState<Room[]>(() => Array.from(rooms.state.values()));

  useEffect(() => {
    setItems(Array.from(rooms.state.values()));
    const sub = rooms.subscribeChanges(() => {
      setItems(Array.from(rooms.state.values()));
    });
    return () => sub.unsubscribe();
  }, [rooms]);

  return { data: items, collection: rooms };
}
```

- [ ] **Step 6: Export from db index**

In `apps/web/src/lib/db/index.ts`, add exports for rooms.

- [ ] **Step 7: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 8: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/lib/db/
git commit -m "feat: rooms sync collection, roomId on inventory + plant serializers, useRooms hook"
```

---

### Task 3: Rooms management section in settings

**Files:**
- Create: `apps/web/src/app/(app)/settings/_components/rooms-section.tsx`
- Modify: `apps/web/src/app/(app)/settings/page.tsx`

- [ ] **Step 1: Create RoomsSection component**

Create `apps/web/src/app/(app)/settings/_components/rooms-section.tsx`:

```typescript
"use client";

import { Button, cn } from "@honeydew/ui";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDb, useInventoryItems, usePlants, useRooms } from "@/lib/db";

const ghostInputClass =
  "w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text placeholder:text-aether-text-muted focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors";

export function RoomsSection() {
  const { homeId } = useDb();
  const { data: rooms, collection } = useRooms();
  const { data: inventoryItems } = useInventoryItems();
  const { data: plants } = usePlants();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [floor, setFloor] = useState("");

  const sorted = [...rooms].sort((a, b) => a.sortOrder - b.sortOrder);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const now = new Date();
    collection.insert({
      id: crypto.randomUUID(),
      homeId,
      name: name.trim(),
      floor: floor.trim() || null,
      sortOrder: rooms.length,
      createdAt: now,
      updatedAt: now,
    });
    setName("");
    setFloor("");
    setShowForm(false);
  }

  function handleDelete(roomId: string) {
    const linkedCount =
      inventoryItems.filter((i) => i.roomId === roomId).length +
      plants.filter((p) => p.roomId === roomId).length;

    if (linkedCount > 0) {
      const noun = linkedCount === 1 ? "item" : "items";
      if (!confirm(`This room has ${linkedCount} ${noun} — they'll become ungrouped. Remove?`)) {
        return;
      }
    }

    collection.delete(roomId);
  }

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">Rooms</h2>
        {!showForm && (
          <Button variant="whisper" size="pill-sm" onClick={() => setShowForm(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add a room
          </Button>
        )}
      </div>

      <div className="rounded-2xl bg-card px-5 whisper-lift">
        {sorted.length === 0 && !showForm && (
          <p className="py-5 text-sm font-light text-aether-text-muted">
            No rooms yet. Add rooms to organize your inventory by where things are in the home.
          </p>
        )}

        {sorted.map((room) => (
          <div
            key={room.id}
            className="group flex items-center gap-4 py-4 first:pt-5 last:pb-5"
          >
            <div className="min-w-0 flex-1">
              <p className="font-normal text-aether-text">{room.name}</p>
              {room.floor && (
                <p className="text-xs font-light text-aether-text-muted">{room.floor}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleDelete(room.id)}
              className="shrink-0 text-aether-outline opacity-0 transition-all hover:text-destructive group-hover:opacity-100"
              aria-label={`Delete ${room.name}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}

        {showForm && (
          <form onSubmit={handleAdd} className="py-4 first:pt-5 last:pb-5">
            <div className="flex gap-4">
              <div className="flex-1">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Kitchen"
                  className={ghostInputClass}
                  required
                  autoFocus
                />
              </div>
              <div className="w-32">
                <input
                  type="text"
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  placeholder="e.g. 1st"
                  className={ghostInputClass}
                />
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <Button type="submit" variant="anchor" size="pill-sm" disabled={!name.trim()}>
                Add
              </Button>
              <Button
                type="button"
                variant="whisper"
                size="pill-sm"
                onClick={() => {
                  setShowForm(false);
                  setName("");
                  setFloor("");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Render RoomsSection in settings page**

In `apps/web/src/app/(app)/settings/page.tsx`:

Add import:
```typescript
import { RoomsSection } from "./_components/rooms-section";
```

Add `<RoomsSection />` after `<MembersSection ... />` in the JSX.

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/settings/
git commit -m "feat: rooms management section in settings — add, list, delete"
```

---

### Task 4: Inventory list page room-based grouping

**Files:**
- Modify: `apps/web/src/app/(app)/inventory/page.tsx`

- [ ] **Step 1: Update grouping logic to use rooms**

In `apps/web/src/app/(app)/inventory/page.tsx`:

Add `useRooms` to the `@/lib/db` import.

Inside the component, add:
```typescript
const { data: rooms } = useRooms();
const roomNameMap = new Map(rooms.map((r) => [r.id, r.name]));
const roomSortMap = new Map(rooms.map((r) => [r.id, r.sortOrder]));
```

Replace the existing grouping logic. Currently it groups by `item.location`. Change to:

```typescript
// Group by room (preferred) → freetext location (legacy) → Ungrouped
const groups = new Map<string, { sortKey: number; items: typeof items }>();
for (const item of items) {
  let key: string;
  let sortKey: number;
  if (item.roomId && roomNameMap.has(item.roomId)) {
    key = roomNameMap.get(item.roomId)!;
    sortKey = roomSortMap.get(item.roomId) ?? 0;
  } else if (item.location?.trim()) {
    key = item.location.trim();
    sortKey = 1000; // after rooms
  } else {
    key = "Ungrouped";
    sortKey = 9999;
  }
  const group = groups.get(key) ?? { sortKey, items: [] };
  group.items.push(item);
  groups.set(key, group);
}

const sortedGroups = [...groups.entries()].sort(([, a], [, b]) => {
  if (a.sortKey !== b.sortKey) return a.sortKey - b.sortKey;
  return 0;
});
```

Update the JSX to render `sortedGroups` — each entry is `[groupName, { items }]`:

```tsx
{sortedGroups.map(([location, { items: groupItems }]) => (
  <section key={location} className="mb-8">
    <h2 className="mb-3 text-sm font-normal text-aether-text">{location}</h2>
    <div className="rounded-2xl bg-card px-5 whisper-lift">
      {groupItems.map((item) => (
        <InventoryRow key={item.id} item={item} />
      ))}
    </div>
  </section>
))}
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/inventory/page.tsx
git commit -m "feat: inventory list groups by roomId with fallback to freetext location"
```

---

### Task 5: Inventory forms — replace location with room select

**Files:**
- Modify: `apps/web/src/app/(app)/inventory/_components/add-item-sheet.tsx`
- Modify: `apps/web/src/app/(app)/inventory/[id]/page.tsx`

- [ ] **Step 1: Update add-item sheet**

In `apps/web/src/app/(app)/inventory/_components/add-item-sheet.tsx`:

Add `useRooms` to the `@/lib/db` import.

Inside the component, add:
```typescript
const { data: rooms } = useRooms();
```

Replace the `location` state variable with `roomId`:
```typescript
const [roomId, setRoomId] = useState<string | null>(null);
```

Replace the location ghost input with a room select:
```tsx
<div className="flex flex-col gap-2">
  <label htmlFor="inv-room" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
    Room
  </label>
  <select
    id="inv-room"
    value={roomId ?? ""}
    onChange={(e) => setRoomId(e.target.value || null)}
    className={ghostInputClass}
  >
    <option value="">No room (optional)</option>
    {rooms
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}{r.floor ? ` (${r.floor})` : ""}
        </option>
      ))}
  </select>
</div>
```

In the `collection.insert()` call, change `location: location.trim() || null` to `roomId` and keep `location: null`:

```typescript
location: null,
roomId,
```

In the reset function, change `setLocation("")` to `setRoomId(null)`.

- [ ] **Step 2: Update detail page**

In `apps/web/src/app/(app)/inventory/[id]/page.tsx`:

Add `useRooms` to the `@/lib/db` import.

Inside the component, add:
```typescript
const { data: rooms } = useRooms();
```

In the Details section, replace the `location` EditableField row with a room select. Find the `<Field label="Location" ...>` row and replace with:

```tsx
<div className="flex items-center gap-4 py-4">
  <span className="w-24 shrink-0 text-xs font-light text-aether-text-muted">Room</span>
  <select
    value={item.roomId ?? ""}
    onChange={(e) => update({ roomId: e.target.value || null })}
    className="flex-1 border-0 border-b border-aether-outline/40 bg-transparent px-0 py-1 text-sm text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
  >
    <option value="">No room</option>
    {rooms
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}{r.floor ? ` (${r.floor})` : ""}
        </option>
      ))}
  </select>
</div>
```

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/inventory/
git commit -m "feat: inventory forms use room select instead of freetext location"
```

---

### Task 6: Plant forms — replace location with room select

**Files:**
- Modify: `apps/web/src/app/(app)/plants/_components/add-plant-sheet.tsx`

- [ ] **Step 1: Update add-plant sheet**

Read `apps/web/src/app/(app)/plants/_components/add-plant-sheet.tsx` to find the location input.

Add `useRooms` to the `@/lib/db` import. Add inside the component:
```typescript
const { data: rooms } = useRooms();
```

Find the location `<input>` or `<FreeformCombobox>` for plant location. Replace with a room select:

```tsx
<div className="flex flex-col gap-2">
  <label htmlFor="plant-room" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
    Room
  </label>
  <select
    id="plant-room"
    value={roomId ?? ""}
    onChange={(e) => setRoomId(e.target.value || null)}
    className="w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
  >
    <option value="">No room (optional)</option>
    {rooms
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((r) => (
        <option key={r.id} value={r.id}>
          {r.name}{r.floor ? ` (${r.floor})` : ""}
        </option>
      ))}
  </select>
</div>
```

Replace the `location` state with `roomId` state. In the `collection.insert()` call, set `location: null, roomId` instead of `location: value`.

Also update the plant detail sheet if it has a location edit — check `apps/web/src/app/(app)/plants/_components/plant-detail-sheet.tsx`. If there's a location EditableField there, replace similarly. If not, skip.

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/plants/
git commit -m "feat: plant forms use room select instead of freetext location"
```

---

### Task 7: End-to-end verification

- [ ] **Step 1: Run full typecheck**

```bash
bun typecheck
```

- [ ] **Step 2: Run production build**

```bash
cd apps/web && bun run build
```

- [ ] **Step 3: Smoke test**

1. Settings → "Rooms" section visible
2. Add "Kitchen" (floor: "1st"), "Garage", "Basement" rooms
3. Navigate to Inventory → add an item → room dropdown shows the 3 rooms
4. Select "Kitchen", submit → item appears grouped under "Kitchen" on list page
5. Add another item with no room → appears under "Ungrouped"
6. Edit an existing item's room on the detail page → grouping updates
7. Navigate to Plants → add a plant → room dropdown works
8. Settings → delete "Garage" room (with no linked items) → deletes immediately
9. Settings → delete "Kitchen" room (with linked items) → shows confirmation with count → items become ungrouped

- [ ] **Step 4: Commit fixups**

```bash
git add -A && git commit -m "fix: address smoke test issues from rooms feature"
```

---

## Self-review

**Spec coverage:**
- ✅ rooms table (id, homeId, name, floor, sortOrder, createdAt, updatedAt)
- ✅ roomId FK on inventoryItems (SET NULL)
- ✅ roomId FK on plants (SET NULL)
- ✅ Room core type
- ✅ InventoryItem.roomId + Plant.roomId
- ✅ Rooms sync collection (insert, update, delete)
- ✅ useRooms hook + provider registration
- ✅ RoomsSection in settings (add, list, delete with item count warning)
- ✅ Inventory list page: roomId-based grouping with fallback to location string
- ✅ Inventory add sheet + detail page: room select
- ✅ Plant add sheet: room select
- ✅ Migration (rooms table + two ALTER TABLE)
- ✅ Old location column preserved (not deleted)
- ✅ Voice matches spec

**Placeholder scan:** Clean. All code complete.

**Type consistency:** `Room` type matches schema. `roomId` is `string | null` consistently. Serializers treat it as a plain string (no date conversion).
