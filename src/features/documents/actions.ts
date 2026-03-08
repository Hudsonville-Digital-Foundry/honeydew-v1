"use server"

import { eq, and, sum } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/db"
import {
  documents,
  taskDocuments,
  maintenanceDocuments,
  contractorDocuments,
} from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"
import { getUploadUrl, getDownloadUrl, deleteObject } from "@/lib/r2"

const FREE_TIER_LIMIT = 100 * 1024 * 1024 // 100 MB
const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB

const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
]

const VALID_CATEGORIES = [
  "warranty",
  "manual",
  "receipt",
  "permit",
  "other",
] as const

type DocumentCategory = (typeof VALID_CATEGORIES)[number]

export async function requestUpload(input: {
  filename: string
  fileSize: number
  mimeType: string
  category?: DocumentCategory
  title?: string
}) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot upload documents")

  if (!ALLOWED_MIME_TYPES.includes(input.mimeType)) {
    throw new Error("File type not allowed")
  }

  if (input.fileSize > MAX_FILE_SIZE) {
    throw new Error("File exceeds 10 MB limit")
  }

  const [usage] = await db
    .select({ total: sum(documents.fileSize) })
    .from(documents)
    .where(
      and(
        eq(documents.homeId, homeId),
        eq(documents.uploadStatus, "complete")
      )
    )

  const currentUsage = Number(usage?.total ?? 0)
  if (currentUsage + input.fileSize > FREE_TIER_LIMIT) {
    throw new Error(
      `Storage limit exceeded. Used: ${Math.round(currentUsage / 1024 / 1024)} MB of ${Math.round(FREE_TIER_LIMIT / 1024 / 1024)} MB`
    )
  }

  const category = input.category ?? "other"
  if (!VALID_CATEGORIES.includes(category)) {
    throw new Error("Invalid category")
  }

  const title = input.title?.trim() || input.filename.replace(/\.[^/.]+$/, "")

  const [doc] = await db
    .insert(documents)
    .values({
      homeId,
      title,
      fileUrl: "",
      fileSize: input.fileSize,
      mimeType: input.mimeType,
      category,
      uploadStatus: "pending",
    })
    .returning()

  const r2Key = `${homeId}/${doc.id}/${input.filename}`
  const uploadUrl = await getUploadUrl(r2Key, input.mimeType)

  await db
    .update(documents)
    .set({ fileUrl: r2Key })
    .where(eq(documents.id, doc.id))

  return { documentId: doc.id, uploadUrl }
}

export async function confirmUpload(documentId: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot upload documents")

  const doc = await db.query.documents.findFirst({
    where: and(
      eq(documents.id, documentId),
      eq(documents.homeId, homeId),
      eq(documents.uploadStatus, "pending")
    ),
  })

  if (!doc) throw new Error("Document not found or already confirmed")

  await db
    .update(documents)
    .set({ uploadStatus: "complete" })
    .where(eq(documents.id, documentId))

  revalidatePath("/documents")
  return { success: true }
}

export async function updateDocument(
  id: string,
  fields: {
    title?: string
    category?: DocumentCategory
  }
) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot edit documents")

  if (fields.title !== undefined && fields.title.trim() === "") {
    throw new Error("Title cannot be empty")
  }
  if (
    fields.category !== undefined &&
    !VALID_CATEGORIES.includes(fields.category)
  ) {
    throw new Error("Invalid category")
  }

  const existing = await db.query.documents.findFirst({
    where: and(eq(documents.id, id), eq(documents.homeId, homeId)),
  })
  if (!existing) throw new Error("Document not found")

  await db
    .update(documents)
    .set({
      ...(fields.title !== undefined && { title: fields.title.trim() }),
      ...(fields.category !== undefined && { category: fields.category }),
    })
    .where(eq(documents.id, id))

  revalidatePath("/documents")
}

export async function deleteDocument(id: string) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot delete documents")

  const existing = await db.query.documents.findFirst({
    where: and(eq(documents.id, id), eq(documents.homeId, homeId)),
  })
  if (!existing) throw new Error("Document not found")

  if (existing.fileUrl) {
    try {
      await deleteObject(existing.fileUrl)
    } catch {
      console.error(`Failed to delete R2 object: ${existing.fileUrl}`)
    }
  }

  await db.delete(documents).where(eq(documents.id, id))

  revalidatePath("/documents")
}

export async function getDocumentDownloadUrl(id: string) {
  const { homeId } = await requireAuth()

  const doc = await db.query.documents.findFirst({
    where: and(
      eq(documents.id, id),
      eq(documents.homeId, homeId),
      eq(documents.uploadStatus, "complete")
    ),
  })
  if (!doc) throw new Error("Document not found")

  const url = await getDownloadUrl(doc.fileUrl)
  return { url }
}

export async function linkDocument(
  documentId: string,
  link: {
    taskId?: string
    maintenanceItemId?: string
    contractorId?: string
  }
) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot link documents")

  const doc = await db.query.documents.findFirst({
    where: and(eq(documents.id, documentId), eq(documents.homeId, homeId)),
  })
  if (!doc) throw new Error("Document not found")

  if (link.taskId) {
    await db
      .insert(taskDocuments)
      .values({ taskId: link.taskId, documentId })
      .onConflictDoNothing()
  }
  if (link.maintenanceItemId) {
    await db
      .insert(maintenanceDocuments)
      .values({ maintenanceItemId: link.maintenanceItemId, documentId })
      .onConflictDoNothing()
  }
  if (link.contractorId) {
    await db
      .insert(contractorDocuments)
      .values({ contractorId: link.contractorId, documentId })
      .onConflictDoNothing()
  }

  revalidatePath("/documents")
}

export async function unlinkDocument(
  documentId: string,
  link: {
    taskId?: string
    maintenanceItemId?: string
    contractorId?: string
  }
) {
  const { homeId, role } = await requireAuth()
  if (role === "guest") throw new Error("Guests cannot unlink documents")

  const doc = await db.query.documents.findFirst({
    where: and(eq(documents.id, documentId), eq(documents.homeId, homeId)),
  })
  if (!doc) throw new Error("Document not found")

  if (link.taskId) {
    await db
      .delete(taskDocuments)
      .where(
        and(
          eq(taskDocuments.taskId, link.taskId),
          eq(taskDocuments.documentId, documentId)
        )
      )
  }
  if (link.maintenanceItemId) {
    await db
      .delete(maintenanceDocuments)
      .where(
        and(
          eq(maintenanceDocuments.maintenanceItemId, link.maintenanceItemId),
          eq(maintenanceDocuments.documentId, documentId)
        )
      )
  }
  if (link.contractorId) {
    await db
      .delete(contractorDocuments)
      .where(
        and(
          eq(contractorDocuments.contractorId, link.contractorId),
          eq(contractorDocuments.documentId, documentId)
        )
      )
  }

  revalidatePath("/documents")
}
