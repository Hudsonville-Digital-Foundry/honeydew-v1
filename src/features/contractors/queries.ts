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

  const result = await db
    .select()
    .from(contractors)
    .where(and(eq(contractors.id, id), eq(contractors.homeId, homeId)))
    .limit(1)

  return result[0] ?? null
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
