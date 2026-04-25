"use client";

import type { Task } from "@honeydew/core";
import { Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { X } from "lucide-react";
import { EditableField } from "@/components/editable-field";
import {
  buildDocumentFileUrl,
  useEntityContractors,
  useEntityDocuments,
  useUnlinkContractor,
  useUnlinkDocument,
  useUpdateTask,
} from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

type Props = {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function TaskDetailSheet({ task, open, onOpenChange }: Props) {
  const { homeId } = useDb();
  const updateTask = useUpdateTask(homeId);
  const { data: linkedDocs = [] } = useEntityDocuments(homeId, "tasks", task.id);
  const { data: linkedContractors = [] } = useEntityContractors(homeId, "tasks", task.id);
  const unlinkDoc = useUnlinkDocument(homeId);
  const unlinkContractor = useUnlinkContractor(homeId);

  function update(patch: Parameters<typeof updateTask.mutate>[0]) {
    updateTask.mutate(patch);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            <EditableField
              value={task.title}
              onSave={(v) => {
                if (v.trim()) update({ id: task.id, title: v.trim() });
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
                update({ id: task.id, status: v });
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
                update({ id: task.id, priority: v });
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
              onSave={(v) => update({ id: task.id, dueDate: v ? new Date(v) : null })}
              placeholder="When?"
              type="date"
              className="text-xs"
            />
          </div>

          <EditableField
            value={task.description}
            onSave={(v) => update({ id: task.id, description: v.trim() || null })}
            placeholder="Notes, if you want them."
            type="textarea"
          />

          <Separator />

          {linkedDocs.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-medium text-muted-foreground tracking-[0.02em]">
                Documents
              </h3>
              <ul className="space-y-1">
                {linkedDocs.map((doc) => (
                  <li key={doc.id} className="group flex items-center gap-2">
                    <a
                      href={buildDocumentFileUrl(homeId, doc.id)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-foreground hover:text-primary flex-1 min-w-0 truncate"
                    >
                      {doc.name}
                    </a>
                    <button
                      type="button"
                      onClick={() => unlinkDoc.mutate({ documentId: doc.id, linkId: doc.linkId })}
                      className="shrink-0 text-muted-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition"
                      aria-label={`Unlink ${doc.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {linkedContractors.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-medium text-muted-foreground tracking-[0.02em]">
                Contractors
              </h3>
              <ul className="space-y-1">
                {linkedContractors.map((c) => (
                  <li key={c.id} className="group flex items-center gap-2 text-sm text-foreground">
                    <span className="flex-1 min-w-0 truncate">{c.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        unlinkContractor.mutate({ contractorId: c.id, linkId: c.linkId })
                      }
                      className="shrink-0 text-muted-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition"
                      aria-label={`Unlink ${c.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
