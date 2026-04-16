# Maintenance History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire up the existing `maintenanceCompletions` table as a synced, permanent maintenance history with cost tracking and contractor links. Surface as per-item history in the detail sheet and a global timeline page.

**Architecture:** Enrich the `maintenanceCompletions` schema with `homeId`, `cost`, and `contractorId` columns. Create a new sync collection following the established pattern. Add `userId` to the DbProvider context so components can stamp completions with who did them. The completion flow in `maintenance-item-row.tsx` now inserts a completion record alongside the existing item update. History is shown in the maintenance detail sheet and a dedicated `/maintenance/history` timeline page.

**Tech Stack:** Drizzle ORM (SQLite/D1), @honeydew/core types, TanStack DB collections, Next.js 15, Aether Mist design tokens

**Spec:** `docs/superpowers/specs/2026-04-15-maintenance-history-design.md`

**No test suite exists.** Steps use `bun typecheck` for verification.

---

## File Structure

### New files

| File | Responsibility |
|---|---|
| `apps/web/src/lib/db/collections/maintenance-completions.ts` | Sync collection for maintenance_completions |
| `apps/web/src/app/(app)/maintenance/history/page.tsx` | Global timeline page |
| `apps/web/src/app/(app)/maintenance/_components/completion-row.tsx` | Reusable completion row (used in detail sheet + timeline) |

### Modified files

| File | Changes |
|---|---|
| `packages/core/src/types.ts` | Add MaintenanceCompletion type |
| `packages/db/src/schema/maintenance.ts` | Add homeId, cost, contractorId to maintenanceCompletions |
| `packages/db/migrations/0003_*.sql` | Generated migration |
| `apps/web/src/lib/db/provider.tsx` | Register maintenanceCompletions collection + add userId to context |
| `apps/web/src/lib/db/hooks.ts` | Add useMaintenanceCompletions hook |
| `apps/web/src/lib/db/index.ts` | Export new collection type + hook |
| `apps/web/src/app/(app)/layout.tsx` | Pass userId to AppShell/DbProvider |
| `apps/web/src/app/(app)/_components/app-shell.tsx` | Accept + pass userId prop |
| `apps/web/src/app/(app)/maintenance/_components/maintenance-item-row.tsx` | Insert completion record on complete |
| `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx` | Add History section |
| `apps/web/src/app/(app)/maintenance/page.tsx` | Add "View history →" link |

---

### Task 1: Core type + schema migration

**Files:**
- Modify: `packages/core/src/types.ts`
- Modify: `packages/db/src/schema/maintenance.ts`
- Generate: `packages/db/migrations/0003_*.sql`

- [ ] **Step 1: Add MaintenanceCompletion type**

In `packages/core/src/types.ts`, add after the `MaintenanceItem` interface:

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

- [ ] **Step 2: Enrich maintenanceCompletions schema**

In `packages/db/src/schema/maintenance.ts`, add imports for the contractors table at the top:

```typescript
import { contractors } from "./contractors";
```

Replace the `maintenanceCompletions` table definition with:

```typescript
export const maintenanceCompletions = sqliteTable("maintenance_completions", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  itemId: text("item_id")
    .notNull()
    .references(() => maintenanceItems.id, { onDelete: "cascade" }),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  completedById: text("completed_by_id").notNull(),
  completedAt: integer("completed_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  cost: integer("cost"),
  contractorId: text("contractor_id").references(() => contractors.id, {
    onDelete: "set null",
  }),
  notes: text("notes"),
});
```

Note: need to check for circular import issues since `contractors.ts` may not import from maintenance. The `contractors` table is defined in `packages/db/src/schema/contractors.ts` — read the file to confirm the export name before importing.

- [ ] **Step 3: Generate migration**

```bash
cd packages/db && bun db:generate
```

Review the generated SQL. It should contain ALTERs to add `home_id`, `cost`, and `contractor_id` columns to `maintenance_completions`. Since SQLite can't ALTER with NOT NULL + FK easily, Drizzle may generate a table recreation — that's fine since no production data exists in this table.

- [ ] **Step 4: Run typecheck**

```bash
bun typecheck
```

Expected: some errors in files that don't yet have the new type wired. Fine for now.

- [ ] **Step 5: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add packages/core/src/types.ts packages/db/src/schema/maintenance.ts packages/db/migrations/
git commit -m "feat: enrich maintenanceCompletions schema with homeId, cost, contractorId + migration"
```

---

### Task 2: Sync collection + provider wiring + userId propagation

**Files:**
- Create: `apps/web/src/lib/db/collections/maintenance-completions.ts`
- Modify: `apps/web/src/lib/db/provider.tsx`
- Modify: `apps/web/src/lib/db/hooks.ts`
- Modify: `apps/web/src/lib/db/index.ts`
- Modify: `apps/web/src/app/(app)/layout.tsx`
- Modify: `apps/web/src/app/(app)/_components/app-shell.tsx`

- [ ] **Step 1: Create the sync collection**

Create `apps/web/src/lib/db/collections/maintenance-completions.ts`:

```typescript
import type { MaintenanceCompletion } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): MaintenanceCompletion {
  return {
    id: row.id as string,
    itemId: row.itemId as string,
    homeId: row.homeId as string,
    completedById: row.completedById as string,
    completedAt: fromTsRequired(row.completedAt),
    cost: (row.cost as number | null) ?? null,
    contractorId: (row.contractorId as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
  };
}

function serialize(item: Partial<MaintenanceCompletion>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (item.id !== undefined) out.id = item.id;
  if (item.itemId !== undefined) out.itemId = item.itemId;
  if (item.homeId !== undefined) out.homeId = item.homeId;
  if (item.completedById !== undefined) out.completedById = item.completedById;
  if (item.completedAt !== undefined) out.completedAt = toTs(item.completedAt);
  if (item.cost !== undefined) out.cost = item.cost ?? null;
  if (item.contractorId !== undefined) out.contractorId = item.contractorId ?? null;
  if (item.notes !== undefined) out.notes = item.notes ?? null;
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createMaintenanceCompletionsCollection({
  homeId,
  clientId,
  syncEngineUrl,
  client,
}: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "maintenance_completions", type, rowId, data);

  return createCollection<MaintenanceCompletion, string>({
    id: `maintenance_completions:${homeId}`,
    getKey: (item) => item.id,
    sync: createSyncAdapter<MaintenanceCompletion, string>({
      table: "maintenance_completions",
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
    onDelete: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("delete", m.key, null);
      }
    },
  });
}

export type MaintenanceCompletionsCollection = ReturnType<
  typeof createMaintenanceCompletionsCollection
>;
```

Note: no `onUpdate` handler — completions are insert/delete only.

- [ ] **Step 2: Add userId to DbProvider + register collection**

In `apps/web/src/lib/db/provider.tsx`:

Add import:
```typescript
import {
  type MaintenanceCompletionsCollection,
  createMaintenanceCompletionsCollection,
} from "./collections/maintenance-completions";
```

Add `userId: string` to the `DbCollections` type:
```typescript
type DbCollections = {
  homeId: string;
  userId: string;
  // ... existing collections ...
  maintenanceCompletions: MaintenanceCompletionsCollection;
  // ...
};
```

Update the `Props` type to include `userId`:
```typescript
type Props = {
  homeId: string;
  userId: string;
  children: React.ReactNode;
};
```

In `DbProvider`, add `userId` to the function params and the returned context:
```typescript
export function DbProvider({ homeId, userId, children }: Props) {
  const [db] = useState<DbCollections>(() => {
    // ... existing setup ...
    return {
      homeId,
      userId,
      // ... existing collections ...
      maintenanceCompletions: createMaintenanceCompletionsCollection(opts),
    };
  });
```

- [ ] **Step 3: Add useMaintenanceCompletions hook**

In `apps/web/src/lib/db/hooks.ts`, add `MaintenanceCompletion` to the import from `@honeydew/core`, then add:

```typescript
export function useMaintenanceCompletions() {
  const { maintenanceCompletions } = useDb();
  const [items, setItems] = useState<MaintenanceCompletion[]>(() =>
    Array.from(maintenanceCompletions.state.values()),
  );

  useEffect(() => {
    setItems(Array.from(maintenanceCompletions.state.values()));
    const sub = maintenanceCompletions.subscribeChanges(() => {
      setItems(Array.from(maintenanceCompletions.state.values()));
    });
    return () => sub.unsubscribe();
  }, [maintenanceCompletions]);

  return { data: items, collection: maintenanceCompletions };
}
```

- [ ] **Step 4: Export from db index**

In `apps/web/src/lib/db/index.ts`, add the new exports.

- [ ] **Step 5: Pass userId through layout → AppShell → DbProvider**

In `apps/web/src/app/(app)/layout.tsx`, update to pass `userId`:

```typescript
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, homeId } = await requireAuth();
  const { env } = await getCloudflareContext({ async: true });
  const db = drizzle(env.DB);
  const [home] = await db.select().from(homes).where(eq(homes.id, homeId)).limit(1);

  return (
    <AppShell homeName={home?.name ?? "Home"} homeId={homeId} userId={user.id}>
      {children}
    </AppShell>
  );
}
```

In `apps/web/src/app/(app)/_components/app-shell.tsx`, update the Props type and pass through:

```typescript
type Props = {
  homeName: string;
  homeId: string;
  userId: string;
  children: React.ReactNode;
};

export function AppShell({ homeName, homeId, userId, children }: Props) {
  return (
    <DbProvider homeId={homeId} userId={userId}>
      {/* ... existing JSX ... */}
    </DbProvider>
  );
}
```

- [ ] **Step 6: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 7: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/lib/db/ apps/web/src/app/\(app\)/layout.tsx apps/web/src/app/\(app\)/_components/app-shell.tsx
git commit -m "feat: maintenanceCompletions sync collection, userId in DbProvider context"
```

---

### Task 3: Wire completion insertion into the item row

**Files:**
- Modify: `apps/web/src/app/(app)/maintenance/_components/maintenance-item-row.tsx`

- [ ] **Step 1: Update handleComplete to also insert a completion record**

In `maintenance-item-row.tsx`:

Add imports:
```typescript
import { useDb, useMaintenanceCompletions, useMaintenanceItems } from "@/lib/db";
```

(Replace the existing `useMaintenanceItems` import line.)

Inside the component, add after the existing hooks:
```typescript
const { homeId, userId } = useDb();
const { collection: completionsCollection } = useMaintenanceCompletions();
```

Update `handleComplete` to also insert a completion:

```typescript
async function handleComplete(e: React.MouseEvent) {
  e.stopPropagation();
  if (completing) return;
  setCompleting(true);
  try {
    const now = new Date();
    // Update the maintenance item (quick-complete, instant)
    const tx = collection.update(item.id, (draft) => {
      draft.lastCompletedAt = now;
      draft.updatedAt = now;
      draft.nextDueAt = calculateNextDueAt(
        draft.intervalType,
        draft.intervalValue,
        now,
        draft.season,
      );
    });
    // Insert a permanent completion record
    completionsCollection.insert({
      id: crypto.randomUUID(),
      itemId: item.id,
      homeId,
      completedById: userId,
      completedAt: now,
      cost: null,
      contractorId: null,
      notes: null,
    });
    await tx.isPersisted.promise;
  } finally {
    setCompleting(false);
  }
}
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/maintenance/_components/maintenance-item-row.tsx
git commit -m "feat: insert completion record when marking maintenance item done"
```

---

### Task 4: Completion row component

**Files:**
- Create: `apps/web/src/app/(app)/maintenance/_components/completion-row.tsx`

- [ ] **Step 1: Create the reusable completion row**

Create `apps/web/src/app/(app)/maintenance/_components/completion-row.tsx`:

```typescript
"use client";

import type { MaintenanceCompletion } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useContractors, useDb, useMaintenanceCompletions } from "@/lib/db";

interface CompletionRowProps {
  readonly completion: MaintenanceCompletion;
  readonly showItemTitle?: string;
}

export function CompletionRow({ completion, showItemTitle }: CompletionRowProps) {
  const { userId } = useDb();
  const { collection } = useMaintenanceCompletions();
  const { data: contractors } = useContractors();
  const [editing, setEditing] = useState(false);
  const [cost, setCost] = useState(completion.cost != null ? (completion.cost / 100).toFixed(2) : "");
  const [contractorId, setContractorId] = useState(completion.contractorId ?? "");
  const [notes, setNotes] = useState(completion.notes ?? "");

  const contractor = completion.contractorId
    ? contractors.find((c) => c.id === completion.contractorId)
    : null;

  const dateLabel = completion.completedAt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const costLabel = completion.cost != null
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(completion.cost / 100)
    : null;

  const isYou = completion.completedById === userId;
  const hasDetails = completion.cost != null || completion.contractorId != null;

  function handleSaveDetails() {
    const costInCents = cost ? Math.round(Number.parseFloat(cost) * 100) : null;
    // Delete + re-insert (completions are insert/delete only)
    collection.delete(completion.id);
    collection.insert({
      ...completion,
      id: crypto.randomUUID(),
      cost: costInCents && !Number.isNaN(costInCents) ? costInCents : null,
      contractorId: contractorId || null,
      notes: notes.trim() || null,
    });
    setEditing(false);
  }

  return (
    <div className="py-3 first:pt-4 last:pb-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {showItemTitle && (
            <p className="font-normal text-aether-text">{showItemTitle}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-xs font-light text-aether-text-muted">{dateLabel}</span>
            {costLabel && (
              <span className="text-xs font-normal text-aether-text">{costLabel}</span>
            )}
            {contractor && (
              <span className="text-xs font-light text-aether-text-muted">
                by {contractor.name}
              </span>
            )}
            {isYou && !showItemTitle && (
              <span className="text-[10px] font-light text-aether-text-muted">You</span>
            )}
          </div>
          {completion.notes && (
            <p className="mt-1 text-xs font-light text-aether-text-muted line-clamp-2">
              {completion.notes}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!hasDetails && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="text-xs font-light text-aether-text-muted hover:text-aether-forest transition-colors"
            >
              Add details
            </button>
          )}
          <button
            type="button"
            onClick={() => collection.delete(completion.id)}
            className="text-aether-outline opacity-0 transition-all hover:text-destructive group-hover:opacity-100"
            aria-label="Delete completion"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {editing && (
        <div className="mt-3 flex flex-col gap-3 rounded-xl bg-aether-linen/50 p-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-medium text-aether-text-muted">Cost</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="0.00"
                className="w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-1 text-xs text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[10px] font-medium text-aether-text-muted">Contractor</label>
              <select
                value={contractorId}
                onChange={(e) => setContractorId(e.target.value)}
                className="w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-1 text-xs text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none"
              >
                <option value="">None</option>
                {contractors.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="text-[10px] font-medium text-aether-text-muted">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What was done?"
              rows={2}
              className="w-full resize-none border-0 border-b border-aether-outline/40 bg-transparent px-0 py-1 text-xs text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSaveDetails}
              className="rounded-full bg-aether-forest px-3 py-1 text-xs font-medium text-white transition-transform hover:scale-[1.02]"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-xs font-light text-aether-text-muted hover:text-aether-forest"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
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
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/maintenance/_components/completion-row.tsx
git commit -m "feat: CompletionRow component with inline detail enrichment"
```

---

### Task 5: History section in maintenance detail sheet

**Files:**
- Modify: `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx`

- [ ] **Step 1: Add History section**

In `maintenance-detail-sheet.tsx`:

Add import:
```typescript
import { useMaintenanceCompletions } from "@/lib/db";
import { CompletionRow } from "./completion-row";
```

(Add `useMaintenanceCompletions` to the existing `@/lib/db` import line.)

Inside the component, add after the existing hooks:
```typescript
const { data: completions } = useMaintenanceCompletions();
const itemCompletions = completions
  .filter((c) => c.itemId === item.id)
  .sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());
```

Add a History section in the JSX, after the existing Contractors section (the last `<Separator />` and contractors `<div>`). Add another separator and the history block:

```tsx
<Separator />

{/* History */}
<div className="space-y-1">
  <h3 className="text-xs font-medium tracking-[0.02em] text-aether-text-muted">History</h3>
  {itemCompletions.length === 0 ? (
    <p className="text-sm font-light text-aether-text-muted">No completions logged yet.</p>
  ) : (
    <div className="group">
      {itemCompletions.map((completion) => (
        <CompletionRow key={completion.id} completion={completion} />
      ))}
    </div>
  )}
</div>
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/maintenance/_components/maintenance-detail-sheet.tsx
git commit -m "feat: per-item completion history in maintenance detail sheet"
```

---

### Task 6: Global timeline page + "View history" link

**Files:**
- Create: `apps/web/src/app/(app)/maintenance/history/page.tsx`
- Modify: `apps/web/src/app/(app)/maintenance/page.tsx`

- [ ] **Step 1: Create the timeline page**

Create `apps/web/src/app/(app)/maintenance/history/page.tsx`:

```typescript
"use client";

import Link from "next/link";
import { useMaintenanceCompletions, useMaintenanceItems } from "@/lib/db";
import { CompletionRow } from "../_components/completion-row";

export default function MaintenanceHistoryPage() {
  const { data: completions } = useMaintenanceCompletions();
  const { data: items } = useMaintenanceItems();

  const sorted = [...completions].sort(
    (a, b) => b.completedAt.getTime() - a.completedAt.getTime(),
  );

  // Group by month
  const groups = new Map<string, typeof sorted>();
  for (const completion of sorted) {
    const key = completion.completedAt.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    const group = groups.get(key) ?? [];
    group.push(completion);
    groups.set(key, group);
  }

  // Look up item title by ID
  const itemTitleMap = new Map(items.map((i) => [i.id, i.title]));

  return (
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <Link
        href="/maintenance"
        className="text-sm font-light text-aether-text-muted transition-colors hover:text-aether-forest"
      >
        ← Maintenance
      </Link>

      <div className="mt-6 mb-8">
        <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">
          Maintenance history
        </h1>
        <p className="mt-1 text-sm font-light text-aether-text-muted">
          {completions.length === 0
            ? "Nothing logged yet"
            : `${completions.length} ${completions.length === 1 ? "completion" : "completions"} logged`}
        </p>
      </div>

      {completions.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-aether-text tracking-[-0.02em]">
            No maintenance has been logged yet.
          </p>
          <p className="max-w-sm text-sm font-light text-aether-text-muted">
            Complete a maintenance item to start the record.
          </p>
        </div>
      )}

      {[...groups.entries()].map(([month, monthCompletions]) => (
        <section key={month} className="mb-8">
          <h2 className="mb-3 text-sm font-normal text-aether-text">{month}</h2>
          <div className="rounded-2xl bg-card px-5 whisper-lift group">
            {monthCompletions.map((completion) => (
              <CompletionRow
                key={completion.id}
                completion={completion}
                showItemTitle={itemTitleMap.get(completion.itemId) ?? "Unknown item"}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Add "View history →" link to maintenance page**

In `apps/web/src/app/(app)/maintenance/page.tsx`, find the header area (the div with H1 "Maintenance"). Add a "View history →" link. Update the subtitle area:

After the existing subtitle `<p>` tag and before the closing `</div>` of the header's left column, add:

```tsx
<Link
  href="/maintenance/history"
  className="mt-1 inline-block text-xs font-light text-aether-text-muted transition-colors hover:text-aether-forest"
>
  View history →
</Link>
```

Also add the Link import if not already present:
```typescript
import Link from "next/link";
```

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/maintenance/
git commit -m "feat: global maintenance timeline page at /maintenance/history"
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

Expected: successful build with `/maintenance/history` route listed.

- [ ] **Step 3: Manual smoke test**

Boot dev (`bun dev`), sign in, verify:
1. Navigate to Maintenance
2. "View history →" link visible in header
3. Complete a maintenance item (tap the circle) — item moves to next due date
4. Open the item's detail sheet — History section at bottom shows the completion with date
5. Click "Add details" on the completion — inline form appears with cost, contractor, notes fields
6. Fill in cost ($180) and save — completion row updates to show the amount
7. Navigate to `/maintenance/history` — see the completion in the global timeline, grouped by month, showing the item title + date + cost
8. Delete a completion from the detail sheet — it disappears from both views

- [ ] **Step 4: Commit any fixups**

```bash
git add -A && git commit -m "fix: address smoke test issues from maintenance history"
```

---

## Self-review

**Spec coverage:**
- ✅ maintenanceCompletions enriched with homeId, cost, contractorId
- ✅ MaintenanceCompletion core type
- ✅ Sync collection (insert + delete only, no update)
- ✅ userId propagated through layout → AppShell → DbProvider → context
- ✅ Completion insertion on quick-complete
- ✅ CompletionRow with inline detail enrichment (cost, contractor, notes)
- ✅ Per-item history in detail sheet
- ✅ Global timeline at /maintenance/history grouped by month
- ✅ "View history →" link on maintenance page
- ✅ Delete + re-insert for enrichment (insert/delete only pattern)
- ✅ Voice copy matches spec

**Placeholder scan:** No TBDs. All code blocks are complete. CompletionRow includes full enrichment UI.

**Type consistency:** `MaintenanceCompletion` type matches across core type, sync serializer, and all UI components. `userId` is `string` consistently through layout → AppShell → DbProvider → context → useDb().
