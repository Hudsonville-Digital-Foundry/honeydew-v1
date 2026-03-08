"use server"

import { eq, and, sum, sql } from "drizzle-orm"
import { randomUUID } from "crypto"
import { revalidatePath } from "next/cache"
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
import { getUploadUrl, getDownloadUrl, deleteObject, verifyObjectExists } from "@/lib/r2"
import { FREE_TIER_LIMIT, MAX_FILE_SIZE, VALID_CATEGORIES } from "@/features/documents/constants"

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

// Maps known file extensions to their MIME types so that files whose
// browser-reported type is blank (sent as "application/octet-stream") can
// still be validated and stored with the correct content type.
const EXTENSION_MIME_MAP: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain",
}

function resolveEffectiveMimeType(filename: string, mimeType: string): string {
  if (mimeType !== "application/octet-stream") return mimeType
  // Strip any directory components to avoid path traversal during lookup
  const base = filename.split(/[\\/]/).pop() ?? ""
  const dotIndex = base.lastIndexOf(".")
  if (dotIndex === -1) return mimeType
  const ext = base.slice(dotIndex + 1).toLowerCase()
  return EXTENSION_MIME_MAP[ext] ?? mimeType
}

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

  const effectiveMimeType = resolveEffectiveMimeType(input.filename, input.mimeType)
  if (!ALLOWED_MIME_TYPES.includes(effectiveMimeType)) {
    throw new Error("File type not allowed")
  }

  if (!Number.isInteger(input.fileSize) || input.fileSize <= 0) {
    throw new Error("File size must be a positive integer")
  }

  if (input.fileSize > MAX_FILE_SIZE) {
    throw new Error("File exceeds 10 MB limit")
  }

  const category = input.category ?? "other"
  if (!VALID_CATEGORIES.includes(category)) {
    throw new Error("Invalid category")
  }

  const title = input.title?.trim() || input.filename.replace(/\.[^/.]+$/, "")

  const docId = randomUUID()
  const r2Key = `${homeId}/${docId}/${input.filename}`
  const uploadUrl = await getUploadUrl(r2Key, effectiveMimeType)

  await db.transaction(async (tx) => {
    // Acquire a transaction-level advisory lock keyed by homeId to serialize
    // concurrent quota checks and prevent races that could exceed FREE_TIER_LIMIT.
    // The lock is automatically released when the transaction commits or rolls back.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${homeId}))`)

    // Count both pending and complete documents so reserved space is respected.
    const [usage] = await tx
      .select({ total: sum(documents.fileSize) })
      .from(documents)
      .where(eq(documents.homeId, homeId))

    const currentUsage = Number(usage?.total ?? 0)
    if (currentUsage + input.fileSize > FREE_TIER_LIMIT) {
      throw new Error(
        `Storage limit exceeded. Used: ${Math.round(currentUsage / 1024 / 1024)} MB of ${Math.round(FREE_TIER_LIMIT / 1024 / 1024)} MB`
      )
    }

    await tx
      .insert(documents)
      .values({
        id: docId,
        homeId,
        title,
        fileUrl: r2Key,
        fileSize: input.fileSize,
        mimeType: effectiveMimeType,
        category,
        uploadStatus: "pending",
      })
  })

  return { documentId: docId, uploadUrl }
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

  const exists = await verifyObjectExists(doc.fileUrl)
  if (!exists) throw new Error("Upload not found in storage. Please upload the file before confirming.")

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
    const task = await db.query.tasks.findFirst({
      where: and(eq(tasks.id, link.taskId), eq(tasks.homeId, homeId)),
    })
    if (!task) throw new Error("Task not found")
    await db
      .insert(taskDocuments)
      .values({ taskId: link.taskId, documentId })
      .onConflictDoNothing()
  }
  if (link.maintenanceItemId) {
    const item = await db.query.maintenanceItems.findFirst({
      where: and(
        eq(maintenanceItems.id, link.maintenanceItemId),
        eq(maintenanceItems.homeId, homeId)
      ),
    })
    if (!item) throw new Error("Maintenance item not found")
    await db
      .insert(maintenanceDocuments)
      .values({ maintenanceItemId: link.maintenanceItemId, documentId })
      .onConflictDoNothing()
  }
  if (link.contractorId) {
    const contractor = await db.query.contractors.findFirst({
      where: and(
        eq(contractors.id, link.contractorId),
        eq(contractors.homeId, homeId)
      ),
    })
    if (!contractor) throw new Error("Contractor not found")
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
