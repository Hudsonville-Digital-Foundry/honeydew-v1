# Maintenance Items Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build the maintenance items feature with CRUD, auto-recurrence, completion history, and a timeline view grouped by urgency.

**Architecture:** Follow the tasks feature pattern — server actions + queries in `src/features/maintenance/`, page at `src/app/(app)/maintenance/`, client components in `_components/`. The `maintenanceItems` schema already exists; we add a `maintenanceCompletions` table and build the full UI layer.

**Tech Stack:** Next.js 16, React 19, Drizzle ORM, Neon Postgres, shadcn/ui (radix-mira), Tailwind v4, lucide-react

---

### Task 1: Add `maintenanceCompletions` Schema

**Files:**
- Modify: `src/db/schema/maintenance.ts`

**Step 1: Add the completions table and relations**

Add to `src/db/schema/maintenance.ts`:

```typescript
import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core"
import { relations } from "drizzle-orm"
import { homes } from "./homes"

// existing maintenanceItems table stays as-is

export const maintenanceCompletions = pgTable("maintenance_completions", {
  id: uuid("id").primaryKey().defaultRandom(),
  maintenanceItemId: uuid("maintenance_item_id")
    .notNull()
    .references(() => maintenanceItems.id, { onDelete: "cascade" }),
  completedById: text("completed_by_id").notNull(),
  completedAt: timestamp("completed_at").defaultNow().notNull(),
})

export const maintenanceItemsRelations = relations(maintenanceItems, ({ many }) => ({
  completions: many(maintenanceCompletions),
}))

export const maintenanceCompletionsRelations = relations(maintenanceCompletions, ({ one }) => ({
  maintenanceItem: one(maintenanceItems, {
    fields: [maintenanceCompletions.maintenanceItemId],
    references: [maintenanceItems.id],
  }),
}))
```

**Step 2: Generate and apply migration**

Run: `bun db:generate`
Expected: New migration file created in `src/db/migrations/`

Run: `bun db:migrate`
Expected: Migration applied successfully

**Step 3: Commit**

```bash
git add src/db/schema/maintenance.ts src/db/migrations/
git commit -m "feat(maintenance): add completions table and relations"
```

---

### Task 2: Create Server Queries

**Files:**
- Create: `src/features/maintenance/queries.ts`

**Step 1: Write the queries file**

```typescript
import { eq, asc } from "drizzle-orm"
import { db } from "@/db"
import { maintenanceItems, maintenanceCompletions, homeMembers } from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"

export type MaintenanceItem = typeof maintenanceItems.$inferSelect

export type MaintenanceItemWithCompletions = MaintenanceItem & {
  completions: (typeof maintenanceCompletions.$inferSelect)[]
}

export async function getMaintenanceItems() {
  const { homeId } = await requireAuth()

  return db
    .select()
    .from(maintenanceItems)
    .where(eq(maintenanceItems.homeId, homeId))
    .orderBy(asc(maintenanceItems.nextDueAt))
}

export async function getMaintenanceItem(id: string) {
  const { homeId } = await requireAuth()

  const item = await db.query.maintenanceItems.findFirst({
    where: (items, { and, eq }) =>
      and(eq(items.id, id), eq(items.homeId, homeId)),
    with: {
      completions: {
        orderBy: (completions, { desc }) => [desc(completions.completedAt)],
      },
    },
  })

  return item ?? null
}

export async function getHomeMembers() {
  const { homeId } = await requireAuth()
  return db
    .select()
    .from(homeMembers)
    .where(eq(homeMembers.homeId, homeId))
}
```

**Step 2: Verify it compiles**

Run: `bunx tsc --noEmit --pretty 2>&1 | head -20`
Expected: No errors related to maintenance queries

**Step 3: Commit**

```bash
git add src/features/maintenance/queries.ts
git commit -m "feat(maintenance): add server queries"
```

---

### Task 3: Create Server Actions

**Files:**
- Create: `src/features/maintenance/actions.ts`

**Step 1: Write the actions file**

```typescript
"use server"

import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/db"
import { maintenanceItems, maintenanceCompletions } from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"

function calculateNextDueAt(
  intervalType: "days" | "months" | "seasonal",
  intervalValue: number | null,
  season: "spring" | "summer" | "fall" | "winter" | null,
  fromDate: Date = new Date()
): Date | null {
  if (intervalType === "days" && intervalValue) {
    const next = new Date(fromDate)
    next.setDate(next.getDate() + intervalValue)
    return next
  }

  if (intervalType === "months" && intervalValue) {
    const next = new Date(fromDate)
    next.setMonth(next.getMonth() + intervalValue)
    return next
  }

  if (intervalType === "seasonal" && season) {
    const seasonMonths: Record<string, number> = {
      spring: 2, // March
      summer: 5, // June
      fall: 8,   // September
      winter: 11, // December
    }
    const targetMonth = seasonMonths[season]
    const next = new Date(fromDate)
    next.setDate(1)
    next.setHours(0, 0, 0, 0)

    if (next.getMonth() >= targetMonth) {
      next.setFullYear(next.getFullYear() + 1)
    }
    next.setMonth(targetMonth)
    return next
  }

  return null
}

export async function createMaintenanceItem(data: {
  title: string
  description?: string | null
  intervalType: "days" | "months" | "seasonal"
  intervalValue?: number | null
  season?: "spring" | "summer" | "fall" | "winter" | null
  assigneeId?: string | null
}) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot create maintenance items")

  const trimmed = data.title.trim()
  if (!trimmed) throw new Error("Title is required")

  const nextDueAt = calculateNextDueAt(
    data.intervalType,
    data.intervalValue ?? null,
    data.season ?? null
  )

  const [item] = await db
    .insert(maintenanceItems)
    .values({
      homeId,
      title: trimmed,
      description: data.description ?? null,
      intervalType: data.intervalType,
      intervalValue: data.intervalValue ?? null,
      season: data.season ?? null,
      assigneeId: data.assigneeId ?? null,
      nextDueAt,
    })
    .returning()

  revalidatePath("/maintenance")
  return item
}

export async function updateMaintenanceItem(
  id: string,
  fields: {
    title?: string
    description?: string | null
    intervalType?: "days" | "months" | "seasonal"
    intervalValue?: number | null
    season?: "spring" | "summer" | "fall" | "winter" | null
    assigneeId?: string | null
  }
) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot edit maintenance items")

  const existing = await db.query.maintenanceItems.findFirst({
    where: and(eq(maintenanceItems.id, id), eq(maintenanceItems.homeId, homeId)),
  })
  if (!existing) throw new Error("Maintenance item not found")

  const updateData: Record<string, unknown> = {}
  if (fields.title !== undefined) updateData.title = fields.title.trim()
  if (fields.description !== undefined) updateData.description = fields.description
  if (fields.assigneeId !== undefined) updateData.assigneeId = fields.assigneeId
  if (fields.intervalType !== undefined) updateData.intervalType = fields.intervalType
  if (fields.intervalValue !== undefined) updateData.intervalValue = fields.intervalValue
  if (fields.season !== undefined) updateData.season = fields.season

  // Recalculate nextDueAt if interval changed
  if (fields.intervalType !== undefined || fields.intervalValue !== undefined || fields.season !== undefined) {
    const intervalType = fields.intervalType ?? existing.intervalType
    const intervalValue = fields.intervalValue !== undefined ? fields.intervalValue : existing.intervalValue
    const season = fields.season !== undefined ? fields.season : existing.season
    const fromDate = existing.lastCompletedAt ?? new Date()
    updateData.nextDueAt = calculateNextDueAt(
      intervalType as "days" | "months" | "seasonal",
      intervalValue,
      season as "spring" | "summer" | "fall" | "winter" | null,
      fromDate
    )
  }

  await db.update(maintenanceItems).set(updateData).where(eq(maintenanceItems.id, id))

  revalidatePath("/maintenance")
}

export async function deleteMaintenanceItem(id: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot delete maintenance items")

  const existing = await db.query.maintenanceItems.findFirst({
    where: and(eq(maintenanceItems.id, id), eq(maintenanceItems.homeId, homeId)),
  })
  if (!existing) throw new Error("Maintenance item not found")

  await db.delete(maintenanceItems).where(eq(maintenanceItems.id, id))

  revalidatePath("/maintenance")
}

export async function completeMaintenanceItem(id: string) {
  const { user, homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot complete maintenance items")

  const existing = await db.query.maintenanceItems.findFirst({
    where: and(eq(maintenanceItems.id, id), eq(maintenanceItems.homeId, homeId)),
  })
  if (!existing) throw new Error("Maintenance item not found")

  const now = new Date()
  const nextDueAt = calculateNextDueAt(
    existing.intervalType as "days" | "months" | "seasonal",
    existing.intervalValue,
    existing.season as "spring" | "summer" | "fall" | "winter" | null,
    now
  )

  await db.transaction(async (tx) => {
    await tx.insert(maintenanceCompletions).values({
      maintenanceItemId: id,
      completedById: user.id,
    })

    await tx
      .update(maintenanceItems)
      .set({ lastCompletedAt: now, nextDueAt })
      .where(eq(maintenanceItems.id, id))
  })

  revalidatePath("/maintenance")
}
```

**Step 2: Verify it compiles**

Run: `bunx tsc --noEmit --pretty 2>&1 | head -20`
Expected: No errors related to maintenance actions

**Step 3: Commit**

```bash
git add src/features/maintenance/actions.ts
git commit -m "feat(maintenance): add server actions with auto-recurrence"
```

---

### Task 4: Install Dialog Component

**Files:**
- Create: `src/components/ui/dialog.tsx` (via shadcn)

**Step 1: Install the dialog component**

Run: `bunx shadcn@latest add dialog`
Expected: `src/components/ui/dialog.tsx` created

**Step 2: Commit**

```bash
git add src/components/ui/dialog.tsx
git commit -m "chore: add shadcn dialog component"
```

---

### Task 5: Create the Maintenance Page and Timeline Component

**Files:**
- Create: `src/app/(app)/maintenance/page.tsx`
- Create: `src/app/(app)/maintenance/_components/maintenance-timeline.tsx`

**Step 1: Create the page server component**

`src/app/(app)/maintenance/page.tsx`:

```typescript
import { Suspense } from "react"
import { getMaintenanceItems, getMaintenanceItem, getHomeMembers } from "@/features/maintenance/queries"
import { MaintenanceTimeline } from "./_components/maintenance-timeline"

export default async function MaintenancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams

  const [items, members, selectedItem] = await Promise.all([
    getMaintenanceItems(),
    getHomeMembers(),
    params.id ? getMaintenanceItem(params.id) : Promise.resolve(null),
  ])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Maintenance</h1>
      </div>

      <Suspense>
        <MaintenanceTimeline
          items={items}
          members={members}
          selectedItem={selectedItem}
        />
      </Suspense>
    </div>
  )
}
```

**Step 2: Create the timeline component**

`src/app/(app)/maintenance/_components/maintenance-timeline.tsx`:

```tsx
"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CheckCircle2, Plus, Clock, AlertTriangle, CalendarDays, Leaf } from "lucide-react"
import { completeMaintenanceItem } from "@/features/maintenance/actions"
import type { MaintenanceItem, MaintenanceItemWithCompletions } from "@/features/maintenance/queries"
import { MaintenanceDetailSheet } from "./maintenance-detail-sheet"
import { CreateMaintenanceDialog } from "./create-maintenance-dialog"

type UrgencyGroup = {
  label: string
  icon: React.ReactNode
  items: MaintenanceItem[]
  className: string
}

function groupByUrgency(items: MaintenanceItem[]): UrgencyGroup[] {
  const now = new Date()
  const oneWeek = new Date(now)
  oneWeek.setDate(oneWeek.getDate() + 7)
  const oneMonth = new Date(now)
  oneMonth.setDate(oneMonth.getDate() + 30)

  const overdue: MaintenanceItem[] = []
  const thisWeek: MaintenanceItem[] = []
  const thisMonth: MaintenanceItem[] = []
  const upcoming: MaintenanceItem[] = []
  const seasonal: MaintenanceItem[] = []

  for (const item of items) {
    if (item.intervalType === "seasonal" && !item.nextDueAt) {
      seasonal.push(item)
    } else if (!item.nextDueAt) {
      upcoming.push(item)
    } else if (item.nextDueAt < now) {
      overdue.push(item)
    } else if (item.nextDueAt < oneWeek) {
      thisWeek.push(item)
    } else if (item.nextDueAt < oneMonth) {
      thisMonth.push(item)
    } else {
      upcoming.push(item)
    }
  }

  return [
    {
      label: "Overdue",
      icon: <AlertTriangle className="size-4" />,
      items: overdue,
      className: "text-red-600 dark:text-red-400",
    },
    {
      label: "Due This Week",
      icon: <Clock className="size-4" />,
      items: thisWeek,
      className: "text-yellow-600 dark:text-yellow-400",
    },
    {
      label: "Due This Month",
      icon: <CalendarDays className="size-4" />,
      items: thisMonth,
      className: "text-blue-600 dark:text-blue-400",
    },
    {
      label: "Upcoming",
      icon: <CalendarDays className="size-4" />,
      items: upcoming,
      className: "text-muted-foreground",
    },
    {
      label: "Seasonal",
      icon: <Leaf className="size-4" />,
      items: seasonal,
      className: "text-green-600 dark:text-green-400",
    },
  ].filter((group) => group.items.length > 0)
}

function formatRelativeDate(date: Date | null): string {
  if (!date) return "No date set"
  const now = new Date()
  const diffMs = date.getTime() - now.getTime()
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays < -1) return `${Math.abs(diffDays)} days overdue`
  if (diffDays === -1) return "1 day overdue"
  if (diffDays === 0) return "Due today"
  if (diffDays === 1) return "Due tomorrow"
  if (diffDays < 7) return `Due in ${diffDays} days`
  if (diffDays < 30) return `Due in ${Math.round(diffDays / 7)} weeks`
  return `Due in ${Math.round(diffDays / 30)} months`
}

const SEASON_LABELS: Record<string, string> = {
  spring: "Spring",
  summer: "Summer",
  fall: "Fall",
  winter: "Winter",
}

export function MaintenanceTimeline({
  items,
  members,
  selectedItem,
}: {
  items: MaintenanceItem[]
  members: { userId: string; role: string }[]
  selectedItem?: MaintenanceItemWithCompletions | null
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [showCreate, setShowCreate] = useState(false)

  const groups = groupByUrgency(items)

  function openDetail(itemId: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("id", itemId)
    router.push(`/maintenance?${params.toString()}`, { scroll: false })
  }

  function handleComplete(e: React.MouseEvent, itemId: string) {
    e.stopPropagation()
    startTransition(async () => {
      await completeMaintenanceItem(itemId)
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus data-icon="inline-start" className="size-4" />
          Add Item
        </Button>
      </div>

      {groups.length === 0 && (
        <p className="text-muted-foreground text-sm text-center py-8">
          No maintenance items yet. Add one to get started.
        </p>
      )}

      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-2">
          <div className={`flex items-center gap-2 text-sm font-medium ${group.className}`}>
            {group.icon}
            <span>{group.label}</span>
            <span className="text-muted-foreground font-normal">({group.items.length})</span>
          </div>

          <div className="flex flex-col">
            {group.items.map((item) => (
              <div
                key={item.id}
                onClick={() => openDetail(item.id)}
                className="cursor-pointer flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-muted/50 transition-colors w-full group"
              >
                <Button
                  variant="ghost"
                  size="sm"
                  className="size-8 p-0 shrink-0"
                  disabled={isPending}
                  onClick={(e) => handleComplete(e, item.id)}
                >
                  <CheckCircle2 className="size-4 text-muted-foreground group-hover:text-green-600 transition-colors" />
                </Button>

                <span className="flex-1 text-sm truncate">{item.title}</span>

                {item.season && (
                  <Badge variant="secondary" className="shrink-0">
                    {SEASON_LABELS[item.season]}
                  </Badge>
                )}

                <span className="text-xs text-muted-foreground shrink-0">
                  {item.intervalType === "seasonal" && !item.nextDueAt
                    ? SEASON_LABELS[item.season ?? ""] ?? "Seasonal"
                    : formatRelativeDate(item.nextDueAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}

      {showCreate && (
        <CreateMaintenanceDialog
          members={members}
          onClose={() => setShowCreate(false)}
        />
      )}

      {selectedItem && (
        <MaintenanceDetailSheet
          key={selectedItem.id}
          item={selectedItem}
          members={members}
        />
      )}
    </div>
  )
}
```

**Step 3: Verify it compiles** (will have import errors until detail sheet and dialog are created — that's expected)

**Step 4: Commit**

```bash
git add src/app/(app)/maintenance/
git commit -m "feat(maintenance): add page and timeline component"
```

---

### Task 6: Create the Detail Sheet Component

**Files:**
- Create: `src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx`

**Step 1: Write the detail sheet**

```tsx
"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  updateMaintenanceItem,
  deleteMaintenanceItem,
  completeMaintenanceItem,
} from "@/features/maintenance/actions"
import type { MaintenanceItemWithCompletions } from "@/features/maintenance/queries"

const INTERVAL_LABELS: Record<string, string> = {
  days: "Days",
  months: "Months",
  seasonal: "Seasonal",
}

const SEASON_LABELS: Record<string, string> = {
  spring: "Spring",
  summer: "Summer",
  fall: "Fall",
  winter: "Winter",
}

export function MaintenanceDetailSheet({
  item,
  members,
}: {
  item: MaintenanceItemWithCompletions
  members: { userId: string; role: string }[]
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()
  const [title, setTitle] = useState(item.title)
  const [description, setDescription] = useState(item.description ?? "")

  function close() {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("id")
    router.push(`/maintenance?${params.toString()}`, { scroll: false })
  }

  function handleFieldUpdate(fields: Parameters<typeof updateMaintenanceItem>[1]) {
    startTransition(async () => {
      await updateMaintenanceItem(item.id, fields)
    })
  }

  function handleDelete() {
    startTransition(async () => {
      await deleteMaintenanceItem(item.id)
      close()
    })
  }

  function handleComplete() {
    startTransition(async () => {
      await completeMaintenanceItem(item.id)
    })
  }

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="sr-only">Maintenance item details</SheetTitle>
        </SheetHeader>

        <div className="flex flex-col overflow-y-auto gap-6 px-4">
          {/* Title */}
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title !== item.title) {
                handleFieldUpdate({ title })
              }
            }}
            className="text-lg font-semibold border-none shadow-none px-0 focus-visible:ring-0"
          />

          {/* Complete button */}
          <Button onClick={handleComplete} variant="outline" className="w-full">
            Mark as Completed
          </Button>

          {/* Interval type */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Interval Type
            </span>
            <Select
              value={item.intervalType}
              onValueChange={(v) =>
                handleFieldUpdate({
                  intervalType: v as "days" | "months" | "seasonal",
                  intervalValue: v === "seasonal" ? null : (item.intervalValue ?? 30),
                  season: v === "seasonal" ? (item.season ?? "spring") : null,
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(INTERVAL_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Interval value (for days/months) */}
          {item.intervalType !== "seasonal" && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Every (number of {item.intervalType})
              </span>
              <Input
                type="number"
                min={1}
                value={item.intervalValue ?? ""}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10)
                  if (val > 0) handleFieldUpdate({ intervalValue: val })
                }}
              />
            </div>
          )}

          {/* Season (for seasonal) */}
          {item.intervalType === "seasonal" && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Season
              </span>
              <Select
                value={item.season ?? "spring"}
                onValueChange={(v) =>
                  handleFieldUpdate({
                    season: v as "spring" | "summer" | "fall" | "winter",
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SEASON_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Assignee */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Assignee
            </span>
            <Select
              value={item.assigneeId ?? "unassigned"}
              onValueChange={(v) =>
                handleFieldUpdate({
                  assigneeId: v === "unassigned" ? null : v,
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {members.map((m) => (
                  <SelectItem key={m.userId} value={m.userId}>
                    {m.userId}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Description
            </span>
            <Textarea
              placeholder="Add a description..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => {
                if (description !== (item.description ?? "")) {
                  handleFieldUpdate({
                    description: description || null,
                  })
                }
              }}
              rows={4}
            />
          </div>

          {/* Due date info */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Schedule
            </span>
            <div className="text-sm space-y-1">
              {item.nextDueAt && (
                <p>
                  Next due:{" "}
                  {new Intl.DateTimeFormat("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }).format(new Date(item.nextDueAt))}
                </p>
              )}
              {item.lastCompletedAt && (
                <p className="text-muted-foreground">
                  Last completed:{" "}
                  {new Intl.DateTimeFormat("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }).format(new Date(item.lastCompletedAt))}
                </p>
              )}
            </div>
          </div>

          {/* Completion history */}
          {item.completions.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Completion History
              </span>
              <div className="flex flex-col gap-1">
                {item.completions.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between text-sm text-muted-foreground"
                  >
                    <span>{c.completedById}</span>
                    <span>
                      {new Intl.DateTimeFormat("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      }).format(new Date(c.completedAt))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between border-t pt-4 mt-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  Delete item
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this maintenance item?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will also delete all completion history. This can&apos;t be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDelete}>
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <span className="text-xs text-muted-foreground">
              Created{" "}
              {new Intl.DateTimeFormat("en-US", {
                month: "short",
                day: "numeric",
              }).format(new Date(item.createdAt))}
            </span>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
```

**Step 2: Commit**

```bash
git add src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx
git commit -m "feat(maintenance): add detail sheet component"
```

---

### Task 7: Create the Create Maintenance Dialog

**Files:**
- Create: `src/app/(app)/maintenance/_components/create-maintenance-dialog.tsx`

**Step 1: Write the create dialog**

```tsx
"use client"

import { useState, useTransition } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { createMaintenanceItem } from "@/features/maintenance/actions"

const SEASON_LABELS: Record<string, string> = {
  spring: "Spring",
  summer: "Summer",
  fall: "Fall",
  winter: "Winter",
}

export function CreateMaintenanceDialog({
  members,
  onClose,
}: {
  members: { userId: string; role: string }[]
  onClose: () => void
}) {
  const [isPending, startTransition] = useTransition()
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [intervalType, setIntervalType] = useState<"days" | "months" | "seasonal">("months")
  const [intervalValue, setIntervalValue] = useState(3)
  const [season, setSeason] = useState<"spring" | "summer" | "fall" | "winter">("spring")
  const [assigneeId, setAssigneeId] = useState<string | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return

    startTransition(async () => {
      await createMaintenanceItem({
        title,
        description: description || null,
        intervalType,
        intervalValue: intervalType === "seasonal" ? null : intervalValue,
        season: intervalType === "seasonal" ? season : null,
        assigneeId,
      })
      onClose()
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Maintenance Item</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Title */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">Title</span>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Clean pool filter"
              required
            />
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Description (optional)
            </span>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add details..."
              rows={3}
            />
          </div>

          {/* Interval type */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Repeat Every
            </span>
            <Select
              value={intervalType}
              onValueChange={(v) => setIntervalType(v as "days" | "months" | "seasonal")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="days">Days</SelectItem>
                <SelectItem value="months">Months</SelectItem>
                <SelectItem value="seasonal">Seasonal</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Interval value */}
          {intervalType !== "seasonal" && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                Interval ({intervalType})
              </span>
              <Input
                type="number"
                min={1}
                value={intervalValue}
                onChange={(e) => setIntervalValue(parseInt(e.target.value, 10) || 1)}
              />
            </div>
          )}

          {/* Season */}
          {intervalType === "seasonal" && (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Season</span>
              <Select
                value={season}
                onValueChange={(v) => setSeason(v as "spring" | "summer" | "fall" | "winter")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SEASON_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Assignee */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Assignee (optional)
            </span>
            <Select
              value={assigneeId ?? "unassigned"}
              onValueChange={(v) => setAssigneeId(v === "unassigned" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {members.map((m) => (
                  <SelectItem key={m.userId} value={m.userId}>
                    {m.userId}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !title.trim()}>
              {isPending ? "Adding..." : "Add Item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
```

**Step 2: Commit**

```bash
git add src/app/(app)/maintenance/_components/create-maintenance-dialog.tsx
git commit -m "feat(maintenance): add create maintenance dialog"
```

---

### Task 8: Verify Full Build

**Step 1: Run lint**

Run: `bun lint`
Expected: No errors (warnings acceptable)

**Step 2: Run build**

Run: `bun build`
Expected: Build succeeds with no errors

**Step 3: Fix any issues found**

Address lint or type errors if any.

**Step 4: Commit any fixes**

```bash
git add -A
git commit -m "fix(maintenance): address build issues"
```

---

### Task 9: Manual Smoke Test

**Step 1: Start the dev server**

Run: `bun dev`

**Step 2: Test the following in the browser**

1. Navigate to `/maintenance` — see the timeline with seeded items grouped by urgency
2. Click "Add Item" — create a custom maintenance item with a monthly interval
3. Click a maintenance item — detail sheet opens with editable fields
4. Click "Mark as Completed" — item recalculates next due date and shows in correct urgency group
5. Open a completed item — completion history shows at the bottom
6. Edit an item's interval type/value — nextDueAt updates
7. Delete an item — item removed, confirmation dialog works

**Step 3: Final commit if any fixes**

```bash
git add -A
git commit -m "fix(maintenance): address smoke test issues"
```
