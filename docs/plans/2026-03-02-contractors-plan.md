# Contractors Feature Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build CRUD for contractors with a table list, search, inline-editing detail sheet, and multi-select contractor linking in task and maintenance detail sheets.

**Architecture:** Server actions + queries in `src/features/contractors/`, client components in `src/app/(app)/contractors/_components/`, URL-driven detail sheet. Linking via junction tables `taskContractors` and `maintenanceContractors`.

**Tech Stack:** Drizzle ORM, Next.js server actions, shadcn/ui (Sheet, Input, Textarea, Badge, AlertDialog, Button), lucide-react icons, `useTransition` for optimistic updates.

---

### Task 1: Create contractor queries

**Files:**
- Create: `src/features/contractors/queries.ts`

**Step 1: Create the queries file**

```ts
import { eq, and, or, ilike, asc } from "drizzle-orm"
import { db } from "@/db"
import { contractors, taskContractors, maintenanceContractors } from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"

export async function getContractors(search?: string) {
  const { homeId } = await requireAuth()

  const conditions = [eq(contractors.homeId, homeId)]

  if (search?.trim()) {
    const term = `%${search.trim()}%`
    conditions.push(
      or(
        ilike(contractors.name, term),
        ilike(contractors.company, term),
        ilike(contractors.specialty, term),
      )!
    )
  }

  return db
    .select()
    .from(contractors)
    .where(and(...conditions))
    .orderBy(asc(contractors.name))
}

export async function getContractor(id: string) {
  const { homeId } = await requireAuth()

  return db.query.contractors.findFirst({
    where: and(eq(contractors.id, id), eq(contractors.homeId, homeId)),
  }) ?? null
}

export async function getContractorsForTask(taskId: string) {
  const { homeId } = await requireAuth()

  return db
    .select({ contractor: contractors })
    .from(taskContractors)
    .innerJoin(contractors, eq(taskContractors.contractorId, contractors.id))
    .where(
      and(
        eq(taskContractors.taskId, taskId),
        eq(contractors.homeId, homeId),
      )
    )
    .then((rows) => rows.map((r) => r.contractor))
}

export async function getContractorsForMaintenance(maintenanceItemId: string) {
  const { homeId } = await requireAuth()

  return db
    .select({ contractor: contractors })
    .from(maintenanceContractors)
    .innerJoin(contractors, eq(maintenanceContractors.contractorId, contractors.id))
    .where(
      and(
        eq(maintenanceContractors.maintenanceItemId, maintenanceItemId),
        eq(contractors.homeId, homeId),
      )
    )
    .then((rows) => rows.map((r) => r.contractor))
}
```

**Step 2: Commit**

```bash
git add src/features/contractors/queries.ts
git commit -m "feat: add contractor queries with search and linking lookups"
```

---

### Task 2: Create contractor actions

**Files:**
- Create: `src/features/contractors/actions.ts`

**Step 1: Create the actions file**

```ts
"use server"

import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/db"
import { contractors, taskContractors, maintenanceContractors, tasks, maintenanceItems } from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"

export async function createContractor(data: {
  name: string
  company?: string
  phone?: string
  email?: string
  specialty?: string
  notes?: string
}) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot create contractors")

  const trimmed = data.name.trim()
  if (!trimmed) throw new Error("Name is required")

  const [contractor] = await db
    .insert(contractors)
    .values({
      homeId,
      name: trimmed,
      company: data.company?.trim() || null,
      phone: data.phone?.trim() || null,
      email: data.email?.trim() || null,
      specialty: data.specialty?.trim() || null,
      notes: data.notes?.trim() || null,
    })
    .returning()

  revalidatePath("/contractors")
  return contractor
}

export async function updateContractor(
  id: string,
  fields: {
    name?: string
    company?: string | null
    phone?: string | null
    email?: string | null
    specialty?: string | null
    notes?: string | null
  }
) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot edit contractors")

  if (fields.name !== undefined && fields.name.trim() === "") {
    throw new Error("Name cannot be empty")
  }

  const existing = await db.query.contractors.findFirst({
    where: and(eq(contractors.id, id), eq(contractors.homeId, homeId)),
  })
  if (!existing) throw new Error("Contractor not found")

  await db
    .update(contractors)
    .set({
      ...(fields.name !== undefined && { name: fields.name.trim() }),
      ...(fields.company !== undefined && { company: fields.company }),
      ...(fields.phone !== undefined && { phone: fields.phone }),
      ...(fields.email !== undefined && { email: fields.email }),
      ...(fields.specialty !== undefined && { specialty: fields.specialty }),
      ...(fields.notes !== undefined && { notes: fields.notes }),
    })
    .where(eq(contractors.id, id))

  revalidatePath("/contractors")
}

export async function deleteContractor(id: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot delete contractors")

  const existing = await db.query.contractors.findFirst({
    where: and(eq(contractors.id, id), eq(contractors.homeId, homeId)),
  })
  if (!existing) throw new Error("Contractor not found")

  await db.delete(contractors).where(eq(contractors.id, id))

  revalidatePath("/contractors")
}

export async function linkContractorToTask(contractorId: string, taskId: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot modify tasks")

  const [contractor, task] = await Promise.all([
    db.query.contractors.findFirst({
      where: and(eq(contractors.id, contractorId), eq(contractors.homeId, homeId)),
    }),
    db.query.tasks.findFirst({
      where: and(eq(tasks.id, taskId), eq(tasks.homeId, homeId)),
    }),
  ])
  if (!contractor) throw new Error("Contractor not found")
  if (!task) throw new Error("Task not found")

  await db
    .insert(taskContractors)
    .values({ taskId, contractorId })
    .onConflictDoNothing()

  revalidatePath("/tasks")
}

export async function unlinkContractorFromTask(contractorId: string, taskId: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot modify tasks")

  await db
    .delete(taskContractors)
    .where(
      and(
        eq(taskContractors.taskId, taskId),
        eq(taskContractors.contractorId, contractorId),
      )
    )

  revalidatePath("/tasks")
}

export async function linkContractorToMaintenance(contractorId: string, maintenanceItemId: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot modify maintenance items")

  const [contractor, item] = await Promise.all([
    db.query.contractors.findFirst({
      where: and(eq(contractors.id, contractorId), eq(contractors.homeId, homeId)),
    }),
    db.query.maintenanceItems.findFirst({
      where: and(eq(maintenanceItems.id, maintenanceItemId), eq(maintenanceItems.homeId, homeId)),
    }),
  ])
  if (!contractor) throw new Error("Contractor not found")
  if (!item) throw new Error("Maintenance item not found")

  await db
    .insert(maintenanceContractors)
    .values({ maintenanceItemId, contractorId })
    .onConflictDoNothing()

  revalidatePath("/maintenance")
}

export async function unlinkContractorFromMaintenance(contractorId: string, maintenanceItemId: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot modify maintenance items")

  await db
    .delete(maintenanceContractors)
    .where(
      and(
        eq(maintenanceContractors.maintenanceItemId, maintenanceItemId),
        eq(maintenanceContractors.contractorId, contractorId),
      )
    )

  revalidatePath("/maintenance")
}
```

**Step 2: Commit**

```bash
git add src/features/contractors/actions.ts
git commit -m "feat: add contractor CRUD and linking actions"
```

---

### Task 3: Create contractor table component

**Files:**
- Create: `src/app/(app)/contractors/_components/contractor-table.tsx`

**Step 1: Create the table component**

This is a client component that renders contractors as table rows. Clicking a row sets `?id=<uuid>` in the URL to open the detail sheet.

```tsx
"use client"

import { useRouter, useSearchParams } from "next/navigation"
import type { contractors } from "@/db/schema"

type Contractor = typeof contractors.$inferSelect

export function ContractorTable({ contractors: data }: { contractors: Contractor[] }) {
  const router = useRouter()
  const searchParams = useSearchParams()

  function openDetail(id: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("id", id)
    router.push(`/contractors?${params.toString()}`, { scroll: false })
  }

  if (data.length === 0) {
    return (
      <p className="text-muted-foreground text-sm text-center py-8">
        No contractors yet. Add your first contractor to get started.
      </p>
    )
  }

  return (
    <div className="overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="text-left font-medium px-3 py-2">Name</th>
            <th className="text-left font-medium px-3 py-2 hidden sm:table-cell">Company</th>
            <th className="text-left font-medium px-3 py-2 hidden md:table-cell">Specialty</th>
            <th className="text-left font-medium px-3 py-2 hidden lg:table-cell">Phone</th>
            <th className="text-left font-medium px-3 py-2 hidden lg:table-cell">Last Service</th>
          </tr>
        </thead>
        <tbody>
          {data.map((c) => (
            <tr
              key={c.id}
              onClick={() => openDetail(c.id)}
              className="border-b cursor-pointer hover:bg-muted/50 transition-colors"
            >
              <td className="px-3 py-2.5 font-medium">{c.name}</td>
              <td className="px-3 py-2.5 text-muted-foreground hidden sm:table-cell">{c.company ?? "—"}</td>
              <td className="px-3 py-2.5 text-muted-foreground hidden md:table-cell">{c.specialty ?? "—"}</td>
              <td className="px-3 py-2.5 text-muted-foreground hidden lg:table-cell">{c.phone ?? "—"}</td>
              <td className="px-3 py-2.5 text-muted-foreground hidden lg:table-cell">
                {c.lastServiceDate
                  ? new Intl.DateTimeFormat("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    }).format(new Date(c.lastServiceDate))
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
```

**Step 2: Commit**

```bash
git add src/app/\(app\)/contractors/_components/contractor-table.tsx
git commit -m "feat: add ContractorTable component"
```

---

### Task 4: Create search bar component

**Files:**
- Create: `src/app/(app)/contractors/_components/search-bar.tsx`

**Step 1: Create the search bar**

Debounces input and updates `?search=` URL param for server-side filtering.

```tsx
"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useRef, useTransition } from "react"
import { Input } from "@/components/ui/input"

export function SearchBar() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function handleChange(value: string) {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString())
      if (value.trim()) {
        params.set("search", value.trim())
      } else {
        params.delete("search")
      }
      params.delete("id")
      startTransition(() => {
        router.push(`/contractors?${params.toString()}`, { scroll: false })
      })
    }, 300)
  }

  return (
    <Input
      type="text"
      placeholder="Search contractors..."
      defaultValue={searchParams.get("search") ?? ""}
      onChange={(e) => handleChange(e.target.value)}
    />
  )
}
```

**Step 2: Commit**

```bash
git add src/app/\(app\)/contractors/_components/search-bar.tsx
git commit -m "feat: add contractor SearchBar with debounced URL filtering"
```

---

### Task 5: Create contractor detail sheet

**Files:**
- Create: `src/app/(app)/contractors/_components/contractor-detail-sheet.tsx`

**Step 1: Create the detail sheet**

Follows the same pattern as `TaskDetailSheet` — opens when `?id=` is in URL, inline editing on blur, delete with AlertDialog. For `?id=new`, shows create mode.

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
  createContractor,
  updateContractor,
  deleteContractor,
} from "@/features/contractors/actions"
import type { contractors } from "@/db/schema"

type Contractor = typeof contractors.$inferSelect

export function ContractorDetailSheet({
  contractor,
}: {
  contractor: Contractor | "new"
}) {
  const isNew = contractor === "new"
  const router = useRouter()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()

  const [name, setName] = useState(isNew ? "" : contractor.name)
  const [company, setCompany] = useState(isNew ? "" : contractor.company ?? "")
  const [phone, setPhone] = useState(isNew ? "" : contractor.phone ?? "")
  const [email, setEmail] = useState(isNew ? "" : contractor.email ?? "")
  const [specialty, setSpecialty] = useState(isNew ? "" : contractor.specialty ?? "")
  const [notes, setNotes] = useState(isNew ? "" : contractor.notes ?? "")

  function close() {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("id")
    router.push(`/contractors?${params.toString()}`, { scroll: false })
  }

  function handleFieldUpdate(fields: Parameters<typeof updateContractor>[1]) {
    if (isNew) return
    startTransition(async () => {
      await updateContractor(contractor.id, fields)
    })
  }

  function handleCreate() {
    if (!name.trim()) return
    startTransition(async () => {
      const created = await createContractor({
        name: name.trim(),
        company: company.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        specialty: specialty.trim() || undefined,
        notes: notes.trim() || undefined,
      })
      const params = new URLSearchParams(searchParams.toString())
      params.set("id", created.id)
      router.push(`/contractors?${params.toString()}`, { scroll: false })
    })
  }

  function handleDelete() {
    if (isNew) return
    startTransition(async () => {
      await deleteContractor(contractor.id)
      close()
    })
  }

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="sr-only">
            {isNew ? "New contractor" : "Contractor details"}
          </SheetTitle>
        </SheetHeader>

        <div className="flex flex-col overflow-y-auto gap-6 px-4">
          {/* Name */}
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => {
              if (!isNew && name.trim() && name !== contractor.name) {
                handleFieldUpdate({ name })
              }
            }}
            placeholder="Contractor name"
            className="text-lg font-semibold border-none shadow-none px-0 focus-visible:ring-0"
          />

          {/* Company */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Company
            </span>
            <Input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              onBlur={() => {
                if (!isNew && company !== (contractor.company ?? "")) {
                  handleFieldUpdate({ company: company || null })
                }
              }}
              placeholder="Company name"
            />
          </div>

          {/* Specialty */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Specialty
            </span>
            <Input
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              onBlur={() => {
                if (!isNew && specialty !== (contractor.specialty ?? "")) {
                  handleFieldUpdate({ specialty: specialty || null })
                }
              }}
              placeholder="e.g. Plumbing, Electrical, HVAC"
            />
          </div>

          {/* Phone */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Phone
            </span>
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onBlur={() => {
                if (!isNew && phone !== (contractor.phone ?? "")) {
                  handleFieldUpdate({ phone: phone || null })
                }
              }}
              placeholder="Phone number"
            />
          </div>

          {/* Email */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Email
            </span>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => {
                if (!isNew && email !== (contractor.email ?? "")) {
                  handleFieldUpdate({ email: email || null })
                }
              }}
              placeholder="Email address"
            />
          </div>

          {/* Notes */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Notes
            </span>
            <Textarea
              placeholder="Add notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => {
                if (!isNew && notes !== (contractor.notes ?? "")) {
                  handleFieldUpdate({ notes: notes || null })
                }
              }}
              rows={4}
            />
          </div>

          {/* Footer */}
          {isNew ? (
            <Button onClick={handleCreate} disabled={!name.trim()}>
              Create Contractor
            </Button>
          ) : (
            <div className="flex items-center justify-between border-t pt-4 mt-2">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm">
                    Delete contractor
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this contractor?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will remove all links to tasks and maintenance items. This can&apos;t be undone.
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
                }).format(new Date(contractor.createdAt))}
              </span>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
```

**Step 2: Commit**

```bash
git add src/app/\(app\)/contractors/_components/contractor-detail-sheet.tsx
git commit -m "feat: add ContractorDetailSheet with inline editing and create mode"
```

---

### Task 6: Update contractors page

**Files:**
- Modify: `src/app/(app)/contractors/page.tsx`

**Step 1: Replace the placeholder page**

Server component that fetches contractors with search filter, renders header with "Add Contractor" button, search bar, table, and detail sheet.

```tsx
import { Suspense } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import { getContractors, getContractor } from "@/features/contractors/queries"
import { ContractorTable } from "./_components/contractor-table"
import { ContractorDetailSheet } from "./_components/contractor-detail-sheet"
import { SearchBar } from "./_components/search-bar"

export default async function ContractorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams

  const [contractorsData, selectedContractor] = await Promise.all([
    getContractors(params.search),
    params.id && params.id !== "new"
      ? getContractor(params.id)
      : Promise.resolve(null),
  ])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Contractors</h1>
        <Button asChild size="sm">
          <Link href="/contractors?id=new">
            <Plus data-icon="inline-start" />
            Add Contractor
          </Link>
        </Button>
      </div>

      <Suspense>
        <SearchBar />
      </Suspense>

      <ContractorTable contractors={contractorsData} />

      {params.id === "new" && <ContractorDetailSheet contractor="new" />}
      {selectedContractor && (
        <ContractorDetailSheet
          key={selectedContractor.id}
          contractor={selectedContractor}
        />
      )}
    </div>
  )
}
```

**Step 2: Verify the page loads**

Run: `bun dev`
Navigate to `/contractors`. Verify:
- "Contractors" heading and "Add Contractor" button visible
- Search bar renders
- Empty state shows if no contractors exist
- Click "Add Contractor" opens create sheet
- Create a contractor, verify it appears in table
- Click row opens detail sheet with editable fields

**Step 3: Commit**

```bash
git add src/app/\(app\)/contractors/page.tsx
git commit -m "feat: build contractors page with table, search, and detail sheet"
```

---

### Task 7: Add contractor linking to task detail sheet

**Files:**
- Modify: `src/app/(app)/tasks/_components/task-detail-sheet.tsx` (replace stubbed "Contractors" section)
- Modify: `src/app/(app)/tasks/_components/task-list.tsx` (pass contractors prop to detail sheet)
- Modify: `src/app/(app)/tasks/page.tsx` (fetch contractors data)

**Step 1: Update the tasks page to fetch contractors**

In `src/app/(app)/tasks/page.tsx`, add `getContractors` import and fetch, then pass to `TaskList`:

Add to imports:
```ts
import { getContractors } from "@/features/contractors/queries"
```

Update the `Promise.all` to include contractors:
```ts
const [tasksData, tags, members, selectedTask, contractorsData] = await Promise.all([
  getTasks(filters),
  getTags(),
  getHomeMembers(),
  params.id ? getTask(params.id) : Promise.resolve(null),
  getContractors(),
])
```

Add `contractors={contractorsData}` prop to `<TaskList>`.

**Step 2: Update TaskList to accept and pass contractors**

In `src/app/(app)/tasks/_components/task-list.tsx`:

Add to the props type:
```ts
contractors: { id: string; name: string; company: string | null; specialty: string | null }[]
```

Pass it to `<TaskDetailSheet>`:
```tsx
<TaskDetailSheet
  key={selectedTask.id}
  task={selectedTask}
  tags={tags}
  members={members}
  contractors={contractors}
/>
```

**Step 3: Update TaskDetailSheet to show contractor linking**

In `src/app/(app)/tasks/_components/task-detail-sheet.tsx`:

Add imports:
```ts
import { Badge } from "@/components/ui/badge"
import {
  linkContractorToTask,
  unlinkContractorFromTask,
} from "@/features/contractors/actions"
```

Add to component props:
```ts
contractors: { id: string; name: string; company: string | null; specialty: string | null }[]
linkedContractors?: { id: string; name: string }[]
```

Add state and handlers:
```ts
const [contractorSearch, setContractorSearch] = useState("")

function handleLinkContractor(contractorId: string) {
  setContractorSearch("")
  startTransition(async () => {
    await linkContractorToTask(contractorId, task.id)
  })
}

function handleUnlinkContractor(contractorId: string) {
  startTransition(async () => {
    await unlinkContractorFromTask(contractorId, task.id)
  })
}
```

Replace the stubbed "Contractors" section (lines 351-368) with:
```tsx
{/* Contractors */}
<div className="flex flex-col gap-1.5">
  <span className="text-xs font-medium text-muted-foreground">
    Contractors
  </span>
  <div className="flex flex-wrap gap-1.5">
    {(linkedContractors ?? []).map((c) => (
      <Badge key={c.id} variant="outline" className="gap-1 cursor-default">
        {c.name}
        <button
          type="button"
          onClick={() => handleUnlinkContractor(c.id)}
          className="hover:opacity-70"
        >
          <XIcon className="size-2.5" />
        </button>
      </Badge>
    ))}
  </div>
  <div className="relative">
    <Input
      type="text"
      placeholder="Link contractor..."
      value={contractorSearch}
      onChange={(e) => setContractorSearch(e.target.value)}
    />
    {contractorSearch && (() => {
      const filtered = contractors.filter(
        (c) =>
          !(linkedContractors ?? []).some((lc) => lc.id === c.id) &&
          (c.name.toLowerCase().includes(contractorSearch.toLowerCase()) ||
            c.company?.toLowerCase().includes(contractorSearch.toLowerCase()) ||
            c.specialty?.toLowerCase().includes(contractorSearch.toLowerCase()))
      )
      return filtered.length > 0 ? (
        <div className="absolute top-full left-0 right-0 z-10 mt-1 rounded-md border bg-popover p-1 shadow-md">
          {filtered.map((c) => (
            <button
              key={c.id}
              type="button"
              className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm hover:bg-accent"
              onClick={() => handleLinkContractor(c.id)}
            >
              <span>{c.name}</span>
              {c.specialty && (
                <span className="text-muted-foreground text-xs">
                  {c.specialty}
                </span>
              )}
            </button>
          ))}
        </div>
      ) : null
    })()}
  </div>
</div>
```

**Step 4: Fetch linked contractors in tasks page**

In `src/app/(app)/tasks/page.tsx`, also fetch linked contractors for the selected task:

Add import:
```ts
import { getContractorsForTask } from "@/features/contractors/queries"
```

After the existing `Promise.all`, add:
```ts
const linkedContractors = selectedTask
  ? await getContractorsForTask(selectedTask.id)
  : []
```

Pass to `TaskList` as `linkedContractors={linkedContractors}`, then pass through to `TaskDetailSheet`.

**Step 5: Commit**

```bash
git add src/app/\(app\)/tasks/page.tsx src/app/\(app\)/tasks/_components/task-list.tsx src/app/\(app\)/tasks/_components/task-detail-sheet.tsx
git commit -m "feat: add contractor linking to task detail sheet"
```

---

### Task 8: Add contractor linking to maintenance detail sheet

**Files:**
- Modify: `src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx`
- Modify: `src/app/(app)/maintenance/page.tsx`

**Step 1: Update maintenance page to fetch contractors**

In `src/app/(app)/maintenance/page.tsx`:

Add imports:
```ts
import { getContractors, getContractorsForMaintenance } from "@/features/contractors/queries"
```

Update `Promise.all` to include contractors:
```ts
const [items, members, selectedItem, contractorsData] = await Promise.all([
  getMaintenanceItems(),
  getHomeMembers(),
  params.id ? getMaintenanceItem(params.id) : Promise.resolve(null),
  getContractors(),
])

const linkedContractors = selectedItem
  ? await getContractorsForMaintenance(selectedItem.id)
  : []
```

Pass `contractors={contractorsData}` and `linkedContractors={linkedContractors}` to `<MaintenanceTimeline>`, which should pass them through to `<MaintenanceDetailSheet>`.

**Step 2: Add contractor section to MaintenanceDetailSheet**

Same pattern as task detail sheet — add props for `contractors` and `linkedContractors`, import linking actions, add search input with dropdown and badge display.

Add imports:
```ts
import { Badge } from "@/components/ui/badge"
import { XIcon } from "lucide-react"
import {
  linkContractorToMaintenance,
  unlinkContractorFromMaintenance,
} from "@/features/contractors/actions"
```

Add to props:
```ts
contractors?: { id: string; name: string; company: string | null; specialty: string | null }[]
linkedContractors?: { id: string; name: string }[]
```

Add contractor section before the "Schedule" section (same markup pattern as Task 7 Step 3, but using `linkContractorToMaintenance`/`unlinkContractorFromMaintenance` with `item.id` instead of `task.id`).

**Step 3: Commit**

```bash
git add src/app/\(app\)/maintenance/page.tsx src/app/\(app\)/maintenance/_components/maintenance-detail-sheet.tsx src/app/\(app\)/maintenance/_components/maintenance-timeline.tsx
git commit -m "feat: add contractor linking to maintenance detail sheet"
```

---

### Task 9: Generate and apply database migration

**Files:**
- Modify: `src/db/migrations/` (auto-generated)

**Step 1: Check if migration is needed**

The `contractors`, `taskContractors`, and `maintenanceContractors` tables are already defined in the schema. Check if they exist in the database:

Run: `bun db:generate`

If it generates a new migration file, apply it:

Run: `bun db:migrate`

If no migration is generated (tables already exist from a prior migration), skip this step.

**Step 2: Commit if migration was generated**

```bash
git add src/db/migrations/
git commit -m "feat: apply contractor tables migration"
```

---

### Task 10: Final verification and lint

**Step 1: Run lint**

Run: `bun lint`
Expected: No new errors from our files.

**Step 2: Full smoke test**

Run `bun dev` and verify:

Contractors page:
- [ ] Table renders with columns
- [ ] "Add Contractor" opens create sheet
- [ ] Create a contractor — appears in table
- [ ] Click row opens detail sheet
- [ ] Edit fields on blur saves
- [ ] Delete with confirmation works
- [ ] Search filters by name/company/specialty

Task linking:
- [ ] Open a task detail sheet
- [ ] Contractors section shows search input
- [ ] Search finds existing contractors
- [ ] Click adds badge
- [ ] X on badge removes link

Maintenance linking:
- [ ] Open a maintenance detail sheet
- [ ] Same contractor linking behavior as tasks

**Step 3: Fix any issues, then commit**

```bash
git add -A
git commit -m "fix: address lint and verification issues"
```

Only run this step if issues were found.
