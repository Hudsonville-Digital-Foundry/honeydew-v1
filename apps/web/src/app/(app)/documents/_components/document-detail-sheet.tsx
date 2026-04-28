"use client";

import type { Document } from "@honeydew/core";
import { DOCUMENT_CATEGORIES } from "@honeydew/core";
import {
  Button,
  ConfirmDialog,
  cn,
  Separator,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@honeydew/ui";
import { ExternalLink, File, FileImage, FileText, Trash2, X } from "lucide-react";
import { useState } from "react";
import { EditableField } from "@/components/editable-field";
import {
  buildDocumentFileUrl,
  useContractors,
  useDeleteDocument,
  useDocumentLinks,
  useInventoryItems,
  useMaintenanceItems,
  usePlants,
  useTasks,
  useUnlinkDocument,
  useUpdateDocument,
} from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { fileTypeLabel, formatFileSize, isImage, isPdf } from "./file-utils";

type Props = {
  doc: Document;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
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

export function DocumentDetailSheet({ doc, open, onOpenChange, onDeleted }: Props) {
  const { homeId } = useDb();
  const updateDoc = useUpdateDocument(homeId);
  const deleteDoc = useDeleteDocument(homeId);
  const { data: links = [] } = useDocumentLinks(homeId, doc.id);
  const { data: tasks = [] } = useTasks(homeId);
  const { data: maintenanceItems = [] } = useMaintenanceItems(homeId);
  const { data: contractors = [] } = useContractors(homeId);
  const { data: plants = [] } = usePlants(homeId);
  const { data: inventoryItems = [] } = useInventoryItems(homeId);
  const unlinkDoc = useUnlinkDocument(homeId);

  const linkedNames = links
    .map((link) => {
      let name: string | null | undefined;
      switch (link.entityType) {
        case "task":
          name = tasks.find((t) => t.id === link.entityId)?.title;
          break;
        case "maintenance_item":
          name = maintenanceItems.find((m) => m.id === link.entityId)?.title;
          break;
        case "contractor":
          name = contractors.find((c) => c.id === link.entityId)?.name;
          break;
        case "plant":
          name = plants.find((p) => p.id === link.entityId)?.name;
          break;
        case "inventory_item":
          name = inventoryItems.find((i) => i.id === link.entityId)?.name;
          break;
        default:
          name = null;
      }
      return name ? { id: link.id, name } : null;
    })
    .filter((n): n is { id: string; name: string } => Boolean(n));
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteDoc.mutateAsync(doc.id);
      onDeleted();
      onOpenChange(false);
    } finally {
      setDeleting(false);
    }
  }

  function handleCategoryChange(cat: string | null) {
    updateDoc.mutate({ id: doc.id, category: cat });
  }

  function handleNameChange(name: string) {
    const trimmed = name.trim();
    if (!trimmed || trimmed === doc.name) return;
    updateDoc.mutate({ id: doc.id, name: trimmed });
  }

  const Icon = isPdf(doc.mimeType) ? FileText : isImage(doc.mimeType) ? FileImage : File;
  const createdAt = new Date(doc.createdAt);
  const fileUrl = buildDocumentFileUrl(homeId, doc.id);

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2 pr-6">
              <Icon className="text-muted-foreground h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <EditableField
                  value={doc.name}
                  onSave={handleNameChange}
                  placeholder="Document name"
                />
              </div>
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
                  disabled={updateDoc.isPending}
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
                <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                  Open file
                </a>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmOpen(true)}
                disabled={deleting}
                className="text-destructive hover:text-destructive border-destructive/30 hover:border-destructive/60"
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Delete
              </Button>
            </div>

            {linkedNames.length > 0 && (
              <>
                <Separator />
                <div>
                  <h3 className="mb-2 text-xs font-medium tracking-[0.02em] text-muted-foreground">
                    Linked to
                  </h3>
                  <ul className="space-y-1">
                    {linkedNames.map((n) => (
                      <li
                        key={n.id}
                        className="group flex items-center gap-2 text-sm text-foreground"
                      >
                        <span className="flex-1 min-w-0 truncate">{n.name}</span>
                        <button
                          type="button"
                          onClick={() => unlinkDoc.mutate({ documentId: doc.id, linkId: n.id })}
                          className="shrink-0 text-muted-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition"
                          aria-label={`Unlink ${n.name}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete document?"
        description={`"${doc.name}" will be permanently deleted.`}
        onConfirm={handleDelete}
      />
    </>
  );
}
