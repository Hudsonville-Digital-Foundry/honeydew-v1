import { eq, and, ne, lt, lte, gte, asc, count, sql } from "drizzle-orm"
import { db } from "@/db"
import { tasks, maintenanceItems, homes } from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"

export async function getDashboardData() {
  const { user, homeId } = await requireAuth()

  const now = new Date()
  const fourteenDaysFromNow = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)

  const [
    home,
    [openTasksResult],
    [overdueTasksResult],
    [upcomingMaintenanceResult],
    [overdueMaintenanceResult],
    urgentTasks,
    urgentMaintenance,
  ] = await Promise.all([
    // Home name
    db.query.homes.findFirst({
      where: eq(homes.id, homeId),
      columns: { name: true },
    }),

    // Open tasks count (status !== "done")
    db
      .select({ value: count() })
      .from(tasks)
      .where(and(eq(tasks.homeId, homeId), ne(tasks.status, "done"))),

    // Overdue tasks count (dueDate < now AND status !== "done")
    db
      .select({ value: count() })
      .from(tasks)
      .where(
        and(
          eq(tasks.homeId, homeId),
          ne(tasks.status, "done"),
          lt(tasks.dueDate, now)
        )
      ),

    // Upcoming maintenance count (due within 14 days, excluding already overdue)
    db
      .select({ value: count() })
      .from(maintenanceItems)
      .where(
        and(
          eq(maintenanceItems.homeId, homeId),
          gte(maintenanceItems.nextDueAt, now),
          lte(maintenanceItems.nextDueAt, fourteenDaysFromNow)
        )
      ),

    // Overdue maintenance count (nextDueAt < now)
    db
      .select({ value: count() })
      .from(maintenanceItems)
      .where(
        and(
          eq(maintenanceItems.homeId, homeId),
          lt(maintenanceItems.nextDueAt, now)
        )
      ),

    // 5 most urgent tasks (overdue first, then ascending dueDate)
    db
      .select({
        id: tasks.id,
        title: tasks.title,
        dueDate: tasks.dueDate,
        priority: tasks.priority,
      })
      .from(tasks)
      .where(and(eq(tasks.homeId, homeId), ne(tasks.status, "done")))
      .orderBy(
        sql`CASE WHEN ${tasks.dueDate} < ${now} THEN 0 ELSE 1 END`,
        asc(tasks.dueDate)
      )
      .limit(5),

    // 5 most urgent maintenance items (overdue first, then ascending nextDueAt)
    db
      .select({
        id: maintenanceItems.id,
        title: maintenanceItems.title,
        nextDueAt: maintenanceItems.nextDueAt,
      })
      .from(maintenanceItems)
      .where(eq(maintenanceItems.homeId, homeId))
      .orderBy(
        sql`CASE WHEN ${maintenanceItems.nextDueAt} < ${now} THEN 0 ELSE 1 END`,
        asc(maintenanceItems.nextDueAt)
      )
      .limit(5),
  ])

  return {
    userName: user.name,
    homeName: home?.name ?? "My Home",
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
