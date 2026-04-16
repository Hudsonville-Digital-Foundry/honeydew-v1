# Warranty Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Track multiple warranties per inventory item with expiry dates, providers, and linked documents. Surface expiring warranties on the dashboard and in the weekly email digest.

**Architecture:** New `warranties` table + sync collection. Drop `warrantyExpiresAt` from inventory items (clean removal via table recreation). Add a Warranties section to the inventory detail page with inline add/delete. Add a "Warranty watch" dashboard section reading from the warranties collection. Add an `expiringWarranties` field to the notifications Worker's digest.

**Tech Stack:** Drizzle ORM (SQLite/D1), TanStack DB collections, Next.js, Aether Mist design tokens

**Spec:** `docs/superpowers/specs/2026-04-16-warranty-tracking-design.md`

**No test suite exists.** Steps use `bun typecheck` for verification.

---

## File Structure

### New files

| File | Responsibility |
|---|---|
| `packages/db/src/schema/warranties.ts` | Drizzle schema for warranties table |
| `apps/web/src/lib/db/collections/warranties.ts` | Warranties sync collection |
| `apps/web/src/app/(app)/inventory/_components/warranty-section.tsx` | Warranty list + add form for detail page |

### Modified files

| File | Changes |
|---|---|
| `packages/core/src/types.ts` | Add Warranty type, remove warrantyExpiresAt from InventoryItem |
| `packages/db/src/schema/inventory.ts` | Drop warrantyExpiresAt column |
| `packages/db/src/schema/index.ts` | Export warranties schema |
| `packages/db/migrations/0006_*.sql` | Generated migration |
| `apps/web/src/lib/db/collections/inventory.ts` | Remove warrantyExpiresAt from serialize/deserialize |
| `apps/web/src/lib/db/provider.tsx` | Register warranties collection |
| `apps/web/src/lib/db/hooks.ts` | Add useWarranties hook |
| `apps/web/src/lib/db/index.ts` | Export warranties collection + hook |
| `apps/web/src/app/(app)/inventory/[id]/page.tsx` | Replace warranty field with WarrantySection |
| `apps/web/src/app/(app)/inventory/_components/add-item-sheet.tsx` | Remove warranty expiry field |
| `apps/web/src/app/(app)/inventory/_components/inventory-row.tsx` | Add warranty indicator icon |
| `apps/web/src/app/(app)/dashboard/page.tsx` | Add "Warranty watch" section |
| `apps/notifications/src/types.ts` | Add expiringWarranties to HomeDigest |
| `apps/notifications/src/digest.ts` | Query expiring warranties |
| `apps/notifications/src/email.ts` | Add Warranties section to email template |

---

### Task 1: Core type + schema + migration

**Files:**
- Modify: `packages/core/src/types.ts`
- Create: `packages/db/src/schema/warranties.ts`
- Modify: `packages/db/src/schema/index.ts`
- Modify: `packages/db/src/schema/inventory.ts`
- Generate: `packages/db/migrations/0006_*.sql`

- [ ] **Step 1: Update core types**

In `packages/core/src/types.ts`:

Remove `warrantyExpiresAt: Date | null;` from the `InventoryItem` interface.

Add after the Room interface:

```typescript
// ─── Warranties ─────────────────────────────────────────────────────────────

export interface Warranty {
  id: string;
  inventoryItemId: string;
  homeId: string;
  name: string;
  provider: string | null;
  expiresAt: Date;
  documentId: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}
```

- [ ] **Step 2: Create warranties Drizzle schema**

Create `packages/db/src/schema/warranties.ts`:

```typescript
import { relations } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { documents } from "./documents";
import { homes } from "./homes";
import { inventoryItems } from "./inventory";

export const warranties = sqliteTable("warranties", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  inventoryItemId: text("inventory_item_id")
    .notNull()
    .references(() => inventoryItems.id, { onDelete: "cascade" }),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  provider: text("provider"),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  documentId: text("document_id").references(() => documents.id, {
    onDelete: "set null",
  }),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const warrantiesRelations = relations(warranties, ({ one }) => ({
  inventoryItem: one(inventoryItems, {
    fields: [warranties.inventoryItemId],
    references: [inventoryItems.id],
  }),
  home: one(homes, { fields: [warranties.homeId], references: [homes.id] }),
  document: one(documents, { fields: [warranties.documentId], references: [documents.id] }),
}));
```

- [ ] **Step 3: Export from schema index**

In `packages/db/src/schema/index.ts`, add: `export * from "./warranties";`

- [ ] **Step 4: Drop warrantyExpiresAt from inventory schema**

In `packages/db/src/schema/inventory.ts`, remove the line:
```typescript
warrantyExpiresAt: integer("warranty_expires_at", { mode: "timestamp" }),
```

- [ ] **Step 5: Generate migration**

```bash
cd packages/db && bun db:generate
```

This will produce a migration with CREATE TABLE warranties + a table recreation for inventory_items (SQLite column drop requires recreation). Review it.

- [ ] **Step 6: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add packages/core/src/types.ts packages/db/src/schema/ packages/db/migrations/
git commit -m "feat: add warranties table, drop warrantyExpiresAt from inventory + migration"
```

---

### Task 2: Sync collection + provider + remove from inventory serializer

**Files:**
- Create: `apps/web/src/lib/db/collections/warranties.ts`
- Modify: `apps/web/src/lib/db/collections/inventory.ts`
- Modify: `apps/web/src/lib/db/provider.tsx`
- Modify: `apps/web/src/lib/db/hooks.ts`
- Modify: `apps/web/src/lib/db/index.ts`

- [ ] **Step 1: Create warranties sync collection**

Create `apps/web/src/lib/db/collections/warranties.ts`:

```typescript
import type { Warranty } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTs, fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): Warranty {
  return {
    id: row.id as string,
    inventoryItemId: row.inventoryItemId as string,
    homeId: row.homeId as string,
    name: row.name as string,
    provider: (row.provider as string | null) ?? null,
    expiresAt: fromTsRequired(row.expiresAt),
    documentId: (row.documentId as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    createdAt: fromTsRequired(row.createdAt),
    updatedAt: fromTsRequired(row.updatedAt),
  };
}

function serialize(item: Partial<Warranty>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (item.id !== undefined) out.id = item.id;
  if (item.inventoryItemId !== undefined) out.inventoryItemId = item.inventoryItemId;
  if (item.homeId !== undefined) out.homeId = item.homeId;
  if (item.name !== undefined) out.name = item.name;
  if (item.provider !== undefined) out.provider = item.provider ?? null;
  if (item.expiresAt !== undefined) out.expiresAt = toTs(item.expiresAt);
  if (item.documentId !== undefined) out.documentId = item.documentId ?? null;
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

export function createWarrantiesCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "warranties", type, rowId, data);

  return createCollection<Warranty, string>({
    id: `warranties:${homeId}`,
    getKey: (item) => item.id,
    sync: createSyncAdapter<Warranty, string>({
      table: "warranties",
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

export type WarrantiesCollection = ReturnType<typeof createWarrantiesCollection>;
```

- [ ] **Step 2: Remove warrantyExpiresAt from inventory serializer**

In `apps/web/src/lib/db/collections/inventory.ts`:
- Remove `warrantyExpiresAt: fromTs(row.warrantyExpiresAt),` from deserialize
- Remove `if (item.warrantyExpiresAt !== undefined) out.warrantyExpiresAt = toTs(item.warrantyExpiresAt);` from serialize

- [ ] **Step 3: Register in provider + hook + exports**

In `apps/web/src/lib/db/provider.tsx`:
- Import `{ type WarrantiesCollection, createWarrantiesCollection } from "./collections/warranties"`
- Add `warranties: WarrantiesCollection` to DbCollections
- Add `warranties: createWarrantiesCollection(opts)` in useState

In `apps/web/src/lib/db/hooks.ts`:
- Add `Warranty` to @honeydew/core import
- Add `useWarranties` hook following the standard pattern

In `apps/web/src/lib/db/index.ts`: add exports.

- [ ] **Step 4: Run typecheck**

```bash
bun typecheck
```

Expected: errors in inventory UI files referencing warrantyExpiresAt. Fixed in next tasks.

- [ ] **Step 5: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/lib/db/
git commit -m "feat: warranties sync collection, remove warrantyExpiresAt from inventory serializer"
```

---

### Task 3: Warranty section component + update inventory detail page

**Files:**
- Create: `apps/web/src/app/(app)/inventory/_components/warranty-section.tsx`
- Modify: `apps/web/src/app/(app)/inventory/[id]/page.tsx`

- [ ] **Step 1: Create WarrantySection component**

Create `apps/web/src/app/(app)/inventory/_components/warranty-section.tsx` — a `"use client"` component.

Props: `{ inventoryItemId: string }`

**Imports:**
```typescript
import type { Warranty } from "@honeydew/core";
import { Button, cn } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDb, useWarranties } from "@/lib/db";
```

**Behavior:**
- Reads `useWarranties()`, filters by `inventoryItemId`
- Shows list of warranties: name + provider + expiry label + linked document name (if set) + notes + delete
- Expiry label logic: >90d shows formatted date; 31-90d "Expires in {n}d"; ≤30d "Expires in {n}d" with overdue color; expired "Expired {n}d ago" with overdue color
- "Add a warranty" whisper button reveals inline form: name (required, ghost input), provider (optional), expires (required, date), document select (optional — populated from useQuery of /api/documents filtered to category "warranty"), notes (optional textarea)
- Insert via `collection.insert()`, delete via `collection.delete()`
- Empty state: "No warranties tracked. Add a manufacturer warranty, service plan, or extended coverage."

**Document select:** Use TanStack Query to fetch documents:
```typescript
const { data: allDocs = [] } = useQuery<{ id: string; name: string; category: string | null }[]>({
  queryKey: ["documents", homeId],
  queryFn: async () => { const res = await fetch(`/api/documents?homeId=${homeId}`); return res.json(); },
});
const warrantyDocs = allDocs.filter((d) => d.category === "warranty");
```

- [ ] **Step 2: Update inventory detail page**

In `apps/web/src/app/(app)/inventory/[id]/page.tsx`:

1. Remove all `warrantyExpiresAt` references:
   - Remove the `warrantyLabel` function
   - Remove the `warrantyInfo` variable
   - Remove the warranty expiry EditableField row and its contextual label in the Dates & value section

2. Import and render WarrantySection:
   ```typescript
   import { WarrantySection } from "../_components/warranty-section";
   ```
   Add `<WarrantySection inventoryItemId={item.id} />` in the full-width sections area, between "Dates & value" and "Maintenance schedules".

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/inventory/
git commit -m "feat: warranty section on inventory detail page with add/delete/document linking"
```

---

### Task 4: Remove warranty from add-item sheet + add inventory row indicator

**Files:**
- Modify: `apps/web/src/app/(app)/inventory/_components/add-item-sheet.tsx`
- Modify: `apps/web/src/app/(app)/inventory/_components/inventory-row.tsx`

- [ ] **Step 1: Remove warranty field from add-item sheet**

In `apps/web/src/app/(app)/inventory/_components/add-item-sheet.tsx`:

1. Remove `warrantyExpiresAt` from the fields state/object (find `warrantyExpiresAt: ""` and remove)
2. Remove the warranty date input in the "More details" section (search for "Warranty expires" or "inv-warranty" label/input)
3. Remove `warrantyExpiresAt` from the `collection.insert()` call
4. Remove from the reset function if present

- [ ] **Step 2: Add warranty indicator to inventory row**

In `apps/web/src/app/(app)/inventory/_components/inventory-row.tsx`:

Add imports:
```typescript
import { ShieldCheck } from "lucide-react";
import { useWarranties } from "@/lib/db";
```

Inside the component, add:
```typescript
const { data: warranties } = useWarranties();
const itemWarranties = warranties.filter((w) => w.inventoryItemId === item.id);
const now = new Date();
const ninetyDays = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
const hasExpiringWarranty = itemWarranties.some((w) => w.expiresAt <= ninetyDays);
const hasUrgentWarranty = itemWarranties.some((w) => w.expiresAt <= thirtyDays);
```

In the JSX, add before the `<ConditionBadge>`:
```tsx
{hasExpiringWarranty && (
  <ShieldCheck
    className={cn(
      "h-3.5 w-3.5 shrink-0",
      hasUrgentWarranty ? "text-aether-overdue" : "text-aether-due-soon",
    )}
    title="Warranty expiring soon"
  />
)}
```

Add `cn` to the `@honeydew/ui` import if not already there.

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/inventory/
git commit -m "feat: remove warranty from add sheet, add expiry indicator on inventory rows"
```

---

### Task 5: Dashboard "Warranty watch" section

**Files:**
- Modify: `apps/web/src/app/(app)/dashboard/page.tsx`

- [ ] **Step 1: Add Warranty watch section to dashboard**

In `apps/web/src/app/(app)/dashboard/page.tsx`:

Add imports:
```typescript
import { ShieldCheck } from "lucide-react";
import { useWarranties } from "@/lib/db";
```

(Add `useWarranties` to the existing `@/lib/db` import, add `ShieldCheck` to the existing lucide import.)

Inside the component, add after the existing data hooks:
```typescript
const { data: warranties } = useWarranties();
const { data: inventoryItems } = useInventoryItems();
```

(Add `useInventoryItems` to the `@/lib/db` import.)

Compute expiring warranties:
```typescript
const ninetyDaysFromNow = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
const inventoryNameMap = new Map(inventoryItems.map((i) => [i.id, i.name]));

const warrantyWatch = warranties
  .filter((w) => w.expiresAt <= ninetyDaysFromNow && w.expiresAt >= thirtyDaysAgo)
  .sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime())
  .slice(0, 5);
```

Add a "Warranty watch" section in the JSX, after the open tasks section and before the activity feed:

```tsx
{warrantyWatch.length > 0 && (
  <Section
    icon={<ShieldCheck className="h-4 w-4 text-aether-text-muted" />}
    title="Warranty watch"
    href="/inventory"
  >
    {warrantyWatch.map((w) => {
      const daysUntil = Math.round((w.expiresAt.getTime() - now.getTime()) / 86400000);
      const isExpired = daysUntil < 0;
      const isUrgent = daysUntil >= 0 && daysUntil <= 30;
      const itemName = inventoryNameMap.get(w.inventoryItemId) ?? "Unknown item";
      const label = isExpired
        ? `Expired ${Math.abs(daysUntil)}d ago`
        : daysUntil <= 90
          ? `Expires in ${daysUntil}d`
          : w.expiresAt.toLocaleDateString("en-US", { month: "short", year: "numeric" });

      return (
        <div key={w.id} className="flex items-center gap-3 py-3 first:pt-4 last:pb-4">
          <ShieldCheck
            className={cn(
              "h-3.5 w-3.5 shrink-0",
              isExpired || isUrgent ? "text-aether-overdue" : "text-aether-text-muted",
            )}
          />
          <span className="min-w-0 flex-1 truncate text-sm font-light text-aether-text-muted">
            {itemName} — {w.name}
          </span>
          <span
            className={cn(
              "shrink-0 text-xs font-light",
              isExpired || isUrgent ? "text-aether-overdue" : "text-aether-text-muted",
            )}
          >
            {label}
          </span>
        </div>
      );
    })}
  </Section>
)}
```

Also update the `hasAnything` check to include warrantyWatch:
```typescript
const hasAnything =
  overdueItems.length > 0 || upcomingItems.length > 0 || openTasks.length > 0 || warrantyWatch.length > 0;
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/dashboard/page.tsx
git commit -m "feat: Warranty watch section on dashboard — expiring within 90d"
```

---

### Task 6: Notifications Worker warranty digest

**Files:**
- Modify: `apps/notifications/src/types.ts`
- Modify: `apps/notifications/src/digest.ts`
- Modify: `apps/notifications/src/email.ts`

- [ ] **Step 1: Add expiringWarranties to HomeDigest type**

In `apps/notifications/src/types.ts`, add to the `HomeDigest` type:

```typescript
expiringWarranties: { itemName: string; warrantyName: string; daysUntil: number }[];
```

- [ ] **Step 2: Query expiring warranties in digest builder**

In `apps/notifications/src/digest.ts`:

Add import: `import { warranties } from "@honeydew/db";`
(Also add `inventoryItems` to the existing import if not already there.)

Inside `buildHomeDigest`, add after the stats queries:

```typescript
// Expiring warranties (next 90 days + expired last 30 days)
const ninetyDaysFromNow = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

const warrantyRows = await db
  .select({
    warrantyName: warranties.name,
    expiresAt: warranties.expiresAt,
    itemName: inventoryItems.name,
  })
  .from(warranties)
  .innerJoin(inventoryItems, eq(warranties.inventoryItemId, inventoryItems.id))
  .where(
    and(
      eq(warranties.homeId, home.id),
      gte(warranties.expiresAt, thirtyDaysAgo),
      lte(warranties.expiresAt, ninetyDaysFromNow),
    ),
  )
  .orderBy(warranties.expiresAt);

const expiringWarranties = warrantyRows.map((w) => ({
  itemName: w.itemName,
  warrantyName: w.warrantyName,
  daysUntil: Math.round(((w.expiresAt as Date).getTime() - now.getTime()) / 86400000),
}));
```

Add `expiringWarranties` to the returned HomeDigest object.

Update the skip condition to also check `expiringWarranties.length === 0`.

- [ ] **Step 3: Add Warranties section to email template**

In `apps/notifications/src/email.ts`:

In `buildDigestHtml`, add after the recentCompletions section and before the stats:

```typescript
// Warranties
if (digest.expiringWarranties.length > 0) {
  const items = digest.expiringWarranties
    .map((w) => {
      const label = w.daysUntil < 0
        ? `expired ${Math.abs(w.daysUntil)}d ago`
        : `expires in ${w.daysUntil}d`;
      const color = w.daysUntil <= 30 ? COLOR_OVERDUE : COLOR_MUTED;
      return `<tr><td style="padding:8px 0;color:${COLOR_TEXT};font-size:14px;">${escapeHtml(w.itemName)} — ${escapeHtml(w.warrantyName)}</td><td style="padding:8px 0;text-align:right;color:${color};font-size:13px;">${label}</td></tr>`;
    })
    .join("");
  sections.push(sectionBlock("Warranties", items, COLOR_FOREST));
}
```

- [ ] **Step 4: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 5: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/notifications/src/
git commit -m "feat: expiring warranties in weekly email digest"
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

1. Navigate to Inventory → open an item's detail page
2. "Warranties" section visible (empty state shown)
3. Click "Add a warranty" → fill name "Manufacturer warranty", provider "Samsung", expiry 60 days from now
4. Warranty appears in the list with "Expires in 60d"
5. Add a second warranty "Best Buy Plan" expiring in 25 days
6. Second shows with overdue coloring ("Expires in 25d")
7. Navigate back to inventory list → item row shows ShieldCheck icon
8. Navigate to Dashboard → "Warranty watch" section visible with both warranties
9. Delete one warranty from the detail page → removed from all views

- [ ] **Step 4: Commit fixups**

```bash
git add -A && git commit -m "fix: address smoke test issues from warranty tracking"
```

---

## Self-review

**Spec coverage:**
- ✅ warranties table (id, inventoryItemId, homeId, name, provider, expiresAt, documentId, notes, timestamps)
- ✅ Warranty core type
- ✅ Drop warrantyExpiresAt from InventoryItem type + schema
- ✅ Warranties sync collection (insert, update, delete)
- ✅ Inventory detail page: Warranties section with add/delete/document linking
- ✅ Inventory add sheet: warranty field removed
- ✅ Inventory row: ShieldCheck indicator for expiring warranties
- ✅ Dashboard: Warranty watch section
- ✅ Notifications Worker: expiringWarranties in digest type, query, and email template
- ✅ Voice matches spec

**Placeholder scan:** Clean. All code complete.

**Type consistency:** `Warranty` type matches schema. `expiringWarranties` array shape matches between types.ts, digest.ts builder, and email.ts renderer. `warrantyExpiresAt` removed from all three layers (core type, schema, serializer).
