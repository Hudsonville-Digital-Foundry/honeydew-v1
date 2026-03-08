import { eq, and, desc, ilike, sum } from "drizzle-orm"
import { db } from "@/db"
import {
  documents,
  taskDocuments,
  maintenanceDocuments,
  contractorDocuments,
  tasks,
  maintenanceItems,
  contractors,
} from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"
import { FREE_TIER_LIMIT } from "@/features/documents/constants"

export type Document = typeof documents.$inferSelect

export type DocumentCategory = NonNullable<Document["category"]>

export type DocumentWithLinks = Document & {
  linkedTasks: { id: string; title: string }[]
  linkedMaintenance: { id: string; title: string }[]
  linkedContractors: { id: string; name: string }[]
}

export async function getDocuments(filters?: {
  category?: DocumentCategory
  search?: string
}) {
  const { homeId } = await requireAuth()

  const conditions = [
    eq(documents.homeId, homeId),
    eq(documents.uploadStatus, "complete"),
  ]

  if (filters?.category) {
    conditions.push(eq(documents.category, filters.category))
  }
  if (filters?.search) {
    conditions.push(ilike(documents.title, `%${filters.search}%`))
  }

  return db
    .select()
    .from(documents)
    .where(and(...conditions))
    .orderBy(desc(documents.createdAt))
}

export async function getDocument(id: string): Promise<DocumentWithLinks | null> {
  const { homeId } = await requireAuth()

  const doc = await db.query.documents.findFirst({
    where: and(
      eq(documents.id, id),
      eq(documents.homeId, homeId),
      eq(documents.uploadStatus, "complete")
    ),
  })

  if (!doc) return null

  const [linkedTasks, linkedMaintenance, linkedContractors] = await Promise.all([
    db
      .select({ id: tasks.id, title: tasks.title })
      .from(taskDocuments)
      .innerJoin(tasks, eq(taskDocuments.taskId, tasks.id))
      .where(and(eq(taskDocuments.documentId, id), eq(tasks.homeId, homeId))),
    db
      .select({ id: maintenanceItems.id, title: maintenanceItems.title })
      .from(maintenanceDocuments)
      .innerJoin(
        maintenanceItems,
        eq(maintenanceDocuments.maintenanceItemId, maintenanceItems.id)
      )
      .where(and(eq(maintenanceDocuments.documentId, id), eq(maintenanceItems.homeId, homeId))),
    db
      .select({ id: contractors.id, name: contractors.name })
      .from(contractorDocuments)
      .innerJoin(
        contractors,
        eq(contractorDocuments.contractorId, contractors.id)
      )
      .where(and(eq(contractorDocuments.documentId, id), eq(contractors.homeId, homeId))),
  ])

  return { ...doc, linkedTasks, linkedMaintenance, linkedContractors }
}

export async function getStorageUsage(): Promise<{
  usedBytes: number
  limitBytes: number
}> {
  const { homeId } = await requireAuth()

  const [result] = await db
    .select({ total: sum(documents.fileSize) })
    .from(documents)
    .where(
      and(
        eq(documents.homeId, homeId),
        eq(documents.uploadStatus, "complete")
      )
    )

  return {
    usedBytes: Number(result?.total ?? 0),
    limitBytes: FREE_TIER_LIMIT,
  }
}

export async function getTaskOptions() {
  const { homeId } = await requireAuth()
  return db
    .select({ id: tasks.id, title: tasks.title })
    .from(tasks)
    .where(eq(tasks.homeId, homeId))
    .orderBy(desc(tasks.createdAt))
}

export async function getMaintenanceOptions() {
  const { homeId } = await requireAuth()
  return db
    .select({ id: maintenanceItems.id, title: maintenanceItems.title })
    .from(maintenanceItems)
    .where(eq(maintenanceItems.homeId, homeId))
    .orderBy(desc(maintenanceItems.createdAt))
}

export async function getContractorOptions() {
  const { homeId } = await requireAuth()
  return db
    .select({ id: contractors.id, name: contractors.name })
    .from(contractors)
    .where(eq(contractors.homeId, homeId))
    .orderBy(desc(contractors.createdAt))
}
