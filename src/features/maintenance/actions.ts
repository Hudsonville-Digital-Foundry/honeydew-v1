"use server"

import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/db"
import { maintenanceItems, maintenanceCompletions, maintenanceRemindersSent } from "@/db/schema"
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

  if (
    (data.intervalType === "days" || data.intervalType === "months") &&
    (!data.intervalValue || data.intervalValue <= 0)
  ) {
    throw new Error("A positive interval value is required for days/months schedules")
  }

  if (data.intervalType === "seasonal" && !data.season) {
    throw new Error("A season is required for seasonal schedules")
  }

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

    if (
      (intervalType === "days" || intervalType === "months") &&
      (!intervalValue || intervalValue <= 0)
    ) {
      throw new Error("A positive interval value is required for days/months schedules")
    }

    if (intervalType === "seasonal" && !season) {
      throw new Error("A season is required for seasonal schedules")
    }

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
      completedAt: now,
    })

    await tx
      .update(maintenanceItems)
      .set({ lastCompletedAt: now, nextDueAt })
      .where(eq(maintenanceItems.id, id))

    // Clear sent reminders so the next cycle gets fresh notifications
    await tx
      .delete(maintenanceRemindersSent)
      .where(eq(maintenanceRemindersSent.maintenanceItemId, id))
  })

  revalidatePath("/maintenance")
}
