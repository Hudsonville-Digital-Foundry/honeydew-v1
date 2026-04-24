"use client";

import { cn } from "@honeydew/ui";
import { ExternalLink, File, FileImage, FileText, Trash2 } from "lucide-react";
import { useState } from "react";
import { fileTypeLabel, formatFileSize, isImage, isPdf } from "./file-utils";

type DocumentRecord = {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  createdAt: string | Date;
  category?: string | null;
};

const CATEGORY_LABELS: Record<string, string> = {
  warranty: "Warranty",
  manual: "Manual",
  lease: "Lease",
  insurance: "Insurance",
  receipt: "Receipt",
  inspection: "Inspection",
  permit: "Permit",
  other: "Other",
};

type Props = {
  doc: DocumentRecord;
  onDeleted: () => void;
  onClick: () => void;
};

export function DocumentRow({ doc, onDeleted, onClick }: Props) {
  const [deleting, setDeleting] = useState(false);

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation();
    if (deleting) return;
    if (!confirm(`Delete "${doc.name}"?`)) return;
    setDeleting(true);
    try {
      await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
      onDeleted();
    } finally {
      setDeleting(false);
    }
  }

  const createdAt = new Date(doc.createdAt);
  const Icon = isPdf(doc.mimeType) ? FileText : isImage(doc.mimeType) ? FileImage : File;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className={cn(
        "group flex cursor-pointer items-center gap-3 py-4 first:pt-5 last:pb-5",
        deleting && "opacity-50",
      )}
    >
      <Icon className="text-muted-foreground h-5 w-5 shrink-0" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-normal text-foreground">{doc.name}</p>
        <p className="text-xs font-light text-muted-foreground">
          {fileTypeLabel(doc.mimeType)} · {formatFileSize(doc.size)} ·{" "}
          {createdAt.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </p>
      </div>

      {doc.category && (
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-medium tracking-[0.02em] text-muted-foreground">
          {CATEGORY_LABELS[doc.category] ?? doc.category}
        </span>
      )}

      <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
        <a
          href={`/api/documents/${doc.id}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-muted-foreground hover:text-primary rounded p-1 transition-colors"
          title="Open"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          className="text-muted-foreground hover:text-destructive rounded p-1 transition-colors"
          title="Delete"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
