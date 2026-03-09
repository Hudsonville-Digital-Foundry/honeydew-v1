# Document Storage Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a complete document storage feature with upload to Cloudflare R2, tier-based storage limits, and linking to tasks/maintenance/contractors.

**Architecture:** Two-step presigned URL upload flow (request → confirm) with R2 direct upload. Server actions handle auth, quota checks, and CRUD. UI follows the established table + detail sheet pattern from tasks. Documents are home-scoped via `requireAuth()`.

**Tech Stack:** Next.js 16 (App Router), React 19, Drizzle ORM, Cloudflare R2 (via @aws-sdk/client-s3), shadcn/ui (radix-mira), Tailwind CSS v4, lucide-react icons.

---

### Task 1: Add `uploadStatus` column to documents schema and generate migration

**Files:**
- Modify: `src/db/schema/documents.ts`

**Context:** The `documents` table exists but lacks an `uploadStatus` column needed for the two-step upload flow. We add it with a default of `"complete"` so any hypothetical existing rows remain valid.

**Step 1: Add the `uploadStatus` column to the documents schema**

Open `src/db/schema/documents.ts`. Add a new column after `category`:

```typescript
import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core"
import { homes } from "./homes"

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  fileUrl: text("file_url").notNull(),
  fileSize: integer("file_size"), // bytes
  mimeType: text("mime_type"),
  category: text("category", {
    enum: ["warranty", "manual", "receipt", "permit", "other"],
  })
    .notNull()
    .default("other"),
  uploadStatus: text("upload_status", {
    enum: ["pending", "complete"],
  })
    .notNull()
    .default("complete"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})
```

**Step 2: Generate migration**

Run: `bun db:generate`

Expected: New migration file appears in `src/db/migrations/` with an `ALTER TABLE` adding the `upload_status` column.

**Step 3: Apply migration**

Run: `bun db:migrate`

Expected: Migration applies successfully against Neon database.

**Step 4: Commit**

```bash
git add src/db/schema/documents.ts src/db/migrations/
git commit -m "feat(documents): add uploadStatus column to documents schema"
```

---

### Task 2: Install required shadcn components

**Context:** The upload dialog needs `dialog` and `progress` components that aren't installed yet.

**Step 1: Install dialog and progress components**

Run:
```bash
bunx shadcn add dialog progress
```

Expected: Files created at `src/components/ui/dialog.tsx` and `src/components/ui/progress.tsx`.

**Step 2: Verify imports work**

Run: `bun lint`

Expected: No errors related to the new components.

**Step 3: Commit**

```bash
git add src/components/ui/dialog.tsx src/components/ui/progress.tsx
git commit -m "feat(ui): add dialog and progress shadcn components"
```

---

### Task 3: Create document queries

**Files:**
- Create: `src/features/documents/queries.ts`

**Context:** Follow the pattern from `src/features/tasks/queries.ts`. All queries use `requireAuth()` for home-scoping. Only return documents with `uploadStatus: 'complete'`.

**Step 1: Create the queries file**

Create `src/features/documents/queries.ts`:

```typescript
import { eq, and, desc, sql, ilike, sum } from "drizzle-orm"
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

  // Fetch all links in parallel
  const [linkedTasks, linkedMaintenance, linkedContractors] = await Promise.all([
    db
      .select({ id: tasks.id, title: tasks.title })
      .from(taskDocuments)
      .innerJoin(tasks, eq(taskDocuments.taskId, tasks.id))
      .where(eq(taskDocuments.documentId, id)),
    db
      .select({ id: maintenanceItems.id, title: maintenanceItems.title })
      .from(maintenanceDocuments)
      .innerJoin(
        maintenanceItems,
        eq(maintenanceDocuments.maintenanceItemId, maintenanceItems.id)
      )
      .where(eq(maintenanceDocuments.documentId, id)),
    db
      .select({ id: contractors.id, name: contractors.name })
      .from(contractorDocuments)
      .innerJoin(
        contractors,
        eq(contractorDocuments.contractorId, contractors.id)
      )
      .where(eq(contractorDocuments.documentId, id)),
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

  const FREE_TIER_LIMIT = 100 * 1024 * 1024 // 100 MB

  return {
    usedBytes: Number(result?.total ?? 0),
    limitBytes: FREE_TIER_LIMIT,
  }
}

// For linking comboboxes — lightweight queries returning just id + label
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
```

**Step 2: Verify it compiles**

Run: `bun lint`

Expected: No errors.

**Step 3: Commit**

```bash
git add src/features/documents/queries.ts
git commit -m "feat(documents): add document queries with storage usage and linking"
```

---

### Task 4: Create document server actions

**Files:**
- Create: `src/features/documents/actions.ts`

**Context:** Follow the pattern from `src/features/tasks/actions.ts`. Every mutation calls `requireAuth()`, checks role, validates input, and calls `revalidatePath("/documents")`. The upload flow is two-step: `requestUpload` creates a pending record and returns a presigned URL, then `confirmUpload` marks it complete.

**Step 1: Create the actions file**

Create `src/features/documents/actions.ts`:

```typescript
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

  // Validate file type
  if (!ALLOWED_MIME_TYPES.includes(input.mimeType)) {
    throw new Error("File type not allowed")
  }

  // Validate file size
  if (input.fileSize > MAX_FILE_SIZE) {
    throw new Error("File exceeds 10 MB limit")
  }

  // Check storage quota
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

  // Validate category
  const category = input.category ?? "other"
  if (!VALID_CATEGORIES.includes(category)) {
    throw new Error("Invalid category")
  }

  // Create pending document record
  const title = input.title?.trim() || input.filename.replace(/\.[^/.]+$/, "")

  const [doc] = await db
    .insert(documents)
    .values({
      homeId,
      title,
      fileUrl: "", // placeholder until we build the full URL
      fileSize: input.fileSize,
      mimeType: input.mimeType,
      category,
      uploadStatus: "pending",
    })
    .returning()

  // Build R2 key and presigned URL
  const r2Key = `${homeId}/${doc.id}/${input.filename}`
  const uploadUrl = await getUploadUrl(r2Key, input.mimeType)

  // Update fileUrl with the R2 key (we'll derive download URLs from this)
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

  // Delete from R2 (fileUrl stores the R2 key)
  if (existing.fileUrl) {
    try {
      await deleteObject(existing.fileUrl)
    } catch {
      // Log but don't block deletion — orphaned R2 objects are acceptable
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

  // Verify document belongs to this home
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
```

**Step 2: Verify it compiles**

Run: `bun lint`

Expected: No errors.

**Step 3: Commit**

```bash
git add src/features/documents/actions.ts
git commit -m "feat(documents): add document server actions with upload flow and linking"
```

---

### Task 5: Create the upload dialog component

**Files:**
- Create: `src/app/(app)/documents/_components/upload-dialog.tsx`

**Context:** This is a client component that handles the full upload flow: file selection (with drag-and-drop), client-side validation, calling `requestUpload`, uploading to R2 via the presigned URL, then calling `confirmUpload`. It shows a storage usage bar and upload progress.

**Step 1: Create the upload dialog**

Create `src/app/(app)/documents/_components/upload-dialog.tsx`:

```typescript
"use client"

import { useState, useRef, useCallback } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Upload, FileIcon, XIcon } from "lucide-react"
import { requestUpload, confirmUpload } from "@/features/documents/actions"

const ALLOWED_EXTENSIONS = [
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".txt",
]

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB

const CATEGORY_LABELS: Record<string, string> = {
  warranty: "Warranty",
  manual: "Manual",
  receipt: "Receipt",
  permit: "Permit",
  other: "Other",
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

export function UploadDialog({
  usedBytes,
  limitBytes,
  children,
}: {
  usedBytes: number
  limitBytes: number
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState("")
  const [category, setCategory] = useState<string>("other")
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function reset() {
    setFile(null)
    setTitle("")
    setCategory("other")
    setUploading(false)
    setProgress(0)
    setError(null)
    setDragOver(false)
  }

  function handleOpenChange(next: boolean) {
    if (!next) reset()
    setOpen(next)
  }

  function validateFile(f: File): string | null {
    const ext = "." + f.name.split(".").pop()?.toLowerCase()
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return `File type "${ext}" is not allowed. Accepted: ${ALLOWED_EXTENSIONS.join(", ")}`
    }
    if (f.size > MAX_FILE_SIZE) {
      return `File is too large (${formatBytes(f.size)}). Maximum: ${formatBytes(MAX_FILE_SIZE)}`
    }
    if (usedBytes + f.size > limitBytes) {
      return `Not enough storage. Used: ${formatBytes(usedBytes)} of ${formatBytes(limitBytes)}`
    }
    return null
  }

  function selectFile(f: File) {
    const err = validateFile(f)
    if (err) {
      setError(err)
      return
    }
    setError(null)
    setFile(f)
    // Default title to filename without extension
    if (!title) {
      setTitle(f.name.replace(/\.[^/.]+$/, ""))
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (f) selectFile(f)
  }

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragOver(false)
      const f = e.dataTransfer.files[0]
      if (f) selectFile(f)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [title, usedBytes, limitBytes]
  )

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(true)
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
  }

  async function handleUpload() {
    if (!file) return

    setUploading(true)
    setProgress(0)
    setError(null)

    try {
      // Step 1: Request upload (creates pending record, returns presigned URL)
      const { documentId, uploadUrl } = await requestUpload({
        filename: file.name,
        fileSize: file.size,
        mimeType: file.type || "application/octet-stream",
        category: category as "warranty" | "manual" | "receipt" | "permit" | "other",
        title: title.trim() || undefined,
      })

      // Step 2: Upload directly to R2
      const xhr = new XMLHttpRequest()
      await new Promise<void>((resolve, reject) => {
        xhr.upload.addEventListener("progress", (e) => {
          if (e.lengthComputable) {
            setProgress(Math.round((e.loaded / e.total) * 100))
          }
        })
        xhr.addEventListener("load", () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve()
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`))
          }
        })
        xhr.addEventListener("error", () => reject(new Error("Upload failed")))
        xhr.open("PUT", uploadUrl)
        xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream")
        xhr.send(file)
      })

      // Step 3: Confirm upload
      await confirmUpload(documentId)

      handleOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed")
      setUploading(false)
    }
  }

  const usagePercent = Math.round((usedBytes / limitBytes) * 100)

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload document</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {/* Storage usage bar */}
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Storage used</span>
              <span>
                {formatBytes(usedBytes)} / {formatBytes(limitBytes)} ({usagePercent}%)
              </span>
            </div>
            <Progress value={usagePercent} />
          </div>

          {/* Drop zone / file picker */}
          {!file ? (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => inputRef.current?.click()}
              className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 cursor-pointer transition-colors ${
                dragOver
                  ? "border-primary bg-primary/5"
                  : "border-muted-foreground/25 hover:border-muted-foreground/50"
              }`}
            >
              <Upload className="size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Drag and drop a file, or click to browse
              </p>
              <p className="text-xs text-muted-foreground">
                PDF, images, Word, Excel, or text up to 10 MB
              </p>
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                accept={ALLOWED_EXTENSIONS.join(",")}
                onChange={handleFileChange}
              />
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-lg border p-3">
              <FileIcon className="size-8 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatBytes(file.size)} &middot; {file.type || "unknown type"}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFile(null)
                  setError(null)
                }}
                disabled={uploading}
              >
                <XIcon className="size-4" />
              </Button>
            </div>
          )}

          {/* Title */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="doc-title" className="text-xs font-medium">
              Title
            </label>
            <Input
              id="doc-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document title"
              disabled={uploading}
            />
          </div>

          {/* Category */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium">Category</label>
            <Select value={category} onValueChange={setCategory} disabled={uploading}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Error message */}
          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}

          {/* Upload progress */}
          {uploading && (
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Uploading...</span>
                <span>{progress}%</span>
              </div>
              <Progress value={progress} />
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={uploading}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!file || uploading || !title.trim()}
            >
              <Upload className="size-4" data-icon="inline-start" />
              {uploading ? "Uploading..." : "Upload"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
```

**Step 2: Verify it compiles**

Run: `bun lint`

Expected: No errors.

**Step 3: Commit**

```bash
git add src/app/\(app\)/documents/_components/upload-dialog.tsx
git commit -m "feat(documents): add upload dialog with drag-and-drop and progress"
```

---

### Task 6: Create the document detail sheet component

**Files:**
- Create: `src/app/(app)/documents/_components/document-detail-sheet.tsx`

**Context:** Follow the task detail sheet pattern from `src/app/(app)/tasks/_components/task-detail-sheet.tsx`. Opens when `?id=<docId>` is in URL params. Supports inline editing of title and category, download via presigned URL, linking/unlinking to tasks/maintenance/contractors, and delete with confirmation.

**Step 1: Create the detail sheet component**

Create `src/app/(app)/documents/_components/document-detail-sheet.tsx`:

```typescript
"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Download, XIcon } from "lucide-react"
import {
  updateDocument,
  deleteDocument,
  getDocumentDownloadUrl,
  linkDocument,
  unlinkDocument,
} from "@/features/documents/actions"
import type { DocumentWithLinks } from "@/features/documents/queries"

const CATEGORY_LABELS: Record<string, string> = {
  warranty: "Warranty",
  manual: "Manual",
  receipt: "Receipt",
  permit: "Permit",
  other: "Other",
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return "Unknown"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

export function DocumentDetailSheet({
  document: doc,
  taskOptions,
  maintenanceOptions,
  contractorOptions,
}: {
  document: DocumentWithLinks
  taskOptions: { id: string; title: string }[]
  maintenanceOptions: { id: string; title: string }[]
  contractorOptions: { id: string; name: string }[]
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [, startTransition] = useTransition()
  const [title, setTitle] = useState(doc.title)
  const [downloading, setDownloading] = useState(false)

  function close() {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("id")
    router.push(`/documents?${params.toString()}`, { scroll: false })
  }

  function handleFieldUpdate(fields: Parameters<typeof updateDocument>[1]) {
    startTransition(async () => {
      await updateDocument(doc.id, fields)
    })
  }

  function handleDelete() {
    startTransition(async () => {
      await deleteDocument(doc.id)
      close()
    })
  }

  async function handleDownload() {
    setDownloading(true)
    try {
      const { url } = await getDocumentDownloadUrl(doc.id)
      window.open(url, "_blank")
    } catch {
      // Download URL generation failed
    } finally {
      setDownloading(false)
    }
  }

  function handleLink(link: Parameters<typeof linkDocument>[1]) {
    startTransition(async () => {
      await linkDocument(doc.id, link)
    })
  }

  function handleUnlink(link: Parameters<typeof unlinkDocument>[1]) {
    startTransition(async () => {
      await unlinkDocument(doc.id, link)
    })
  }

  // Filter out already-linked items from options
  const availableTasks = taskOptions.filter(
    (t) => !doc.linkedTasks.some((lt) => lt.id === t.id)
  )
  const availableMaintenance = maintenanceOptions.filter(
    (m) => !doc.linkedMaintenance.some((lm) => lm.id === m.id)
  )
  const availableContractors = contractorOptions.filter(
    (c) => !doc.linkedContractors.some((lc) => lc.id === c.id)
  )

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="sr-only">Document details</SheetTitle>
        </SheetHeader>

        <div className="flex flex-col gap-6 px-4">
          {/* Title */}
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title !== doc.title) {
                handleFieldUpdate({ title })
              }
            }}
            className="text-lg font-semibold border-none shadow-none px-0 focus-visible:ring-0"
          />

          {/* Category */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Category
            </span>
            <Select
              value={doc.category}
              onValueChange={(v) =>
                handleFieldUpdate({
                  category: v as "warranty" | "manual" | "receipt" | "permit" | "other",
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* File info */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              File info
            </span>
            <div className="text-sm text-muted-foreground space-y-1">
              <p>Size: {formatBytes(doc.fileSize)}</p>
              <p>Type: {doc.mimeType ?? "Unknown"}</p>
              <p>
                Uploaded:{" "}
                {new Intl.DateTimeFormat("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                }).format(new Date(doc.createdAt))}
              </p>
            </div>
          </div>

          {/* Download */}
          <Button
            variant="outline"
            onClick={handleDownload}
            disabled={downloading}
          >
            <Download className="size-4" data-icon="inline-start" />
            {downloading ? "Preparing..." : "Download"}
          </Button>

          {/* Linked Tasks */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Linked tasks
            </span>
            <div className="flex flex-wrap gap-1.5">
              {doc.linkedTasks.map((task) => (
                <Badge key={task.id} variant="outline" className="gap-1">
                  {task.title}
                  <button
                    type="button"
                    onClick={() => handleUnlink({ taskId: task.id })}
                    className="hover:opacity-70"
                  >
                    <XIcon className="size-2.5" />
                  </button>
                </Badge>
              ))}
            </div>
            {availableTasks.length > 0 && (
              <Select
                value=""
                onValueChange={(v) => handleLink({ taskId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Link a task..." />
                </SelectTrigger>
                <SelectContent>
                  {availableTasks.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {doc.linkedTasks.length === 0 && availableTasks.length === 0 && (
              <p className="text-xs text-muted-foreground">No tasks available</p>
            )}
          </div>

          {/* Linked Maintenance */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Linked maintenance
            </span>
            <div className="flex flex-wrap gap-1.5">
              {doc.linkedMaintenance.map((item) => (
                <Badge key={item.id} variant="outline" className="gap-1">
                  {item.title}
                  <button
                    type="button"
                    onClick={() =>
                      handleUnlink({ maintenanceItemId: item.id })
                    }
                    className="hover:opacity-70"
                  >
                    <XIcon className="size-2.5" />
                  </button>
                </Badge>
              ))}
            </div>
            {availableMaintenance.length > 0 && (
              <Select
                value=""
                onValueChange={(v) =>
                  handleLink({ maintenanceItemId: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Link a maintenance item..." />
                </SelectTrigger>
                <SelectContent>
                  {availableMaintenance.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {doc.linkedMaintenance.length === 0 &&
              availableMaintenance.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No maintenance items available
                </p>
              )}
          </div>

          {/* Linked Contractors */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Linked contractors
            </span>
            <div className="flex flex-wrap gap-1.5">
              {doc.linkedContractors.map((contractor) => (
                <Badge
                  key={contractor.id}
                  variant="outline"
                  className="gap-1"
                >
                  {contractor.name}
                  <button
                    type="button"
                    onClick={() =>
                      handleUnlink({ contractorId: contractor.id })
                    }
                    className="hover:opacity-70"
                  >
                    <XIcon className="size-2.5" />
                  </button>
                </Badge>
              ))}
            </div>
            {availableContractors.length > 0 && (
              <Select
                value=""
                onValueChange={(v) =>
                  handleLink({ contractorId: v })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Link a contractor..." />
                </SelectTrigger>
                <SelectContent>
                  {availableContractors.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {doc.linkedContractors.length === 0 &&
              availableContractors.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No contractors available
                </p>
              )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t pt-4 mt-2">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  Delete document
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this document?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete the file. This can&apos;t be
                    undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDelete}>
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <span className="text-xs text-muted-foreground">
              Uploaded{" "}
              {new Intl.DateTimeFormat("en-US", {
                month: "short",
                day: "numeric",
              }).format(new Date(doc.createdAt))}
            </span>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
```

**Step 2: Verify it compiles**

Run: `bun lint`

Expected: No errors.

**Step 3: Commit**

```bash
git add src/app/\(app\)/documents/_components/document-detail-sheet.tsx
git commit -m "feat(documents): add document detail sheet with editing and linking"
```

---

### Task 7: Create the document list and filter bar components

**Files:**
- Create: `src/app/(app)/documents/_components/document-list.tsx`

**Context:** Follow the task-list pattern. Shows documents in a table-like list with category badges and file size. Includes a filter bar (category select + search input). Row click opens the detail sheet via `?id=` query param.

**Step 1: Create the document list component**

Create `src/app/(app)/documents/_components/document-list.tsx`:

```typescript
"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { FileText } from "lucide-react"
import type { Document, DocumentWithLinks } from "@/features/documents/queries"
import { DocumentDetailSheet } from "./document-detail-sheet"

const CATEGORY_OPTIONS = [
  { value: "all", label: "All categories" },
  { value: "warranty", label: "Warranty" },
  { value: "manual", label: "Manual" },
  { value: "receipt", label: "Receipt" },
  { value: "permit", label: "Permit" },
  { value: "other", label: "Other" },
]

const CATEGORY_COLORS: Record<string, string> = {
  warranty: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  manual: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  receipt: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  permit: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  other: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return "—"
  const k = 1024
  const sizes = ["B", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

function formatRelativeDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(date))
}

export function DocumentList({
  documents,
  selectedDocument,
  taskOptions,
  maintenanceOptions,
  contractorOptions,
}: {
  documents: Document[]
  selectedDocument: DocumentWithLinks | null
  taskOptions: { id: string; title: string }[]
  maintenanceOptions: { id: string; title: string }[]
  contractorOptions: { id: string; name: string }[]
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [searchInput, setSearchInput] = useState(searchParams.get("search") ?? "")

  function setFilter(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value === "all" || value === "") {
      params.delete(key)
    } else {
      params.set(key, value)
    }
    params.delete("id")
    router.push(`/documents?${params.toString()}`, { scroll: false })
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFilter("search", searchInput.trim())
  }

  function openDetail(docId: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("id", docId)
    router.push(`/documents?${params.toString()}`, { scroll: false })
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <Select
          value={searchParams.get("category") ?? "all"}
          onValueChange={(v) => setFilter("category", v)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORY_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <form onSubmit={handleSearchSubmit} className="flex-1 min-w-[200px]">
          <Input
            type="text"
            placeholder="Search documents..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </form>
      </div>

      {/* Document list */}
      {documents.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-center">
          <FileText className="size-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            No documents yet. Upload one to get started.
          </p>
        </div>
      ) : (
        <div className="flex flex-col">
          {documents.map((doc) => (
            <div
              key={doc.id}
              onClick={() => openDetail(doc.id)}
              className="cursor-pointer flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-muted/50 transition-colors"
            >
              <FileText className="size-4 text-muted-foreground shrink-0" />
              <span className="flex-1 text-sm truncate">{doc.title}</span>
              <Badge
                variant="secondary"
                className={CATEGORY_COLORS[doc.category] ?? ""}
              >
                {doc.category}
              </Badge>
              <span className="text-xs text-muted-foreground shrink-0 w-16 text-right">
                {formatBytes(doc.fileSize)}
              </span>
              <span className="text-xs text-muted-foreground shrink-0">
                {formatRelativeDate(doc.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Detail sheet */}
      {selectedDocument && (
        <DocumentDetailSheet
          key={selectedDocument.id}
          document={selectedDocument}
          taskOptions={taskOptions}
          maintenanceOptions={maintenanceOptions}
          contractorOptions={contractorOptions}
        />
      )}
    </div>
  )
}
```

**Step 2: Verify it compiles**

Run: `bun lint`

Expected: No errors.

**Step 3: Commit**

```bash
git add src/app/\(app\)/documents/_components/document-list.tsx
git commit -m "feat(documents): add document list with filters and category badges"
```

---

### Task 8: Create the documents page

**Files:**
- Create: `src/app/(app)/documents/page.tsx`

**Context:** Follow the tasks page pattern (`src/app/(app)/tasks/page.tsx`). Server component that fetches data and passes to client components. URL search params drive filters and detail sheet selection.

**Step 1: Create the documents page**

Create `src/app/(app)/documents/page.tsx`:

```typescript
import { Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Upload } from "lucide-react"
import {
  getDocuments,
  getDocument,
  getStorageUsage,
  getTaskOptions,
  getMaintenanceOptions,
  getContractorOptions,
} from "@/features/documents/queries"
import { DocumentList } from "./_components/document-list"
import { UploadDialog } from "./_components/upload-dialog"

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const params = await searchParams

  const filters = {
    category: params.category as
      | "warranty"
      | "manual"
      | "receipt"
      | "permit"
      | "other"
      | undefined,
    search: params.search,
  }

  const [
    documentsData,
    selectedDocument,
    storage,
    taskOptions,
    maintenanceOptions,
    contractorOptions,
  ] = await Promise.all([
    getDocuments(filters),
    params.id ? getDocument(params.id) : Promise.resolve(null),
    getStorageUsage(),
    getTaskOptions(),
    getMaintenanceOptions(),
    getContractorOptions(),
  ])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Documents</h1>
        <UploadDialog
          usedBytes={storage.usedBytes}
          limitBytes={storage.limitBytes}
        >
          <Button>
            <Upload className="size-4" data-icon="inline-start" />
            Upload
          </Button>
        </UploadDialog>
      </div>

      <Suspense>
        <DocumentList
          documents={documentsData}
          selectedDocument={selectedDocument}
          taskOptions={taskOptions}
          maintenanceOptions={maintenanceOptions}
          contractorOptions={contractorOptions}
        />
      </Suspense>
    </div>
  )
}
```

**Step 2: Verify it compiles**

Run: `bun lint`

Expected: No errors.

**Step 3: Commit**

```bash
git add src/app/\(app\)/documents/page.tsx
git commit -m "feat(documents): add documents page with upload button and filters"
```

---

### Task 9: Lint and build verification

**Context:** Run full lint and build to catch any TypeScript errors, import issues, or build failures across the entire feature.

**Step 1: Run lint**

Run: `bun lint`

Expected: 0 errors, 0 warnings (or only pre-existing warnings unrelated to documents).

**Step 2: Run build**

Run: `bun run build`

Expected: Build succeeds. The `/documents` route should appear in the build output.

**Step 3: Fix any issues found**

If lint or build errors exist, fix them. Common issues:
- Missing imports (check all `@/` path aliases)
- Type mismatches between queries and components
- Unused variables or imports

**Step 4: Commit fixes if any**

```bash
git add -A
git commit -m "fix(documents): resolve lint and build errors"
```

---

## Summary

| Task | Description | Key Files |
|------|-------------|-----------|
| 1 | Add `uploadStatus` column + migration | `src/db/schema/documents.ts` |
| 2 | Install dialog + progress components | `src/components/ui/dialog.tsx`, `progress.tsx` |
| 3 | Document queries (list, detail, storage, link options) | `src/features/documents/queries.ts` |
| 4 | Document actions (upload, CRUD, link/unlink) | `src/features/documents/actions.ts` |
| 5 | Upload dialog (drag-drop, progress, storage bar) | `documents/_components/upload-dialog.tsx` |
| 6 | Detail sheet (edit, download, linking, delete) | `documents/_components/document-detail-sheet.tsx` |
| 7 | Document list + filter bar | `documents/_components/document-list.tsx` |
| 8 | Documents page (server component, data fetching) | `documents/page.tsx` |
| 9 | Lint + build verification | — |
