"use client";

import type { ContractorLink, DocumentLink, Task } from "@honeydew/core";
import { Badge, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, X } from "lucide-react";
import { AttachCombobox } from "@/components/attach-combobox";
import { useContractorLinks, useContractors, useDb, useDocumentLinks } from "@/lib/db";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string | Date;
};

const PRIORITY_LABEL: Record<Task["priority"], string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

const STATUS_LABEL: Record<Task["status"], string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
  cancelled: "Cancelled",
};

type Props = {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function TaskDetailSheet({ task, open, onOpenChange }: Props) {
  const { homeId } = useDb();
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

  const dueDate = task.dueDate
    ? task.dueDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="pr-6">{task.title}</SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Meta */}
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{STATUS_LABEL[task.status]}</Badge>
            <Badge variant="outline">{PRIORITY_LABEL[task.priority]}</Badge>
            {dueDate && <Badge variant="outline">Due {dueDate}</Badge>}
          </div>

          {task.description && <p className="text-muted-foreground text-sm">{task.description}</p>}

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
            <h3 className="text-sm font-medium">Contractors</h3>

            {contractorLinks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No contractors linked.</p>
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
