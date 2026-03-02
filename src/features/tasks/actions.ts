"use server"

import { eq, and, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/db"
import { tasks, taskTags, taskTagMap } from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"

const TAG_COLORS = [
  "#6b7280", "#ef4444", "#f97316", "#eab308",
  "#22c55e", "#06b6d4", "#3b82f6", "#8b5cf6",
]

export async function createTask(title: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot create tasks")

  const trimmed = title.trim()
  if (!trimmed) throw new Error("Title is required")

  const [task] = await db
    .insert(tasks)
    .values({
      homeId,
      title: trimmed,
      status: "todo",
      priority: "none",
    })
    .returning()

  revalidatePath("/tasks")
  return task
}

const VALID_STATUSES = ["todo", "in_progress", "waiting", "done"] as const
const VALID_PRIORITIES = ["none", "low", "medium", "high"] as const

type TaskStatus = (typeof VALID_STATUSES)[number]
type TaskPriority = (typeof VALID_PRIORITIES)[number]

export async function updateTask(
  id: string,
  fields: {
    title?: string
    description?: string | null
    status?: TaskStatus
    priority?: TaskPriority
    assigneeId?: string | null
    dueDate?: Date | null
  }
) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot edit tasks")

  if (fields.status !== undefined && !VALID_STATUSES.includes(fields.status)) {
    throw new Error(`Invalid status: ${fields.status}`)
  }
  if (fields.priority !== undefined && !VALID_PRIORITIES.includes(fields.priority)) {
    throw new Error(`Invalid priority: ${fields.priority}`)
  }
  if (fields.title !== undefined && fields.title.trim() === "") {
    throw new Error("Title cannot be empty")
  }

  // Verify task belongs to this home
  const existing = await db.query.tasks.findFirst({
    where: and(eq(tasks.id, id), eq(tasks.homeId, homeId)),
  })
  if (!existing) throw new Error("Task not found")

  await db
    .update(tasks)
    .set({
      ...(fields.title !== undefined && { title: fields.title.trim() }),
      ...(fields.description !== undefined && { description: fields.description }),
      ...(fields.status !== undefined && { status: fields.status }),
      ...(fields.priority !== undefined && { priority: fields.priority }),
      ...(fields.assigneeId !== undefined && { assigneeId: fields.assigneeId }),
      ...(fields.dueDate !== undefined && { dueDate: fields.dueDate }),
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, id))

  revalidatePath("/tasks")
}

export async function deleteTask(id: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot delete tasks")

  const existing = await db.query.tasks.findFirst({
    where: and(eq(tasks.id, id), eq(tasks.homeId, homeId)),
  })
  if (!existing) throw new Error("Task not found")

  await db.delete(tasks).where(eq(tasks.id, id))

  revalidatePath("/tasks")
}

export async function createTag(name: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot create tags")

  const trimmed = name.trim()
  if (!trimmed) throw new Error("Tag name is required")

  // Case-insensitive lookup in SQL — avoids loading all tags into JS
  const [existing] = await db
    .select()
    .from(taskTags)
    .where(
      and(
        eq(taskTags.homeId, homeId),
        sql`lower(${taskTags.name}) = lower(${trimmed})`
      )
    )
    .limit(1)
  if (existing) return existing

  // Count existing tags to assign a color
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(taskTags)
    .where(eq(taskTags.homeId, homeId))

  // Auto-assign color based on count
  const color = TAG_COLORS[count % TAG_COLORS.length]

  // Insert with conflict handling for concurrent requests hitting the unique index
  const [tag] = await db
    .insert(taskTags)
    .values({ homeId, name: trimmed, color })
    .onConflictDoNothing()
    .returning()

  if (!tag) {
    // Concurrent request inserted the same tag; return the existing one
    const [conflict] = await db
      .select()
      .from(taskTags)
      .where(
        and(
          eq(taskTags.homeId, homeId),
          sql`lower(${taskTags.name}) = lower(${trimmed})`
        )
      )
      .limit(1)
    if (!conflict) throw new Error("Failed to create or find tag")
    return conflict
  }

  revalidatePath("/tasks")
  return tag
}

export async function addTagToTask(taskId: string, tagId: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot modify tasks")

  // Verify both task and tag belong to this home
  const [task, tag] = await Promise.all([
    db.query.tasks.findFirst({
      where: and(eq(tasks.id, taskId), eq(tasks.homeId, homeId)),
    }),
    db.query.taskTags.findFirst({
      where: and(eq(taskTags.id, tagId), eq(taskTags.homeId, homeId)),
    }),
  ])
  if (!task) throw new Error("Task not found")
  if (!tag) throw new Error("Tag not found")

  // Insert (ignore if already exists)
  await db
    .insert(taskTagMap)
    .values({ taskId, tagId })
    .onConflictDoNothing()

  revalidatePath("/tasks")
}

export async function removeTagFromTask(taskId: string, tagId: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot modify tasks")

  const [task, tag] = await Promise.all([
    db.query.tasks.findFirst({
      where: and(eq(tasks.id, taskId), eq(tasks.homeId, homeId)),
    }),
    db.query.taskTags.findFirst({
      where: and(eq(taskTags.id, tagId), eq(taskTags.homeId, homeId)),
    }),
  ])
  if (!task) throw new Error("Task not found")
  if (!tag) throw new Error("Tag not found")

  await db
    .delete(taskTagMap)
    .where(and(eq(taskTagMap.taskId, taskId), eq(taskTagMap.tagId, tagId)))

  revalidatePath("/tasks")
}
