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
