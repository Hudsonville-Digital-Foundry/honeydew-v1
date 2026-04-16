# Home Inventory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add home inventory tracking (appliances, systems, fixtures) as the backbone of the living home encyclopedia — connecting to existing documents, contractors, and maintenance schedules.

**Architecture:** New `inventoryItems` table + sync collection following the established pattern (Drizzle → core type → TanStack DB collection → React hook). A nullable FK from `maintenanceItems` links maintenance schedules to specific appliances. Entity linking enums expand to support `"inventory_item"`. UI is a list page grouped by room/location, a sheet for quick add, and a full detail page at `/inventory/[id]` for the encyclopedia entry.

**Tech Stack:** Drizzle ORM (SQLite/D1), @honeydew/core types, TanStack DB collections, Next.js 15 pages + components, shadcn/ui + Aether Mist design tokens, Lucide icons

**Spec:** `docs/superpowers/specs/2026-04-15-home-inventory-design.md`

**No test suite exists.** Steps use `bun typecheck` for verification.

---

## File Structure

### New files

| File | Responsibility |
|---|---|
| `packages/db/src/schema/inventory.ts` | Drizzle schema for `inventory_items` table |
| `packages/db/migrations/0002_*.sql` | Auto-generated migration |
| `apps/web/src/lib/db/collections/inventory.ts` | Sync collection: serialize, deserialize, createInventoryCollection |
| `apps/web/src/app/(app)/inventory/page.tsx` | Inventory list page (grouped by location) |
| `apps/web/src/app/(app)/inventory/_components/inventory-row.tsx` | Single item row within a group card |
| `apps/web/src/app/(app)/inventory/_components/add-item-sheet.tsx` | Quick-add sheet with expandable "More details" |
| `apps/web/src/app/(app)/inventory/_components/category-icon.tsx` | Category → Lucide icon mapping |
| `apps/web/src/app/(app)/inventory/_components/condition-badge.tsx` | Condition → colored pill mapping |
| `apps/web/src/app/(app)/inventory/[id]/page.tsx` | Full detail page (encyclopedia entry) |

### Modified files

| File | Changes |
|---|---|
| `packages/core/src/enums.ts` | Add INVENTORY_CATEGORIES, INVENTORY_CONDITIONS |
| `packages/core/src/types.ts` | Add InventoryItem type, add inventoryItemId to MaintenanceItem, expand entity link types |
| `packages/db/src/schema/index.ts` | Export inventory schema |
| `packages/db/src/schema/maintenance.ts` | Add inventoryItemId FK column |
| `packages/db/src/schema/document-links.ts` | Add "inventory_item" to entityType enum |
| `packages/db/src/schema/contractors.ts` | Add "inventory_item" to contractorLinks entityType enum |
| `apps/web/src/lib/db/collections/maintenance.ts` | Serialize/deserialize inventoryItemId |
| `apps/web/src/lib/db/provider.tsx` | Register inventoryItems collection |
| `apps/web/src/lib/db/hooks.ts` | Add useInventoryItems hook |
| `apps/web/src/lib/db/index.ts` | Export new collection type + hook |
| `apps/web/src/components/app-nav.tsx` | Add Inventory to sidebar + replace Plants in mobile nav |
| `apps/web/src/app/(app)/maintenance/_components/add-item-sheet.tsx` | Add "Linked to" inventory combobox |
| `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx` | Show linked inventory item |

---

### Task 1: Core enums + types

**Files:**
- Modify: `packages/core/src/enums.ts`
- Modify: `packages/core/src/types.ts`

- [ ] **Step 1: Add inventory enums**

In `packages/core/src/enums.ts`, add at the end of the file:

```typescript
// Inventory categories (system/type of thing in the home)
export const INVENTORY_CATEGORIES = [
  "hvac",
  "plumbing",
  "electrical",
  "roofing",
  "appliance",
  "fixture",
  "structural",
  "exterior",
  "safety",
  "other",
] as const;
export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];

// Inventory condition
export const INVENTORY_CONDITIONS = [
  "new",
  "good",
  "fair",
  "poor",
  "needs_replacement",
] as const;
export type InventoryCondition = (typeof INVENTORY_CONDITIONS)[number];
```

- [ ] **Step 2: Add InventoryItem type and update related types**

In `packages/core/src/types.ts`:

Add `InventoryCategory` and `InventoryCondition` to the import from `"./enums"`:

```typescript
import type {
  CareType,
  DocumentCategory,
  HarvestUnit,
  HomeRole,
  IntervalType,
  InventoryCategory,
  InventoryCondition,
  InviteStatus,
  PlantType,
  Priority,
  Season,
  TaskStatus,
} from "./enums";
```

Add the InventoryItem interface after the Invites section:

```typescript
// ─── Inventory ──────────────────────────────────────────────────────────────

export interface InventoryItem {
  id: string;
  homeId: string;
  name: string;
  category: InventoryCategory | null;
  location: string | null;
  manufacturer: string | null;
  modelNumber: string | null;
  serialNumber: string | null;
  installDate: Date | null;
  purchasePrice: number | null;
  warrantyExpiresAt: Date | null;
  condition: InventoryCondition | null;
  color: string | null;
  dimensions: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}
```

Add `inventoryItemId` to the `MaintenanceItem` interface, after `nextDueAt`:

```typescript
inventoryItemId: string | null;
```

Update the `DocumentLink` interface's `entityType` to include `"inventory_item"`:

```typescript
entityType: "task" | "maintenance_item" | "contractor" | "plant" | "inventory_item";
```

Update the `ContractorLink` interface's `entityType`:

```typescript
entityType: "task" | "maintenance_item" | "inventory_item";
```

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

Expected: errors in files that use MaintenanceItem (missing inventoryItemId) and possibly in entity link schemas. These will be fixed in subsequent tasks.

- [ ] **Step 4: Commit**

```bash
git add packages/core/src/enums.ts packages/core/src/types.ts
git commit -m "feat(core): add InventoryItem type, inventory enums, expand entity link types"
```

---

### Task 2: Drizzle schema + entity link expansion + migration

**Files:**
- Create: `packages/db/src/schema/inventory.ts`
- Modify: `packages/db/src/schema/index.ts`
- Modify: `packages/db/src/schema/maintenance.ts`
- Modify: `packages/db/src/schema/document-links.ts`
- Modify: `packages/db/src/schema/contractors.ts`
- Generate: `packages/db/migrations/0002_*.sql`

- [ ] **Step 1: Create the inventory schema file**

Create `packages/db/src/schema/inventory.ts`:

```typescript
import { relations } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

export const inventoryItems = sqliteTable("inventory_items", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category", {
    enum: [
      "hvac", "plumbing", "electrical", "roofing",
      "appliance", "fixture", "structural", "exterior",
      "safety", "other",
    ],
  }),
  location: text("location"),
  manufacturer: text("manufacturer"),
  modelNumber: text("model_number"),
  serialNumber: text("serial_number"),
  installDate: integer("install_date", { mode: "timestamp" }),
  purchasePrice: integer("purchase_price"),
  warrantyExpiresAt: integer("warranty_expires_at", { mode: "timestamp" }),
  condition: text("condition", {
    enum: ["new", "good", "fair", "poor", "needs_replacement"],
  }),
  color: text("color"),
  dimensions: text("dimensions"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const inventoryItemsRelations = relations(inventoryItems, ({ one }) => ({
  home: one(homes, { fields: [inventoryItems.homeId], references: [homes.id] }),
}));
```

- [ ] **Step 2: Export from schema index**

In `packages/db/src/schema/index.ts`, add:

```typescript
export * from "./inventory";
```

- [ ] **Step 3: Add inventoryItemId to maintenance schema**

In `packages/db/src/schema/maintenance.ts`, import the inventory table and add the FK column after `nextDueAt`:

Add import at the top:
```typescript
import { inventoryItems } from "./inventory";
```

Add column in the `maintenanceItems` table definition, after `nextDueAt`:
```typescript
inventoryItemId: text("inventory_item_id").references(() => inventoryItems.id, {
  onDelete: "set null",
}),
```

- [ ] **Step 4: Expand documentLinks entityType enum**

In `packages/db/src/schema/document-links.ts`, find the `entityType` column and add `"inventory_item"` to the enum array:

```typescript
entityType: text("entity_type", {
  enum: ["task", "maintenance_item", "contractor", "plant", "inventory_item"],
}).notNull(),
```

- [ ] **Step 5: Expand contractorLinks entityType enum**

In `packages/db/src/schema/contractors.ts`, find the `contractorLinks` table's `entityType` column and add `"inventory_item"`:

```typescript
entityType: text("entity_type", {
  enum: ["task", "maintenance_item", "inventory_item"],
}).notNull(),
```

- [ ] **Step 6: Generate migration**

```bash
cd packages/db && bun db:generate
```

Review the generated migration. It should contain:
- `CREATE TABLE inventory_items` with all columns
- `ALTER TABLE maintenance_items ADD COLUMN inventory_item_id text REFERENCES inventory_items(id) ON DELETE SET NULL`

(The entityType enum changes are app-enforced in SQLite — no DDL needed.)

- [ ] **Step 7: Run typecheck**

```bash
bun typecheck
```

Expected: errors from maintenance sync collection missing `inventoryItemId` in serialize/deserialize. Fixed in next task.

- [ ] **Step 8: Commit**

```bash
git add packages/db/src/schema/ packages/db/migrations/
git commit -m "feat(db): add inventory_items table, inventoryItemId FK on maintenance, expand entity link enums"
```

---

### Task 3: Sync collections + provider + hook

**Files:**
- Create: `apps/web/src/lib/db/collections/inventory.ts`
- Modify: `apps/web/src/lib/db/collections/maintenance.ts`
- Modify: `apps/web/src/lib/db/provider.tsx`
- Modify: `apps/web/src/lib/db/hooks.ts`
- Modify: `apps/web/src/lib/db/index.ts`

- [ ] **Step 1: Create inventory sync collection**

Create `apps/web/src/lib/db/collections/inventory.ts`:

```typescript
import type { InventoryItem } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTs, fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): InventoryItem {
  return {
    id: row.id as string,
    homeId: row.homeId as string,
    name: row.name as string,
    category: (row.category as InventoryItem["category"]) ?? null,
    location: (row.location as string | null) ?? null,
    manufacturer: (row.manufacturer as string | null) ?? null,
    modelNumber: (row.modelNumber as string | null) ?? null,
    serialNumber: (row.serialNumber as string | null) ?? null,
    installDate: fromTs(row.installDate),
    purchasePrice: (row.purchasePrice as number | null) ?? null,
    warrantyExpiresAt: fromTs(row.warrantyExpiresAt),
    condition: (row.condition as InventoryItem["condition"]) ?? null,
    color: (row.color as string | null) ?? null,
    dimensions: (row.dimensions as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    createdAt: fromTsRequired(row.createdAt),
    updatedAt: fromTsRequired(row.updatedAt),
  };
}

function serialize(item: Partial<InventoryItem>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (item.id !== undefined) out.id = item.id;
  if (item.homeId !== undefined) out.homeId = item.homeId;
  if (item.name !== undefined) out.name = item.name;
  if (item.category !== undefined) out.category = item.category;
  if (item.location !== undefined) out.location = item.location ?? null;
  if (item.manufacturer !== undefined) out.manufacturer = item.manufacturer ?? null;
  if (item.modelNumber !== undefined) out.modelNumber = item.modelNumber ?? null;
  if (item.serialNumber !== undefined) out.serialNumber = item.serialNumber ?? null;
  if (item.installDate !== undefined) out.installDate = toTs(item.installDate);
  if (item.purchasePrice !== undefined) out.purchasePrice = item.purchasePrice ?? null;
  if (item.warrantyExpiresAt !== undefined) out.warrantyExpiresAt = toTs(item.warrantyExpiresAt);
  if (item.condition !== undefined) out.condition = item.condition;
  if (item.color !== undefined) out.color = item.color ?? null;
  if (item.dimensions !== undefined) out.dimensions = item.dimensions ?? null;
  if (item.notes !== undefined) out.notes = item.notes ?? null;
  if (item.createdAt !== undefined) out.createdAt = toTs(item.createdAt);
  if (item.updatedAt !== undefined) out.updatedAt = toTs(item.updatedAt);
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createInventoryCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "inventory_items", type, rowId, data);

  return createCollection<InventoryItem, string>({
    id: `inventory_items:${homeId}`,
    getKey: (item) => item.id,
    sync: createSyncAdapter<InventoryItem, string>({
      table: "inventory_items",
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

export type InventoryCollection = ReturnType<typeof createInventoryCollection>;
```

- [ ] **Step 2: Add inventoryItemId to maintenance sync collection**

In `apps/web/src/lib/db/collections/maintenance.ts`:

In the `deserialize` function, add after the `nextDueAt` line:
```typescript
inventoryItemId: (row.inventoryItemId as string | null) ?? null,
```

In the `serialize` function, add after the `nextDueAt` block:
```typescript
if (item.inventoryItemId !== undefined) out.inventoryItemId = item.inventoryItemId ?? null;
```

- [ ] **Step 3: Register in DbProvider**

In `apps/web/src/lib/db/provider.tsx`:

Add import:
```typescript
import { type InventoryCollection, createInventoryCollection } from "./collections/inventory";
```

Add to the `DbCollections` type:
```typescript
inventoryItems: InventoryCollection;
```

Add to the collection creation inside `DbProvider` (in the `useState` initializer, alongside the other collections):
```typescript
inventoryItems: createInventoryCollection(opts),
```

- [ ] **Step 4: Add useInventoryItems hook**

In `apps/web/src/lib/db/hooks.ts`:

Add the import:
```typescript
import type { InventoryItem } from "@honeydew/core";
```

Add the hook (follow the exact pattern of `usePlants`):

```typescript
export function useInventoryItems() {
  const { inventoryItems } = useDb();
  const [items, setItems] = useState<InventoryItem[]>(() =>
    Array.from(inventoryItems.state.values()),
  );

  useEffect(() => {
    setItems(Array.from(inventoryItems.state.values()));
    const sub = inventoryItems.subscribeChanges(() => {
      setItems(Array.from(inventoryItems.state.values()));
    });
    return () => sub.unsubscribe();
  }, [inventoryItems]);

  return { data: items, collection: inventoryItems };
}
```

- [ ] **Step 5: Export from db index**

In `apps/web/src/lib/db/index.ts`, add exports for the new collection type and hook. Check what's currently exported and add alongside:

```typescript
export type { InventoryCollection } from "./collections/inventory";
```

And ensure `useInventoryItems` is exported from `hooks.ts` (it should be if you added `export function`).

- [ ] **Step 6: Run typecheck**

```bash
bun typecheck
```

Expected: clean — the MaintenanceItem type now has `inventoryItemId`, the sync collection serializes it, and the inventory collection is wired.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/lib/db/
git commit -m "feat: inventory sync collection, maintenance inventoryItemId wiring, useInventoryItems hook"
```

---

### Task 4: Navigation update

**Files:**
- Modify: `apps/web/src/components/app-nav.tsx`

- [ ] **Step 1: Add Inventory to sidebar and update mobile nav**

In `apps/web/src/components/app-nav.tsx`:

Add `Package` to the Lucide import:
```typescript
import { CheckSquare, FileText, Gauge, Leaf, LogOut, Package, Settings, Users, Wrench } from "lucide-react";
```

In the `navItems` array, add Inventory between Maintenance and Plants:
```typescript
const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: Gauge },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/maintenance", label: "Maintenance", icon: Wrench },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/plants", label: "Plants", icon: Leaf },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/contractors", label: "Contractors", icon: Users },
];
```

In the `mobileNavItems` array, replace Plants with Inventory:
```typescript
const mobileNavItems = [
  { href: "/dashboard", label: "Home", icon: Gauge },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/maintenance", label: "Maintenance", icon: Wrench },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/settings", label: "Settings", icon: Settings },
];
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/app-nav.tsx
git commit -m "feat: add Inventory to sidebar and mobile nav"
```

---

### Task 5: Category icon + condition badge components

**Files:**
- Create: `apps/web/src/app/(app)/inventory/_components/category-icon.tsx`
- Create: `apps/web/src/app/(app)/inventory/_components/condition-badge.tsx`

- [ ] **Step 1: Create category icon mapping**

Create `apps/web/src/app/(app)/inventory/_components/category-icon.tsx`:

```typescript
import type { InventoryCategory } from "@honeydew/core";
import {
  Columns3,
  Droplets,
  Home,
  Lamp,
  Package,
  Refrigerator,
  ShieldCheck,
  Trees,
  Wind,
  Zap,
} from "lucide-react";

const CATEGORY_ICONS: Record<string, typeof Package> = {
  hvac: Wind,
  plumbing: Droplets,
  electrical: Zap,
  roofing: Home,
  appliance: Refrigerator,
  fixture: Lamp,
  structural: Columns3,
  exterior: Trees,
  safety: ShieldCheck,
  other: Package,
};

interface CategoryIconProps {
  readonly category: InventoryCategory | null;
  readonly className?: string;
}

export function CategoryIcon({ category, className = "h-4 w-4" }: CategoryIconProps) {
  const Icon = CATEGORY_ICONS[category ?? "other"] ?? Package;
  return <Icon className={className} />;
}
```

- [ ] **Step 2: Create condition badge**

Create `apps/web/src/app/(app)/inventory/_components/condition-badge.tsx`:

```typescript
import type { InventoryCondition } from "@honeydew/core";

const CONDITION_STYLES: Record<string, string> = {
  new: "bg-aether-mint-soft text-aether-forest-deep",
  good: "bg-aether-mint-soft text-aether-forest-deep",
  fair: "bg-aether-stone-high text-aether-text-muted",
  poor: "bg-aether-overdue-bg text-aether-overdue",
  needs_replacement: "bg-aether-overdue-bg text-aether-overdue",
};

const CONDITION_LABELS: Record<string, string> = {
  new: "New",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  needs_replacement: "Needs replacement",
};

interface ConditionBadgeProps {
  readonly condition: InventoryCondition | null;
}

export function ConditionBadge({ condition }: ConditionBadgeProps) {
  if (!condition) return null;
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium tracking-[0.02em] ${CONDITION_STYLES[condition] ?? ""}`}
    >
      {CONDITION_LABELS[condition] ?? condition}
    </span>
  );
}
```

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(app\)/inventory/
git commit -m "feat: CategoryIcon and ConditionBadge components for inventory"
```

---

### Task 6: Inventory list page + item row

**Files:**
- Create: `apps/web/src/app/(app)/inventory/page.tsx`
- Create: `apps/web/src/app/(app)/inventory/_components/inventory-row.tsx`

- [ ] **Step 1: Create the inventory row component**

Create `apps/web/src/app/(app)/inventory/_components/inventory-row.tsx`:

```typescript
import type { InventoryItem } from "@honeydew/core";
import Link from "next/link";
import { CategoryIcon } from "./category-icon";
import { ConditionBadge } from "./condition-badge";

interface InventoryRowProps {
  readonly item: InventoryItem;
}

export function InventoryRow({ item }: InventoryRowProps) {
  const subtitle = [item.manufacturer, item.modelNumber].filter(Boolean).join(" · ");

  return (
    <Link
      href={`/inventory/${item.id}`}
      className="flex items-center gap-3 py-4 first:pt-5 last:pb-5 transition-colors hover:bg-aether-linen/30"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-aether-stone text-aether-text-muted">
        <CategoryIcon category={item.category} className="h-4 w-4" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate font-normal text-aether-text">{item.name}</p>
        {subtitle && (
          <p className="truncate text-xs font-light text-aether-text-muted">{subtitle}</p>
        )}
      </div>

      <ConditionBadge condition={item.condition} />
    </Link>
  );
}
```

- [ ] **Step 2: Create the inventory list page**

Create `apps/web/src/app/(app)/inventory/page.tsx`:

```typescript
"use client";

import { useInventoryItems } from "@/lib/db";
import { AddItemSheet } from "./_components/add-item-sheet";
import { InventoryRow } from "./_components/inventory-row";

export default function InventoryPage() {
  const { data: items } = useInventoryItems();

  // Group by location
  const groups = new Map<string, typeof items>();
  for (const item of items) {
    const key = item.location?.trim() || "Ungrouped";
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }

  // Sort groups alphabetically, but "Ungrouped" last
  const sortedGroups = [...groups.entries()].sort(([a], [b]) => {
    if (a === "Ungrouped") return 1;
    if (b === "Ungrouped") return -1;
    return a.localeCompare(b);
  });

  return (
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">Inventory</h1>
          <p className="mt-1 text-sm font-light text-aether-text-muted">
            {items.length === 0
              ? "Nothing tracked yet"
              : `${items.length} ${items.length === 1 ? "item" : "items"} in the home`}
          </p>
        </div>
        <AddItemSheet />
      </div>

      {items.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-aether-text tracking-[-0.02em]">
            Nothing tracked yet.
          </p>
          <p className="max-w-sm text-sm font-light text-aether-text-muted">
            The water heater, the furnace, the fridge — start with whatever's most important.
          </p>
        </div>
      )}

      {sortedGroups.map(([location, groupItems]) => (
        <section key={location} className="mb-8">
          <h2 className="mb-3 text-sm font-normal text-aether-text">{location}</h2>
          <div className="rounded-2xl bg-card px-5 whisper-lift">
            {groupItems.map((item) => (
              <InventoryRow key={item.id} item={item} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
```

Note: This references `AddItemSheet` which doesn't exist yet. Create a placeholder or implement Task 7 before running.

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

May fail due to missing `AddItemSheet` — that's expected and fixed in the next task.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(app\)/inventory/
git commit -m "feat: inventory list page with location-grouped rows"
```

---

### Task 7: Add inventory item sheet

**Files:**
- Create: `apps/web/src/app/(app)/inventory/_components/add-item-sheet.tsx`

- [ ] **Step 1: Create the add item sheet**

Create `apps/web/src/app/(app)/inventory/_components/add-item-sheet.tsx`:

```typescript
"use client";

import type { InventoryCategory, InventoryCondition } from "@honeydew/core";
import { INVENTORY_CATEGORIES, INVENTORY_CONDITIONS } from "@honeydew/core";
import {
  Button,
  cn,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@honeydew/ui";
import { ChevronDown, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDb, useInventoryItems } from "@/lib/db";

const ghostInputClass =
  "w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text placeholder:text-aether-text-muted focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors";

const CATEGORY_LABELS: Record<string, string> = {
  hvac: "HVAC",
  plumbing: "Plumbing",
  electrical: "Electrical",
  roofing: "Roofing",
  appliance: "Appliance",
  fixture: "Fixture",
  structural: "Structural",
  exterior: "Exterior",
  safety: "Safety",
  other: "Other",
};

const CONDITION_LABELS: Record<string, string> = {
  new: "New",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  needs_replacement: "Needs replacement",
};

export function AddItemSheet() {
  const { homeId } = useDb();
  const { collection } = useInventoryItems();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [showMore, setShowMore] = useState(false);

  // Fields
  const [name, setName] = useState("");
  const [category, setCategory] = useState<InventoryCategory | null>(null);
  const [location, setLocation] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [modelNumber, setModelNumber] = useState("");
  // "More details" fields
  const [serialNumber, setSerialNumber] = useState("");
  const [installDate, setInstallDate] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [warrantyExpiry, setWarrantyExpiry] = useState("");
  const [condition, setCondition] = useState<InventoryCondition | null>(null);
  const [color, setColor] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [notes, setNotes] = useState("");

  function reset() {
    setName("");
    setCategory(null);
    setLocation("");
    setManufacturer("");
    setModelNumber("");
    setSerialNumber("");
    setInstallDate("");
    setPurchasePrice("");
    setWarrantyExpiry("");
    setCondition(null);
    setColor("");
    setDimensions("");
    setNotes("");
    setShowMore(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const now = new Date();
    const id = crypto.randomUUID();
    const priceInCents = purchasePrice ? Math.round(Number.parseFloat(purchasePrice) * 100) : null;

    collection.insert({
      id,
      homeId,
      name: name.trim(),
      category,
      location: location.trim() || null,
      manufacturer: manufacturer.trim() || null,
      modelNumber: modelNumber.trim() || null,
      serialNumber: serialNumber.trim() || null,
      installDate: installDate ? new Date(installDate) : null,
      purchasePrice: priceInCents,
      warrantyExpiresAt: warrantyExpiry ? new Date(warrantyExpiry) : null,
      condition,
      color: color.trim() || null,
      dimensions: dimensions.trim() || null,
      notes: notes.trim() || null,
      createdAt: now,
      updatedAt: now,
    });

    reset();
    setOpen(false);
    router.push(`/inventory/${id}`);
  }

  return (
    <Sheet open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <SheetTrigger asChild>
        <Button variant="anchor" size="pill-sm">
          <Plus className="h-4 w-4" />
          Add an item
        </Button>
      </SheetTrigger>

      <SheetContent>
        <SheetHeader>
          <SheetTitle>Add an item</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-6">
          {/* Name (required) */}
          <div className="flex flex-col gap-2">
            <label htmlFor="inv-name" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
              What is it
            </label>
            <input
              id="inv-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Kitchen refrigerator"
              className={ghostInputClass}
              required
            />
          </div>

          {/* Category pills */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">Category</span>
            <div className="flex flex-wrap gap-2">
              {INVENTORY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(category === cat ? null : cat)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs transition-colors",
                    category === cat
                      ? "bg-aether-mint-soft text-aether-forest-deep"
                      : "bg-aether-stone-high text-aether-text hover:bg-aether-stone",
                  )}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          {/* Quick fields */}
          <div className="flex flex-col gap-2">
            <label htmlFor="inv-location" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
              Location
            </label>
            <input
              id="inv-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Kitchen"
              className={ghostInputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label htmlFor="inv-mfg" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
                Manufacturer
              </label>
              <input
                id="inv-mfg"
                type="text"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                placeholder="e.g. Samsung"
                className={ghostInputClass}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="inv-model" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
                Model
              </label>
              <input
                id="inv-model"
                type="text"
                value={modelNumber}
                onChange={(e) => setModelNumber(e.target.value)}
                placeholder="e.g. RF28T5001SR"
                className={ghostInputClass}
              />
            </div>
          </div>

          {/* More details toggle */}
          <button
            type="button"
            onClick={() => setShowMore(!showMore)}
            className="flex items-center gap-1.5 text-xs font-light text-aether-text-muted hover:text-aether-forest transition-colors"
          >
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showMore && "rotate-180")} />
            {showMore ? "Fewer details" : "More details"}
          </button>

          {showMore && (
            <div className="flex flex-col gap-5 border-t border-aether-outline/20 pt-5">
              <div className="flex flex-col gap-2">
                <label htmlFor="inv-serial" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
                  Serial number
                </label>
                <input id="inv-serial" type="text" value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} className={ghostInputClass} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <label htmlFor="inv-install" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">Install date</label>
                  <input id="inv-install" type="date" value={installDate} onChange={(e) => setInstallDate(e.target.value)} className={ghostInputClass} />
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="inv-warranty" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">Warranty expires</label>
                  <input id="inv-warranty" type="date" value={warrantyExpiry} onChange={(e) => setWarrantyExpiry(e.target.value)} className={ghostInputClass} />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="inv-price" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">Purchase price</label>
                <input id="inv-price" type="number" step="0.01" min="0" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} placeholder="0.00" className={ghostInputClass} />
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">Condition</span>
                <div className="flex flex-wrap gap-2">
                  {INVENTORY_CONDITIONS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCondition(condition === c ? null : c)}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-xs transition-colors",
                        condition === c
                          ? "bg-aether-mint-soft text-aether-forest-deep"
                          : "bg-aether-stone-high text-aether-text hover:bg-aether-stone",
                      )}
                    >
                      {CONDITION_LABELS[c]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <label htmlFor="inv-color" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">Color</label>
                  <input id="inv-color" type="text" value={color} onChange={(e) => setColor(e.target.value)} placeholder="e.g. Stainless steel" className={ghostInputClass} />
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="inv-dims" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">Dimensions</label>
                  <input id="inv-dims" type="text" value={dimensions} onChange={(e) => setDimensions(e.target.value)} placeholder='e.g. 36"W x 70"H' className={ghostInputClass} />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="inv-notes" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">Notes</label>
                <textarea id="inv-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything worth remembering." rows={2} className={cn(ghostInputClass, "resize-none")} />
              </div>
            </div>
          )}

          {/* Submit */}
          <div className="flex gap-3 pt-2">
            <Button type="submit" variant="anchor" size="pill" disabled={!name.trim()} className="flex-1">
              Add it
            </Button>
            <Button type="button" variant="whisper" size="pill" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(app\)/inventory/
git commit -m "feat: add inventory item sheet with expandable details"
```

---

### Task 8: Inventory detail page

**Files:**
- Create: `apps/web/src/app/(app)/inventory/[id]/page.tsx`

- [ ] **Step 1: Create the full detail page**

Create `apps/web/src/app/(app)/inventory/[id]/page.tsx`:

```typescript
"use client";

import type { ContractorLink, DocumentLink, InventoryCategory, InventoryCondition } from "@honeydew/core";
import { INVENTORY_CATEGORIES, INVENTORY_CONDITIONS } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AttachCombobox } from "@/components/attach-combobox";
import { EditableField } from "@/components/editable-field";
import {
  useContractorLinks,
  useContractors,
  useDb,
  useDocumentLinks,
  useInventoryItems,
  useMaintenanceItems,
} from "@/lib/db";
import { CategoryIcon } from "../_components/category-icon";
import { ConditionBadge } from "../_components/condition-badge";

type DocumentRecord = { id: string; name: string; mimeType: string; createdAt: string | Date };

const CATEGORY_LABELS: Record<string, string> = {
  hvac: "HVAC", plumbing: "Plumbing", electrical: "Electrical", roofing: "Roofing",
  appliance: "Appliance", fixture: "Fixture", structural: "Structural", exterior: "Exterior",
  safety: "Safety", other: "Other",
};

export default function InventoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { homeId } = useDb();
  const { data: items, collection } = useInventoryItems();
  const { data: maintenanceItems } = useMaintenanceItems();
  const { data: allDocLinks, collection: docLinksCollection } = useDocumentLinks();
  const { data: allContractorLinks, collection: contractorLinksCollection } = useContractorLinks();
  const { data: contractors } = useContractors();

  const { data: allDocs = [] } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
  });

  const item = items.find((i) => i.id === id);
  if (!item) {
    return (
      <div className="mx-auto max-w-3xl p-6 md:p-8">
        <Link href="/inventory" className="text-sm font-light text-aether-text-muted hover:text-aether-forest">
          ← Inventory
        </Link>
        <p className="mt-8 text-center text-aether-text-muted">Item not found.</p>
      </div>
    );
  }

  function update(changes: Partial<typeof item>) {
    if (!item) return;
    collection.update(item.id, (draft) => {
      Object.assign(draft, changes, { updatedAt: new Date() });
    });
  }

  function handleDelete() {
    if (!item) return;
    collection.delete(item.id);
    router.push("/inventory");
  }

  // Linked entities
  const linkedMaintenance = maintenanceItems.filter((m) => m.inventoryItemId === item.id);
  const docLinks = allDocLinks.filter((l) => l.entityType === "inventory_item" && l.entityId === item.id);
  const linkedDocIds = new Set(docLinks.map((l) => l.documentId));
  const docComboboxItems = allDocs.filter((d) => !linkedDocIds.has(d.id)).map((d) => ({ id: d.id, label: d.name }));
  const contractorLinks = allContractorLinks.filter((l) => l.entityType === "inventory_item" && l.entityId === item.id);
  const linkedContractorIds = new Set(contractorLinks.map((l) => l.contractorId));
  const contractorComboboxItems = contractors.filter((c) => !linkedContractorIds.has(c.id)).map((c) => ({ id: c.id, label: c.name }));

  function handleAttachDoc(documentId: string) {
    docLinksCollection.insert({
      id: crypto.randomUUID(),
      documentId,
      entityType: "inventory_item",
      entityId: item.id,
      homeId,
      createdAt: new Date(),
    } satisfies DocumentLink);
  }

  function handleUnlinkDoc(linkId: string) { docLinksCollection.delete(linkId); }

  function handleAttachContractor(contractorId: string) {
    contractorLinksCollection.insert({
      id: crypto.randomUUID(),
      contractorId,
      entityType: "inventory_item",
      entityId: item.id,
      homeId,
      createdAt: new Date(),
    } satisfies ContractorLink);
  }

  function handleUnlinkContractor(linkId: string) { contractorLinksCollection.delete(linkId); }

  // Warranty status
  const warrantyLabel = (() => {
    if (!item.warrantyExpiresAt) return null;
    const days = Math.round((item.warrantyExpiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (days < 0) return `Expired ${Math.abs(days)}d ago`;
    if (days === 0) return "Expires today";
    return `Expires in ${days}d`;
  })();

  const priceFormatted = item.purchasePrice != null
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(item.purchasePrice / 100)
    : null;

  return (
    <div className="mx-auto max-w-3xl p-6 md:p-8">
      {/* Back */}
      <Link href="/inventory" className="text-sm font-light text-aether-text-muted hover:text-aether-forest transition-colors">
        ← Inventory
      </Link>

      {/* Header */}
      <div className="mt-6 mb-10">
        <EditableField
          value={item.name}
          onSave={(v) => { if (v.trim()) update({ name: v.trim() }); }}
          placeholder="Item name"
          className="text-3xl font-light tracking-[-0.02em] text-aether-text"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {/* Category pills */}
          {INVENTORY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => update({ category: item.category === cat ? null : cat })}
              className={cn(
                "rounded-full px-2.5 py-1 text-[10px] font-medium tracking-[0.02em] transition-colors",
                item.category === cat
                  ? "bg-aether-mint-soft text-aether-forest-deep"
                  : "bg-aether-stone-high/50 text-aether-text-muted hover:bg-aether-stone-high",
              )}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}

          <span className="mx-1 text-aether-outline">|</span>

          <ConditionBadge condition={item.condition} />
          {/* Condition selector */}
          {INVENTORY_CONDITIONS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => update({ condition: item.condition === c ? null : c })}
              className={cn(
                "rounded-full px-2.5 py-1 text-[10px] font-medium tracking-[0.02em] transition-colors",
                item.condition === c
                  ? "ring-1 ring-aether-mint"
                  : "opacity-0 hover:opacity-100 bg-aether-stone-high/30 text-aether-text-muted",
              )}
            >
              {c === "needs_replacement" ? "Replace" : c.charAt(0).toUpperCase() + c.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Two-column grid */}
      <div className="grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2">
        {/* Left: Identity */}
        <section>
          <h2 className="mb-4 text-xs font-medium text-aether-text-muted tracking-[0.02em]">Details</h2>
          <div className="space-y-4">
            <Field label="Location" value={item.location} onSave={(v) => update({ location: v || null })} placeholder="e.g. Kitchen" />
            <Field label="Manufacturer" value={item.manufacturer} onSave={(v) => update({ manufacturer: v || null })} placeholder="e.g. Samsung" />
            <Field label="Model" value={item.modelNumber} onSave={(v) => update({ modelNumber: v || null })} placeholder="e.g. RF28T5001SR" />
            <Field label="Serial" value={item.serialNumber} onSave={(v) => update({ serialNumber: v || null })} placeholder="For warranty claims" />
            <Field label="Color" value={item.color} onSave={(v) => update({ color: v || null })} placeholder="e.g. Stainless steel" />
            <Field label="Dimensions" value={item.dimensions} onSave={(v) => update({ dimensions: v || null })} placeholder='e.g. 36"W x 70"H x 29"D' />
          </div>
        </section>

        {/* Right: Dates & value */}
        <section>
          <h2 className="mb-4 text-xs font-medium text-aether-text-muted tracking-[0.02em]">Dates & value</h2>
          <div className="space-y-4">
            <Field
              label="Installed"
              value={item.installDate ? item.installDate.toISOString().slice(0, 10) : null}
              onSave={(v) => update({ installDate: v ? new Date(v) : null })}
              type="date"
            />
            <div>
              <Field
                label="Warranty expires"
                value={item.warrantyExpiresAt ? item.warrantyExpiresAt.toISOString().slice(0, 10) : null}
                onSave={(v) => update({ warrantyExpiresAt: v ? new Date(v) : null })}
                type="date"
              />
              {warrantyLabel && (
                <p className={cn(
                  "mt-1 text-xs font-light",
                  warrantyLabel.startsWith("Expired") ? "text-aether-overdue" : "text-aether-text-muted",
                )}>
                  {warrantyLabel}
                </p>
              )}
            </div>
            <div>
              <span className="text-xs font-light text-aether-text-muted">Purchase price</span>
              <EditableField
                value={item.purchasePrice != null ? (item.purchasePrice / 100).toFixed(2) : null}
                onSave={(v) => {
                  const parsed = v ? Math.round(Number.parseFloat(v) * 100) : null;
                  update({ purchasePrice: parsed && !Number.isNaN(parsed) ? parsed : null });
                }}
                placeholder="0.00"
                className="text-sm"
              />
              {priceFormatted && (
                <p className="text-xs font-light text-aether-text-muted">{priceFormatted}</p>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Full-width sections below */}
      <div className="mt-12 space-y-10">
        {/* Maintenance */}
        <section>
          <h2 className="mb-4 text-xs font-medium text-aether-text-muted tracking-[0.02em]">Maintenance schedules</h2>
          {linkedMaintenance.length === 0 ? (
            <p className="text-sm font-light text-aether-text-muted">No maintenance scheduled for this item.</p>
          ) : (
            <div className="rounded-2xl bg-card px-5 whisper-lift">
              {linkedMaintenance.map((m) => (
                <Link
                  key={m.id}
                  href="/maintenance"
                  className="flex items-center gap-3 py-4 first:pt-5 last:pb-5 text-sm"
                >
                  <span className="font-normal text-aether-text">{m.title}</span>
                  {m.nextDueAt && (
                    <span className="text-xs font-light text-aether-text-muted">
                      {m.nextDueAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Documents */}
        <section>
          <h2 className="mb-4 text-xs font-medium text-aether-text-muted tracking-[0.02em]">Documents</h2>
          {docLinks.length === 0 ? (
            <p className="text-sm font-light text-aether-text-muted">Nothing attached yet.</p>
          ) : (
            <ul className="space-y-2">
              {docLinks.map((link) => {
                const doc = allDocs.find((d) => d.id === link.documentId);
                if (!doc) return null;
                return (
                  <li key={link.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm text-aether-text">{doc.name}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      <a href={`/api/documents/${doc.id}`} target="_blank" rel="noopener noreferrer" className="text-aether-text-muted hover:text-aether-forest" aria-label="Open document">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button type="button" onClick={() => handleUnlinkDoc(link.id)} className="text-aether-text-muted hover:text-destructive transition-colors" aria-label="Remove document">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-3">
            <AttachCombobox items={docComboboxItems} onSelect={handleAttachDoc} placeholder="Search documents..." triggerLabel="Attach document" />
          </div>
        </section>

        {/* Contractors */}
        <section>
          <h2 className="mb-4 text-xs font-medium text-aether-text-muted tracking-[0.02em]">Contractors</h2>
          {contractorLinks.length === 0 ? (
            <p className="text-sm font-light text-aether-text-muted">Nobody linked yet.</p>
          ) : (
            <ul className="space-y-2">
              {contractorLinks.map((link) => {
                const contractor = contractors.find((c) => c.id === link.contractorId);
                if (!contractor) return null;
                return (
                  <li key={link.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm text-aether-text">{contractor.name}</span>
                    <button type="button" onClick={() => handleUnlinkContractor(link.id)} className="text-aether-text-muted hover:text-destructive shrink-0 transition-colors" aria-label="Remove contractor">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-3">
            <AttachCombobox items={contractorComboboxItems} onSelect={handleAttachContractor} placeholder="Search contractors..." triggerLabel="Link contractor" />
          </div>
        </section>

        {/* Notes */}
        <section>
          <h2 className="mb-4 text-xs font-medium text-aether-text-muted tracking-[0.02em]">Notes</h2>
          <EditableField
            value={item.notes}
            onSave={(v) => update({ notes: v.trim() || null })}
            placeholder="Anything worth remembering."
            type="textarea"
          />
        </section>

        {/* Delete */}
        <div className="flex justify-end pt-4">
          <button
            type="button"
            onClick={handleDelete}
            className="flex items-center gap-1.5 text-sm font-light text-aether-text-muted transition-colors hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove this item
          </button>
        </div>
      </div>
    </div>
  );
}

// Reusable labeled field row
function Field({
  label,
  value,
  onSave,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string | null;
  onSave: (v: string) => void;
  placeholder?: string;
  type?: "text" | "date";
}) {
  return (
    <div className="flex items-center gap-4">
      <span className="w-24 shrink-0 text-xs font-light text-aether-text-muted">{label}</span>
      <EditableField
        value={value}
        onSave={onSave}
        placeholder={placeholder ?? `Add ${label.toLowerCase()}`}
        type={type}
        className="text-sm"
      />
    </div>
  );
}
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(app\)/inventory/\[id\]/
git commit -m "feat: inventory detail page — full encyclopedia entry with linked entities"
```

---

### Task 9: Maintenance integration

**Files:**
- Modify: `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx`
- Modify: `apps/web/src/app/(app)/maintenance/_components/add-item-sheet.tsx`

- [ ] **Step 1: Show linked inventory item in maintenance detail sheet**

In `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx`:

Add imports:
```typescript
import { useInventoryItems } from "@/lib/db";
import Link from "next/link";
import { CategoryIcon } from "@/app/(app)/inventory/_components/category-icon";
```

Inside the component, after the existing hook calls, add:
```typescript
const { data: inventoryItems } = useInventoryItems();
const linkedInventoryItem = item.inventoryItemId
  ? inventoryItems.find((i) => i.id === item.inventoryItemId)
  : null;
```

In the JSX, add just below `</SheetHeader>` (before the `<div className="mt-6 space-y-6">`):

```typescript
{linkedInventoryItem && (
  <Link
    href={`/inventory/${linkedInventoryItem.id}`}
    className="mt-4 flex items-center gap-3 rounded-2xl bg-aether-linen/50 px-4 py-3 transition-colors hover:bg-aether-linen"
    onClick={() => onOpenChange(false)}
  >
    <CategoryIcon category={linkedInventoryItem.category} className="h-4 w-4 text-aether-text-muted" />
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-normal text-aether-text">{linkedInventoryItem.name}</p>
      {linkedInventoryItem.manufacturer && (
        <p className="truncate text-xs font-light text-aether-text-muted">{linkedInventoryItem.manufacturer}</p>
      )}
    </div>
    <span className="text-xs font-light text-aether-text-muted">→</span>
  </Link>
)}
```

- [ ] **Step 2: Add "Linked to" combobox in add maintenance item sheet**

In `apps/web/src/app/(app)/maintenance/_components/add-item-sheet.tsx`:

Add import:
```typescript
import { useInventoryItems } from "@/lib/db";
```

Inside the component, add after the existing hook calls:
```typescript
const { data: inventoryItems } = useInventoryItems();
const [inventoryItemId, setInventoryItemId] = useState<string | null>(null);
```

Add `inventoryItemId` to the `collection.insert()` call in `handleSubmit`.

Reset `inventoryItemId` in the reset logic: add `setInventoryItemId(null)` after `setIntervalKey("Monthly")`.

Add a field in the form, before the submit buttons:
```typescript
<div className="flex flex-col gap-2">
  <label htmlFor="inv-link" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
    Linked to
  </label>
  <select
    id="inv-link"
    value={inventoryItemId ?? ""}
    onChange={(e) => setInventoryItemId(e.target.value || null)}
    className={ghostInputClass}
  >
    <option value="">No appliance (optional)</option>
    {inventoryItems.map((inv) => (
      <option key={inv.id} value={inv.id}>
        {inv.name}{inv.manufacturer ? ` — ${inv.manufacturer}` : ""}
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
git add apps/web/src/app/\(app\)/maintenance/
git commit -m "feat: maintenance ↔ inventory integration — linked item display + add combobox"
```

---

### Task 10: End-to-end verification

- [ ] **Step 1: Run full typecheck**

```bash
bun typecheck
```

Expected: 0 errors across all 6 packages.

- [ ] **Step 2: Run production build**

```bash
cd apps/web && bun run build
```

Expected: successful build with `/inventory` and `/inventory/[id]` routes listed.

- [ ] **Step 3: Manual smoke test**

Boot dev (`bun dev`), sign in, verify:
1. "Inventory" appears in sidebar between Maintenance and Plants
2. "Inventory" appears in mobile bottom nav
3. Navigate to `/inventory` — see empty state
4. Click "Add an item" — sheet opens with name, category pills, location, manufacturer, model
5. Toggle "More details" — see serial, dates, price, condition, color, dimensions, notes
6. Fill in name + category + location + manufacturer, submit
7. Redirects to `/inventory/[id]` — full detail page with all fields
8. Edit fields inline via click-to-edit
9. Toggle category and condition pills on the detail page
10. Back link "← Inventory" returns to list page
11. New item appears grouped under its location
12. Navigate to Maintenance → add a new maintenance item → "Linked to" dropdown shows inventory items
13. Link a maintenance item to the inventory item
14. View the inventory detail page — linked maintenance item appears in the "Maintenance schedules" section

- [ ] **Step 4: Commit any fixups**

```bash
git add -A && git commit -m "fix: address smoke test issues from inventory feature"
```

---

## Self-review

**Spec coverage:**
- ✅ inventoryItems table with all 16 columns
- ✅ maintenanceItems.inventoryItemId FK (SET NULL)
- ✅ documentLinks + contractorLinks entityType expansion
- ✅ Core types + enums
- ✅ Sync collection + provider + hook
- ✅ Nav updates (sidebar + mobile)
- ✅ Inventory list page grouped by location
- ✅ Inventory item row (icon, name, manufacturer·model, condition badge)
- ✅ Add item sheet with expandable "More details"
- ✅ Full detail page with two-column layout, all sections (identity, dates, maintenance, documents, contractors, notes, delete)
- ✅ Maintenance detail sheet shows linked inventory item
- ✅ Add maintenance sheet has "Linked to" combobox
- ✅ Voice copy matches spec

**Placeholder scan:** No TBDs, no TODOs, no "similar to Task N" references. All code blocks are complete.

**Type consistency:** `InventoryItem` type matches throughout. `inventoryItemId` is `string | null` in both the core type and sync serializer. Entity link types use `"inventory_item"` consistently.
