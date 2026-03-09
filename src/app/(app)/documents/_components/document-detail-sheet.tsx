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
import { CATEGORY_LABELS, formatBytes } from "@/features/documents/constants"
import { toast } from "sonner"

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
  const [downloadError, setDownloadError] = useState<string | null>(null)

  function close() {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("id")
    router.push(`/documents?${params.toString()}`, { scroll: false })
  }

  function handleFieldUpdate(fields: Parameters<typeof updateDocument>[1]) {
    startTransition(async () => {
      try {
        await updateDocument(doc.id, fields)
        toast.success("Saved")
      } catch {
        toast.error("Failed to save")
      }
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
    setDownloadError(null)
    try {
      const { url } = await getDocumentDownloadUrl(doc.id)
      window.open(url, "_blank", "noopener,noreferrer")
    } catch {
      setDownloadError("Failed to generate download link. Please try again.")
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
          <div className="flex flex-col gap-1.5">
            <Button
              variant="outline"
              onClick={handleDownload}
              disabled={downloading}
            >
              <Download className="size-4" data-icon="inline-start" />
              {downloading ? "Preparing..." : "Download"}
            </Button>
            {downloadError && (
              <p className="text-sm text-destructive">{downloadError}</p>
            )}
          </div>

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
                    aria-label={`Unlink ${task.title}`}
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
                    aria-label={`Unlink ${item.title}`}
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
                    aria-label={`Unlink ${contractor.name}`}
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
                  <AlertDialogAction variant="destructive" onClick={handleDelete}>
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
