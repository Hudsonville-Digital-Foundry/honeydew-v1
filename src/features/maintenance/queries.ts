import { eq, asc } from "drizzle-orm"
import { db } from "@/db"
import { maintenanceItems, maintenanceCompletions, homeMembers, user } from "@/db/schema"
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
    .select({
      userId: homeMembers.userId,
      role: homeMembers.role,
      userName: user.name,
    })
    .from(homeMembers)
    .innerJoin(user, eq(homeMembers.userId, user.id))
    .where(eq(homeMembers.homeId, homeId))
}
