# Dashboard Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build an actionable dashboard showing greeting, summary cards, and attention lists for tasks and maintenance.

**Architecture:** Single server component page that calls `getDashboardData()` from a new query file. No client-side state needed. Greeting is time-of-day aware using the server's clock. Summary cards link to feature pages. Two-column layout shows the 5 most urgent items from tasks and maintenance.

**Tech Stack:** Next.js server components, Drizzle ORM queries, shadcn/ui Card, Tailwind CSS v4

---

### Task 1: Create dashboard queries

**Files:**
- Create: `src/features/dashboard/queries.ts`

**Step 1: Create the query file**

```ts
import { eq, and, ne, lt, lte, asc, count, sql } from "drizzle-orm"
import { db } from "@/db"
import { tasks, maintenanceItems, homes } from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"

export async function getDashboardData() {
  const { homeId, user } = await requireAuth()

  const now = new Date()
  const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)

  const home = await db.query.homes.findFirst({
    where: eq(homes.id, homeId),
  })

  // Summary counts
  const [openTasksResult] = await db
    .select({ value: count() })
    .from(tasks)
    .where(and(eq(tasks.homeId, homeId), ne(tasks.status, "done")))

  const [overdueTasksResult] = await db
    .select({ value: count() })
    .from(tasks)
    .where(
      and(
        eq(tasks.homeId, homeId),
        ne(tasks.status, "done"),
        lt(tasks.dueDate, now)
      )
    )

  const [upcomingMaintenanceResult] = await db
    .select({ value: count() })
    .from(maintenanceItems)
    .where(
      and(
        eq(maintenanceItems.homeId, homeId),
        lte(maintenanceItems.nextDueAt, in14Days)
      )
    )

  const [overdueMaintenanceResult] = await db
    .select({ value: count() })
    .from(maintenanceItems)
    .where(
      and(
        eq(maintenanceItems.homeId, homeId),
        lt(maintenanceItems.nextDueAt, now)
      )
    )

  // Attention lists — 5 most urgent each
  const urgentTasks = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.homeId, homeId), ne(tasks.status, "done")))
    .orderBy(
      sql`CASE WHEN ${tasks.dueDate} < NOW() THEN 0 ELSE 1 END`,
      asc(tasks.dueDate)
    )
    .limit(5)

  const urgentMaintenance = await db
    .select()
    .from(maintenanceItems)
    .where(eq(maintenanceItems.homeId, homeId))
    .orderBy(
      sql`CASE WHEN ${maintenanceItems.nextDueAt} < NOW() THEN 0 ELSE 1 END`,
      asc(maintenanceItems.nextDueAt)
    )
    .limit(5)

  return {
    userName: user.name,
    homeName: home?.name ?? "Home",
    counts: {
      openTasks: openTasksResult.value,
      overdueTasks: overdueTasksResult.value,
      upcomingMaintenance: upcomingMaintenanceResult.value,
      overdueMaintenance: overdueMaintenanceResult.value,
    },
    urgentTasks,
    urgentMaintenance,
  }
}
```

**Step 2: Verify no TypeScript errors**

Run: `bunx tsc --noEmit --pretty 2>&1 | grep -i "dashboard\|error"`
Expected: No errors related to dashboard queries

**Step 3: Commit**

```bash
git add src/features/dashboard/queries.ts
git commit -m "feat: add dashboard data queries"
```

---

### Task 2: Build the dashboard page

**Files:**
- Modify: `src/app/(app)/dashboard/page.tsx`

**Step 1: Replace the stub dashboard page**

```tsx
import Link from "next/link"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getDashboardData } from "@/features/dashboard/queries"
import {
  ClipboardList,
  AlertTriangle,
  Wrench,
  Clock,
} from "lucide-react"

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

function formatDueDate(date: Date | null): string {
  if (!date) return "No due date"
  const now = new Date()
  const diff = date.getTime() - now.getTime()
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24))
  if (days < 0) return `${Math.abs(days)}d overdue`
  if (days === 0) return "Due today"
  if (days === 1) return "Due tomorrow"
  return `Due in ${days}d`
}

const priorityColors: Record<string, string> = {
  high: "text-red-600",
  medium: "text-amber-600",
  low: "text-blue-600",
  none: "text-muted-foreground",
}

export default async function DashboardPage() {
  const data = await getDashboardData()
  const greeting = getGreeting()
  const firstName = data.userName?.split(" ")[0] ?? "there"

  return (
    <div className="flex flex-col gap-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-semibold">
          {greeting}, {firstName}
        </h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          {data.homeName}
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Link href="/tasks">
          <Card className="transition-colors hover:bg-muted/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">
                Open tasks
              </CardTitle>
              <ClipboardList className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data.counts.openTasks}</div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/tasks">
          <Card className="transition-colors hover:bg-muted/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">
                Overdue tasks
              </CardTitle>
              <AlertTriangle className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data.counts.overdueTasks}</div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/maintenance">
          <Card className="transition-colors hover:bg-muted/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">
                Upcoming maintenance
              </CardTitle>
              <Clock className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {data.counts.upcomingMaintenance}
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/maintenance">
          <Card className="transition-colors hover:bg-muted/50">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">
                Overdue maintenance
              </CardTitle>
              <Wrench className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {data.counts.overdueMaintenance}
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Attention lists */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Tasks due soon */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Tasks due soon</CardTitle>
            <Link
              href="/tasks"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {data.urgentTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No tasks yet.{" "}
                <Link href="/tasks" className="underline underline-offset-4 hover:text-foreground">
                  Create your first task
                </Link>
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.urgentTasks.map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-medium truncate">
                        {task.title}
                      </span>
                      <span className={`text-xs ${
                        task.dueDate && task.dueDate < new Date()
                          ? "text-red-600"
                          : "text-muted-foreground"
                      }`}>
                        {formatDueDate(task.dueDate)}
                      </span>
                    </div>
                    {task.priority !== "none" && (
                      <span className={`text-xs font-medium shrink-0 ${priorityColors[task.priority]}`}>
                        {task.priority}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Maintenance coming up */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Maintenance coming up</CardTitle>
            <Link
              href="/maintenance"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {data.urgentMaintenance.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No maintenance items yet.{" "}
                <Link href="/maintenance" className="underline underline-offset-4 hover:text-foreground">
                  Add your first item
                </Link>
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.urgentMaintenance.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-medium truncate">
                        {item.title}
                      </span>
                      <span className={`text-xs ${
                        item.nextDueAt && item.nextDueAt < new Date()
                          ? "text-red-600"
                          : "text-muted-foreground"
                      }`}>
                        {formatDueDate(item.nextDueAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
```

**Step 2: Verify build**

Run: `bun lint`
Expected: No new errors

**Step 3: Commit**

```bash
git add src/app/(app)/dashboard/page.tsx
git commit -m "feat: build dashboard with greeting, summary cards, and attention lists"
```

---

### Task 3: Visual polish and verify

**Step 1: Run dev server and visually check**

Run: `bun dev`

Verify:
- Greeting shows correct time-of-day and user's first name
- Home name appears as subtitle
- 4 summary cards display in 2x2 grid (4-col on lg)
- Cards are clickable and navigate to correct pages
- Two attention columns show side by side on desktop, stacked on mobile
- Empty states show "Create your first..." prompts when no data
- Overdue dates show in red
- Priority badges display on tasks

**Step 2: Commit any polish tweaks, if needed**
