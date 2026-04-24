"use client";

import type { DocumentLink } from "@honeydew/core";
import { DOCUMENT_CATEGORIES } from "@honeydew/core";
import { Button, cn, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { ExternalLink, File, FileImage, FileText, Trash2, X } from "lucide-react";
import { useState } from "react";
import { AttachCombobox } from "@/components/attach-combobox";
import { useContractors, useDb, useDocumentLinks, useMaintenanceItems, useTasks } from "@/lib/db";
import { fileTypeLabel, formatFileSize, isImage, isPdf } from "./file-utils";

type DocumentRecord = {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  createdAt: string | Date;
  category?: string | null;
};

type Props = {
  doc: DocumentRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
  onUpdated?: () => void;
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

export function DocumentDetailSheet({ doc, open, onOpenChange, onDeleted, onUpdated }: Props) {
  const { homeId } = useDb();
  const { data: tasks } = useTasks();
  const { data: maintenanceItems } = useMaintenanceItems();
  const { data: contractors } = useContractors();
  const { data: allLinks, collection: documentLinksCollection } = useDocumentLinks();
  const [deleting, setDeleting] = useState(false);
  const [updatingCategory, setUpdatingCategory] = useState(false);

  const links = allLinks.filter((l) => l.documentId === doc.id);
  const linkedEntityIds = new Set(links.map((l) => l.entityId));

  const comboboxItems = [
    ...tasks
      .filter((t) => !linkedEntityIds.has(t.id))
      .map((t) => ({ id: `task::${t.id}`, label: `Task: ${t.title}` })),
    ...maintenanceItems
      .filter((m) => !linkedEntityIds.has(m.id))
      .map((m) => ({ id: `maintenance_item::${m.id}`, label: `Maintenance: ${m.title}` })),
    ...contractors
      .filter((c) => !linkedEntityIds.has(c.id))
      .map((c) => ({ id: `contractor::${c.id}`, label: `Contractor: ${c.name}` })),
  ];

  function handleAttach(compositeId: string) {
    const sep = compositeId.indexOf("::");
    if (sep === -1) return;
    const entityType = compositeId.slice(0, sep) as DocumentLink["entityType"];
    const entityId = compositeId.slice(sep + 2);
    documentLinksCollection.insert({
      id: crypto.randomUUID(),
      documentId: doc.id,
      entityType,
      entityId,
      homeId,
      createdAt: new Date(),
    });
  }

  function handleUnlink(linkId: string) {
    documentLinksCollection.delete(linkId);
  }

  async function handleDelete() {
    if (!confirm(`Delete "${doc.name}"?`)) return;
    setDeleting(true);
    try {
      await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
      onDeleted();
      onOpenChange(false);
    } finally {
      setDeleting(false);
    }
  }

  async function handleCategoryChange(cat: string | null) {
    setUpdatingCategory(true);
    try {
      await fetch(`/api/documents/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: cat }),
      });
      onUpdated?.();
    } finally {
      setUpdatingCategory(false);
    }
  }

  function getLinkLabel(link: { entityType: string; entityId: string }): string {
    if (link.entityType === "task") {
      const task = tasks.find((t) => t.id === link.entityId);
      return task ? `Task: ${task.title}` : "Task (deleted)";
    }
    if (link.entityType === "maintenance_item") {
      const item = maintenanceItems.find((m) => m.id === link.entityId);
      return item ? `Maintenance: ${item.title}` : "Maintenance (deleted)";
    }
    if (link.entityType === "contractor") {
      const contractor = contractors.find((c) => c.id === link.entityId);
      return contractor ? `Contractor: ${contractor.name}` : "Contractor (deleted)";
    }
    return `${link.entityType}: ${link.entityId}`;
  }

  const Icon = isPdf(doc.mimeType) ? FileText : isImage(doc.mimeType) ? FileImage : File;
  const createdAt = new Date(doc.createdAt);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 pr-6">
            <Icon className="text-muted-foreground h-4 w-4 shrink-0" />
            <span className="truncate">{doc.name}</span>
          </SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* File info */}
          <div className="text-muted-foreground space-y-0.5 text-sm">
            <p>
              {fileTypeLabel(doc.mimeType)} · {formatFileSize(doc.size)}
            </p>
            <p>
              Uploaded{" "}
              {createdAt.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </p>
          </div>

          {/* Category */}
          <div className="flex flex-wrap gap-2">
            {DOCUMENT_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                disabled={updatingCategory}
                onClick={() => handleCategoryChange(doc.category === cat ? null : cat)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[10px] font-medium tracking-[0.02em] transition-colors",
                  doc.category === cat
                    ? "bg-accent text-primary"
                    : "bg-muted/50 text-muted-foreground hover:bg-muted",
                )}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/documents/${doc.id}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                Open file
              </a>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDelete}
              disabled={deleting}
              className="text-destructive hover:text-destructive border-destructive/30 hover:border-destructive/60"
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Delete
            </Button>
          </div>

          <Separator />

          {/* Linked to */}
          <div className="space-y-3">
            <h3 className="text-xs font-medium tracking-[0.02em] text-muted-foreground">
              Linked to
            </h3>

            {links.length === 0 ? (
              <p className="text-muted-foreground text-sm font-light">
                Not linked to anything yet.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {links.map((link) => (
                  <li key={link.id} className="flex items-center justify-between gap-2">
                    <span className="text-sm">{getLinkLabel(link)}</span>
                    <button
                      type="button"
                      onClick={() => handleUnlink(link.id)}
                      className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                      aria-label="Remove link"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <AttachCombobox
              items={comboboxItems}
              onSelect={handleAttach}
              placeholder="Search tasks, maintenance, contractors…"
              triggerLabel="Link to entity"
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
