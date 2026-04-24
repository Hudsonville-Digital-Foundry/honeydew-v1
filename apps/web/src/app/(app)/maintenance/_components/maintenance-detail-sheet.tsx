"use client";

import type { ContractorLink, DocumentLink, MaintenanceItem } from "@honeydew/core";
import { Badge, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Trash2, X } from "lucide-react";
import Link from "next/link";
import { CategoryIcon } from "@/app/(app)/inventory/_components/category-icon";
import { AttachCombobox } from "@/components/attach-combobox";
import { EditableField } from "@/components/editable-field";
import {
  useContractorLinks,
  useContractors,
  useDb,
  useDocumentLinks,
  useInventoryItems,
  useMaintenanceCompletions,
  useMaintenanceItems,
} from "@/lib/db";
import { CompletionRow } from "./completion-row";
import { formatDueDate, formatIntervalLabel } from "./relative-date";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string | Date;
};

type Props = {
  item: MaintenanceItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function MaintenanceDetailSheet({ item, open, onOpenChange }: Props) {
  const { homeId } = useDb();
  const { collection: maintenanceCollection } = useMaintenanceItems();
  const { data: allDocLinks, collection: documentLinksCollection } = useDocumentLinks();
  const { data: allContractorLinks, collection: contractorLinksCollection } = useContractorLinks();
  const { data: contractors } = useContractors();

  const { data: allDocs = [] } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
    enabled: open,
  });

  // Document links for this maintenance item
  const docLinks = allDocLinks.filter(
    (l) => l.entityType === "maintenance_item" && l.entityId === item.id,
  );
  const linkedDocIds = new Set(docLinks.map((l) => l.documentId));
  const docComboboxItems = allDocs
    .filter((d) => !linkedDocIds.has(d.id))
    .map((d) => ({ id: d.id, label: d.name }));

  // Contractor links for this maintenance item
  const contractorLinks = allContractorLinks.filter(
    (l) => l.entityType === "maintenance_item" && l.entityId === item.id,
  );
  const linkedContractorIds = new Set(contractorLinks.map((l) => l.contractorId));
  const contractorComboboxItems = contractors
    .filter((c) => !linkedContractorIds.has(c.id))
    .map((c) => ({ id: c.id, label: c.name }));

  function handleAttachDoc(documentId: string) {
    documentLinksCollection.insert({
      id: crypto.randomUUID(),
      documentId,
      entityType: "maintenance_item",
      entityId: item.id,
      homeId,
      createdAt: new Date(),
    } satisfies DocumentLink);
  }

  function handleUnlinkDoc(linkId: string) {
    documentLinksCollection.delete(linkId);
  }

  function handleAttachContractor(contractorId: string) {
    contractorLinksCollection.insert({
      id: crypto.randomUUID(),
      contractorId,
      entityType: "maintenance_item",
      entityId: item.id,
      homeId,
      createdAt: new Date(),
    } satisfies ContractorLink);
  }

  function handleUnlinkContractor(linkId: string) {
    contractorLinksCollection.delete(linkId);
  }

  const { data: completions } = useMaintenanceCompletions();
  const itemCompletions = completions
    .filter((c) => c.itemId === item.id)
    .sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());

  const { data: inventoryItems } = useInventoryItems();
  const linkedInventoryItem = item.inventoryItemId
    ? inventoryItems.find((i) => i.id === item.inventoryItemId)
    : null;

  const intervalLabel = formatIntervalLabel(item.intervalType, item.intervalValue, item.season);
  const dueDateLabel = formatDueDate(item.nextDueAt);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            <EditableField
              value={item.title}
              onSave={(v) => {
                if (v.trim()) {
                  maintenanceCollection.update(item.id, (draft) => {
                    draft.title = v.trim();
                    draft.updatedAt = new Date();
                  });
                }
              }}
              placeholder="Item title"
              className="text-2xl font-light tracking-[-0.02em] text-foreground"
            />
          </SheetTitle>
        </SheetHeader>

        {linkedInventoryItem && (
          <Link
            href={`/inventory/${linkedInventoryItem.id}`}
            className="mt-4 flex items-center gap-3 rounded-2xl bg-background/50 px-4 py-3 transition-colors hover:bg-background"
            onClick={() => onOpenChange(false)}
          >
            <CategoryIcon
              category={linkedInventoryItem.category}
              className="h-4 w-4 text-muted-foreground"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-normal text-foreground">
                {linkedInventoryItem.name}
              </p>
              {linkedInventoryItem.manufacturer && (
                <p className="truncate text-xs font-light text-muted-foreground">
                  {linkedInventoryItem.manufacturer}
                </p>
              )}
            </div>
            <span className="text-xs font-light text-muted-foreground">→</span>
          </Link>
        )}

        <div className="mt-6 space-y-6">
          {/* Meta */}
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{intervalLabel}</Badge>
            {item.nextDueAt && <Badge variant="outline">{dueDateLabel}</Badge>}
            {item.lastCompletedAt && (
              <Badge variant="outline">
                Last done{" "}
                {item.lastCompletedAt.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </Badge>
            )}
          </div>

          <EditableField
            value={item.description}
            onSave={(v) =>
              maintenanceCollection.update(item.id, (draft) => {
                draft.description = v.trim() || null;
                draft.updatedAt = new Date();
              })
            }
            placeholder="Notes, if you want them."
            type="textarea"
          />

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                maintenanceCollection.delete(item.id);
                onOpenChange(false);
              }}
              className="text-muted-foreground hover:text-destructive flex items-center gap-1.5 text-sm transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete item
            </button>
          </div>

          <Separator />

          {/* Documents */}
          <div className="space-y-3">
            <h3 className="text-xs font-medium tracking-[0.02em] text-muted-foreground">
              Documents
            </h3>

            {docLinks.length === 0 ? (
              <p className="text-sm font-light text-muted-foreground">Nothing attached yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {docLinks.map((link) => {
                  const doc = allDocs.find((d) => d.id === link.documentId);
                  if (!doc) return null;
                  return (
                    <li key={link.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{doc.name}</span>
                      <div className="flex shrink-0 items-center gap-1">
                        <a
                          href={`/api/documents/${doc.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-foreground"
                          aria-label="Open document"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleUnlinkDoc(link.id)}
                          className="text-muted-foreground hover:text-destructive transition-colors"
                          aria-label="Remove document"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <AttachCombobox
              items={docComboboxItems}
              onSelect={handleAttachDoc}
              placeholder="Search documents…"
              triggerLabel="Attach document"
            />
          </div>

          <Separator />

          {/* Contractors */}
          <div className="space-y-3">
            <h3 className="text-xs font-medium tracking-[0.02em] text-muted-foreground">
              Contractors
            </h3>

            {contractorLinks.length === 0 ? (
              <p className="text-sm font-light text-muted-foreground">Nobody linked yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {contractorLinks.map((link) => {
                  const contractor = contractors.find((c) => c.id === link.contractorId);
                  if (!contractor) return null;
                  return (
                    <li key={link.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{contractor.name}</span>
                      <button
                        type="button"
                        onClick={() => handleUnlinkContractor(link.id)}
                        className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                        aria-label="Remove contractor"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <AttachCombobox
              items={contractorComboboxItems}
              onSelect={handleAttachContractor}
              placeholder="Search contractors…"
              triggerLabel="Link contractor"
            />
          </div>

          <Separator />

          {/* History */}
          <div className="space-y-1">
            <h3 className="text-xs font-medium tracking-[0.02em] text-muted-foreground">History</h3>
            {itemCompletions.length === 0 ? (
              <p className="text-sm font-light text-muted-foreground">No completions logged yet.</p>
            ) : (
              <div className="group">
                {itemCompletions.map((completion) => (
                  <CompletionRow key={completion.id} completion={completion} />
                ))}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
