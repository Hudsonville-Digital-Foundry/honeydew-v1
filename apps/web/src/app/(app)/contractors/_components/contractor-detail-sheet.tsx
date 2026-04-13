"use client";

import type { Contractor, ContractorLink, DocumentLink } from "@honeydew/core";
import { Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Trash2, X } from "lucide-react";
import { AttachCombobox } from "@/components/attach-combobox";
import { EditableField } from "@/components/editable-field";
import {
  useContractorLinks,
  useContractors,
  useDb,
  useDocumentLinks,
  useMaintenanceItems,
  useTasks,
} from "@/lib/db";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string | Date;
};

type Props = {
  contractor: Contractor;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
};

export function ContractorDetailSheet({ contractor, open, onOpenChange, onDeleted }: Props) {
  const { homeId } = useDb();
  const { collection: contractorsCollection } = useContractors();
  const { data: tasks } = useTasks();
  const { data: maintenanceItems } = useMaintenanceItems();
  const { data: allDocLinks, collection: documentLinksCollection } = useDocumentLinks();
  const { data: allContractorLinks, collection: contractorLinksCollection } = useContractorLinks();

  const { data: allDocs = [] } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
    enabled: open,
  });

  // Contractor's task + maintenance links
  const contractorLinks = allContractorLinks.filter((l) => l.contractorId === contractor.id);
  const linkedTaskLinks = contractorLinks.filter((l) => l.entityType === "task");
  const linkedMaintenanceLinks = contractorLinks.filter((l) => l.entityType === "maintenance_item");
  const linkedTaskIds = new Set(linkedTaskLinks.map((l) => l.entityId));
  const linkedMaintenanceIds = new Set(linkedMaintenanceLinks.map((l) => l.entityId));

  // Document links for this contractor (via document_links table)
  const docLinks = allDocLinks.filter(
    (l) => l.entityType === "contractor" && l.entityId === contractor.id,
  );
  const linkedDocIds = new Set(docLinks.map((l) => l.documentId));

  // Combobox items
  const taskComboboxItems = tasks
    .filter((t) => !linkedTaskIds.has(t.id))
    .map((t) => ({ id: t.id, label: t.title }));
  const maintenanceComboboxItems = maintenanceItems
    .filter((m) => !linkedMaintenanceIds.has(m.id))
    .map((m) => ({ id: m.id, label: m.title }));
  const docComboboxItems = allDocs
    .filter((d) => !linkedDocIds.has(d.id))
    .map((d) => ({ id: d.id, label: d.name }));

  // Derived: most recent linked maintenance completion
  const linkedMaintenanceWithCompletion = linkedMaintenanceLinks
    .map((l) => maintenanceItems.find((m) => m.id === l.entityId))
    .filter((m): m is NonNullable<typeof m> => m !== undefined && m.lastCompletedAt !== null);
  const lastLinkedService =
    linkedMaintenanceWithCompletion.length > 0
      ? linkedMaintenanceWithCompletion
          .map((m) => m.lastCompletedAt as Date)
          .sort((a, b) => b.getTime() - a.getTime())[0]
      : null;

  // Field save handler — updates one field at a time
  function saveField(field: keyof Contractor, value: string) {
    const now = new Date();
    contractorsCollection.update(contractor.id, (draft) => {
      (draft as Record<string, unknown>)[field] = value.trim() || null;
      draft.updatedAt = now;
    });
  }

  function saveDateField(value: string) {
    const now = new Date();
    contractorsCollection.update(contractor.id, (draft) => {
      draft.lastServiceDate = value ? new Date(value) : null;
      draft.updatedAt = now;
    });
  }

  // Link/unlink handlers
  function handleLinkTask(taskId: string) {
    contractorLinksCollection.insert({
      id: crypto.randomUUID(),
      contractorId: contractor.id,
      entityType: "task",
      entityId: taskId,
      homeId,
      createdAt: new Date(),
    } satisfies ContractorLink);
  }

  function handleLinkMaintenance(maintenanceId: string) {
    contractorLinksCollection.insert({
      id: crypto.randomUUID(),
      contractorId: contractor.id,
      entityType: "maintenance_item",
      entityId: maintenanceId,
      homeId,
      createdAt: new Date(),
    } satisfies ContractorLink);
  }

  function handleLinkDoc(documentId: string) {
    documentLinksCollection.insert({
      id: crypto.randomUUID(),
      documentId,
      entityType: "contractor",
      entityId: contractor.id,
      homeId,
      createdAt: new Date(),
    } satisfies DocumentLink);
  }

  function handleUnlink(collection: "contractor" | "document", linkId: string) {
    if (collection === "contractor") {
      contractorLinksCollection.delete(linkId);
    } else {
      documentLinksCollection.delete(linkId);
    }
  }

  async function handleDelete() {
    if (!confirm(`Remove "${contractor.name}"?`)) return;
    const tx = contractorsCollection.delete(contractor.id);
    await tx.isPersisted.promise;
    onDeleted();
    onOpenChange(false);
  }

  const lastServiceDateValue = contractor.lastServiceDate
    ? new Date(contractor.lastServiceDate).toISOString().split("T")[0]
    : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="pr-6">{contractor.name}</SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Inline-editable fields */}
          <div className="space-y-2">
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Name</span>
              <EditableField
                value={contractor.name}
                onSave={(v) => saveField("name", v)}
                placeholder="Name"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Specialty</span>
              <EditableField
                value={contractor.specialty}
                onSave={(v) => saveField("specialty", v)}
                placeholder="e.g. Plumbing"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Company</span>
              <EditableField
                value={contractor.company}
                onSave={(v) => saveField("company", v)}
                placeholder="Company name"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Phone</span>
              <EditableField
                value={contractor.phone}
                onSave={(v) => saveField("phone", v)}
                placeholder="Phone number"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Email</span>
              <EditableField
                value={contractor.email}
                onSave={(v) => saveField("email", v)}
                placeholder="Email address"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-start gap-2 text-sm">
              <span className="text-muted-foreground pt-1">Notes</span>
              <EditableField
                value={contractor.notes}
                onSave={(v) => saveField("notes", v)}
                placeholder="Notes"
                type="textarea"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Last service</span>
              <EditableField
                value={lastServiceDateValue}
                onSave={saveDateField}
                placeholder="Set date"
                type="date"
              />
            </div>
            {lastLinkedService && (
              <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
                <span className="text-muted-foreground">Last linked</span>
                <span className="text-muted-foreground px-2 py-1 text-sm">
                  {lastLinkedService.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </div>
            )}
          </div>

          <Separator />

          {/* Tasks */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Tasks</h3>
            {linkedTaskLinks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No tasks linked.</p>
            ) : (
              <ul className="space-y-1.5">
                {linkedTaskLinks.map((link) => {
                  const task = tasks.find((t) => t.id === link.entityId);
                  if (!task) return null;
                  return (
                    <li key={link.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{task.title}</span>
                      <button
                        type="button"
                        onClick={() => handleUnlink("contractor", link.id)}
                        className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                        aria-label="Remove task"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <AttachCombobox
              items={taskComboboxItems}
              onSelect={handleLinkTask}
              placeholder="Search tasks…"
              triggerLabel="Link task"
            />
          </div>

          <Separator />

          {/* Maintenance */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Maintenance</h3>
            {linkedMaintenanceLinks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No maintenance items linked.</p>
            ) : (
              <ul className="space-y-1.5">
                {linkedMaintenanceLinks.map((link) => {
                  const item = maintenanceItems.find((m) => m.id === link.entityId);
                  if (!item) return null;
                  return (
                    <li key={link.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{item.title}</span>
                      <button
                        type="button"
                        onClick={() => handleUnlink("contractor", link.id)}
                        className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                        aria-label="Remove maintenance item"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <AttachCombobox
              items={maintenanceComboboxItems}
              onSelect={handleLinkMaintenance}
              placeholder="Search maintenance items…"
              triggerLabel="Link maintenance item"
            />
          </div>

          <Separator />

          {/* Documents */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Documents</h3>
            {docLinks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No documents attached.</p>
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
                          onClick={() => handleUnlink("document", link.id)}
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
              onSelect={handleLinkDoc}
              placeholder="Search documents…"
              triggerLabel="Attach document"
            />
          </div>

          <Separator />

          {/* Delete */}
          <button
            type="button"
            onClick={handleDelete}
            className="text-destructive hover:text-destructive/80 flex items-center gap-1.5 text-sm transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            Delete contractor
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
