"use client";

import type { Task } from "@honeydew/core";
import { Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { EditableField } from "@/components/editable-field";
import { useUpdateTask } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

type Props = {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function TaskDetailSheet({ task, open, onOpenChange }: Props) {
  const { homeId } = useDb();
  const updateTask = useUpdateTask(homeId);

  function update(patch: Parameters<typeof updateTask.mutate>[0]) {
    updateTask.mutate(patch);
  }

  // TODO: needs API endpoint — linked documents/contractors per entity.
  // The new API doesn't expose a list of document_links / contractor_links for
  // an arbitrary entity. Re-add once GET /v1/homes/:homeId/tasks/:id/documents
  // and .../contractors endpoints exist. Home context still required for future
  // wiring.
  void homeId;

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

          {/* TODO: needs API endpoint — documents linked to this task */}
          {/* TODO: needs API endpoint — contractors linked to this task */}
        </div>
      </SheetContent>
    </Sheet>
  );
}
