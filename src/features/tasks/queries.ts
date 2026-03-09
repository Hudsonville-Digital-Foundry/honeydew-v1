import { eq, and, desc, sql, inArray } from "drizzle-orm"
import { db } from "@/db"
import { tasks, taskTags, taskTagMap, homeMembers, user } from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"

export type TaskWithTags = typeof tasks.$inferSelect & {
  tags: (typeof taskTags.$inferSelect)[]
}

type TaskStatus = typeof tasks.$inferSelect.status
type TaskPriority = typeof tasks.$inferSelect.priority

export async function getTasks(filters?: {
  status?: TaskStatus
  priority?: TaskPriority
  assigneeId?: string
  tagId?: string
}) {
  const { homeId } = await requireAuth()

  const conditions = [eq(tasks.homeId, homeId)]

  if (filters?.status) {
    conditions.push(eq(tasks.status, filters.status))
  }
  if (filters?.priority) {
    conditions.push(eq(tasks.priority, filters.priority))
  }
  if (filters?.assigneeId) {
    conditions.push(eq(tasks.assigneeId, filters.assigneeId))
  }

  let taskIds: string[] | undefined
  if (filters?.tagId) {
    const tagged = await db
      .select({ taskId: taskTagMap.taskId })
      .from(taskTagMap)
      .where(eq(taskTagMap.tagId, filters.tagId))
    taskIds = tagged.map((t) => t.taskId)
    if (taskIds.length === 0) return []
    conditions.push(inArray(tasks.id, taskIds))
  }

  const allTasks = await db
    .select()
    .from(tasks)
    .where(and(...conditions))
    .orderBy(
      sql`CASE ${tasks.priority}
        WHEN 'high' THEN 0
        WHEN 'medium' THEN 1
        WHEN 'low' THEN 2
        WHEN 'none' THEN 3
      END`,
      desc(tasks.createdAt)
    )

  if (allTasks.length === 0) return []

  // Fetch tags for all tasks in one query
  const allTaskIds = allTasks.map((t) => t.id)
  const tagMaps = await db
    .select({
      taskId: taskTagMap.taskId,
      tag: taskTags,
    })
    .from(taskTagMap)
    .innerJoin(taskTags, eq(taskTagMap.tagId, taskTags.id))
    .where(and(inArray(taskTagMap.taskId, allTaskIds), eq(taskTags.homeId, homeId)))

  const tagsByTaskId = new Map<string, (typeof taskTags.$inferSelect)[]>()
  for (const row of tagMaps) {
    const existing = tagsByTaskId.get(row.taskId) ?? []
    existing.push(row.tag)
    tagsByTaskId.set(row.taskId, existing)
  }

  return allTasks.map((task) => ({
    ...task,
    tags: tagsByTaskId.get(task.id) ?? [],
  })) satisfies TaskWithTags[]
}

export async function getTask(id: string) {
  const { homeId } = await requireAuth()

  const task = await db.query.tasks.findFirst({
    where: and(eq(tasks.id, id), eq(tasks.homeId, homeId)),
  })

  if (!task) return null

  const tagMaps = await db
    .select({ tag: taskTags })
    .from(taskTagMap)
    .innerJoin(taskTags, eq(taskTagMap.tagId, taskTags.id))
    .where(and(eq(taskTagMap.taskId, id), eq(taskTags.homeId, homeId)))

  return {
    ...task,
    tags: tagMaps.map((t) => t.tag),
  } satisfies TaskWithTags
}

export async function getTags() {
  const { homeId } = await requireAuth()
  return db
    .select()
    .from(taskTags)
    .where(eq(taskTags.homeId, homeId))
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
