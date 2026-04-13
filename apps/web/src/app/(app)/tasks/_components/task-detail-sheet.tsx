"use client";

import type { Task } from "@honeydew/core";
import { Badge, Button, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, X } from "lucide-react";
import { useState } from "react";
import { AttachCombobox } from "@/components/attach-combobox";
import { useDb } from "@/lib/db/provider";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string | Date;
};

type DocumentLink = {
  id: string;
  documentId: string;
  entityType: string;
  entityId: string;
  homeId: string;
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
  const queryClient = useQueryClient();
  const [linking, setLinking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: links = [] } = useQuery<DocumentLink[]>({
    queryKey: ["document-links", "entity", "task", task.id],
    queryFn: async () => {
      const res = await fetch(
        `/api/document-links?homeId=${homeId}&entityType=task&entityId=${task.id}`,
      );
      if (!res.ok) throw new Error("Failed to load links");
      return res.json();
    },
    enabled: open,
  });

  const { data: allDocs = [] } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
    enabled: open,
  });

  const linkedDocIds = new Set(links.map((l) => l.documentId));

  const comboboxItems = allDocs
    .filter((d) => !linkedDocIds.has(d.id))
    .map((d) => ({ id: d.id, label: d.name }));

  const linkedDocs = links
    .map((link) => ({
      link,
      doc: allDocs.find((d) => d.id === link.documentId),
    }))
    .filter((item): item is { link: DocumentLink; doc: DocumentRecord } => item.doc !== undefined);

  async function handleAttach(documentId: string) {
    setLinking(true);
    setError(null);
    try {
      const res = await fetch("/api/document-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId, entityType: "task", entityId: task.id }),
      });
      if (!res.ok) {
        const body = await res.json<{ error?: string }>();
        throw new Error(body.error ?? `Failed to attach (${res.status})`);
      }
      queryClient.invalidateQueries({
        queryKey: ["document-links", "entity", "task", task.id],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to attach document");
    } finally {
      setLinking(false);
    }
  }

  async function handleUnlink(linkId: string) {
    setError(null);
    try {
      const res = await fetch(`/api/document-links/${linkId}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`Failed to remove link (${res.status})`);
      queryClient.invalidateQueries({
        queryKey: ["document-links", "entity", "task", task.id],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove link");
    }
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

          {task.description && (
            <p className="text-muted-foreground text-sm">{task.description}</p>
          )}

          <Separator />

          {/* Documents */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Documents</h3>

            {linkedDocs.length === 0 ? (
              <p className="text-muted-foreground text-sm">No documents attached.</p>
            ) : (
              <ul className="space-y-1.5">
                {linkedDocs.map(({ link, doc }) => (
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
                        onClick={() => handleUnlink(link.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                        aria-label="Remove document"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <AttachCombobox
              items={comboboxItems}
              onSelect={handleAttach}
              placeholder="Search documents…"
              disabled={linking}
              triggerLabel="Attach document"
            />

            {error && <p className="text-destructive text-xs">{error}</p>}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
