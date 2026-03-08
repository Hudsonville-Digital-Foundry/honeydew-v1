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

  // Verify contractor belongs to this home
  const [existing] = await db
    .select()
    .from(contractors)
    .where(and(eq(contractors.id, id), eq(contractors.homeId, homeId)))
    .limit(1)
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

  const [existing] = await db
    .select()
    .from(contractors)
    .where(and(eq(contractors.id, id), eq(contractors.homeId, homeId)))
    .limit(1)
  if (!existing) throw new Error("Contractor not found")

  await db.delete(contractors).where(eq(contractors.id, id))

  revalidatePath("/contractors")
}

export async function linkContractorToTask(contractorId: string, taskId: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot modify tasks")

  const [[contractor], [task]] = await Promise.all([
    db.select().from(contractors).where(and(eq(contractors.id, contractorId), eq(contractors.homeId, homeId))).limit(1),
    db.select().from(tasks).where(and(eq(tasks.id, taskId), eq(tasks.homeId, homeId))).limit(1),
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

  const [[contractor], [item]] = await Promise.all([
    db.select().from(contractors).where(and(eq(contractors.id, contractorId), eq(contractors.homeId, homeId))).limit(1),
    db.select().from(maintenanceItems).where(and(eq(maintenanceItems.id, maintenanceItemId), eq(maintenanceItems.homeId, homeId))).limit(1),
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
