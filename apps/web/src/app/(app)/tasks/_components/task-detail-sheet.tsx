"use client";

import type { ContractorLink, DocumentLink, Task } from "@honeydew/core";
import { Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, X } from "lucide-react";
import { AttachCombobox } from "@/components/attach-combobox";
import { EditableField } from "@/components/editable-field";
import { useContractorLinks, useContractors, useDb, useDocumentLinks, useTasks } from "@/lib/db";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string | Date;
};

type Props = {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function TaskDetailSheet({ task, open, onOpenChange }: Props) {
  const { homeId } = useDb();
  const { collection: tasksCollection } = useTasks();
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

  // Document links for this task
  const docLinks = allDocLinks.filter((l) => l.entityType === "task" && l.entityId === task.id);
  const linkedDocIds = new Set(docLinks.map((l) => l.documentId));
  const docComboboxItems = allDocs
    .filter((d) => !linkedDocIds.has(d.id))
    .map((d) => ({ id: d.id, label: d.name }));

  // Contractor links for this task
  const contractorLinks = allContractorLinks.filter(
    (l) => l.entityType === "task" && l.entityId === task.id,
  );
  const linkedContractorIds = new Set(contractorLinks.map((l) => l.contractorId));
  const contractorComboboxItems = contractors
    .filter((c) => !linkedContractorIds.has(c.id))
    .map((c) => ({ id: c.id, label: c.name }));

  function handleAttachDoc(documentId: string) {
    documentLinksCollection.insert({
      id: crypto.randomUUID(),
      documentId,
      entityType: "task",
      entityId: task.id,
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
      entityType: "task",
      entityId: task.id,
      homeId,
      createdAt: new Date(),
    } satisfies ContractorLink);
  }

  function handleUnlinkContractor(linkId: string) {
    contractorLinksCollection.delete(linkId);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            <EditableField
              value={task.title}
              onSave={(v) => {
                if (v.trim())
                  tasksCollection.update(task.id, (draft) => {
                    draft.title = v.trim();
                    draft.updatedAt = new Date();
                  });
              }}
              placeholder="Task title"
              className="text-2xl font-light tracking-[-0.02em] text-foreground"
            />
          </SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Meta */}
          <div className="flex flex-wrap gap-2">
            <select
              value={task.status}
              onChange={(e) => {
                const v = e.target.value as Task["status"];
                tasksCollection.update(task.id, (draft) => {
                  draft.status = v;
                  draft.updatedAt = new Date();
                });
              }}
              className="rounded-full border border-border/40 bg-transparent px-3 py-1 text-xs text-foreground focus:border-primary focus:outline-none"
            >
              <option value="todo">To do</option>
              <option value="in_progress">In progress</option>
              <option value="done">Done</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select
              value={task.priority}
              onChange={(e) => {
                const v = e.target.value as Task["priority"];
                tasksCollection.update(task.id, (draft) => {
                  draft.priority = v;
                  draft.updatedAt = new Date();
                });
              }}
              className="rounded-full border border-border/40 bg-transparent px-3 py-1 text-xs text-foreground focus:border-primary focus:outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <EditableField
              value={task.dueDate ? task.dueDate.toISOString().slice(0, 10) : null}
              onSave={(v) =>
                tasksCollection.update(task.id, (draft) => {
                  draft.dueDate = v ? new Date(v) : null;
                  draft.updatedAt = new Date();
                })
              }
              placeholder="When?"
              type="date"
              className="text-xs"
            />
          </div>

          <EditableField
            value={task.description}
            onSave={(v) =>
              tasksCollection.update(task.id, (draft) => {
                draft.description = v.trim() || null;
                draft.updatedAt = new Date();
              })
            }
            placeholder="Notes, if you want them."
            type="textarea"
          />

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
        </div>
      </SheetContent>
    </Sheet>
  );
}
