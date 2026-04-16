"use client";

import type { Task } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { CheckCircle2, Circle, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTasks } from "@/lib/db";
import { formatTaskDueDate } from "./relative-date";

const PRIORITY_DOT_SIZE: Record<Task["priority"], string> = {
  low: "h-1.5 w-1.5 bg-aether-outline",
  medium: "h-2 w-2 bg-aether-outline",
  high: "h-2 w-2 bg-aether-mint",
  urgent: "h-2.5 w-2.5 bg-destructive",
};

type Props = {
  task: Task;
  onClick: () => void;
};

export function TaskRow({ task, onClick }: Props) {
  const { collection } = useTasks();
  const [completing, setCompleting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isDone = task.status === "done" || task.status === "cancelled";
  const due = formatTaskDueDate(task.dueDate);

  async function handleToggleDone(e: React.MouseEvent) {
    e.stopPropagation();
    if (completing) return;
    setCompleting(true);
    try {
      const now = new Date();
      const tx = collection.update(task.id, (draft) => {
        draft.status = isDone ? "todo" : "done";
        draft.completedAt = isDone ? null : now;
        draft.updatedAt = now;
      });
      await tx.isPersisted.promise;
    } finally {
      setCompleting(false);
    }
  }

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation();
    if (deleting) return;
    setDeleting(true);
    try {
      const tx = collection.delete(task.id);
      await tx.isPersisted.promise;
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className={cn(
        "group flex cursor-pointer items-start gap-3 py-4 first:pt-5 last:pb-5",
        (deleting || completing) && "opacity-50",
      )}
    >
      {/* Complete toggle */}
      <button
        type="button"
        onClick={handleToggleDone}
        disabled={completing}
        className={cn(
          "mt-0.5 shrink-0 transition-colors",
          isDone
            ? "text-aether-mint hover:text-aether-text-muted"
            : "text-aether-text-muted hover:text-aether-forest",
        )}
        aria-label={isDone ? `Reopen "${task.title}"` : `Complete "${task.title}"`}
      >
        {isDone ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
      </button>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span
            className={cn("inline-block shrink-0 rounded-full", PRIORITY_DOT_SIZE[task.priority])}
            title={`${task.priority} priority`}
          />
          <span
            className={cn(
              "font-normal leading-snug text-aether-text",
              isDone && "text-aether-text-muted line-through",
            )}
          >
            {task.title}
          </span>
          {due.variant !== "none" && (
            <span
              className={cn("text-xs font-light", {
                "text-destructive": due.variant === "overdue",
                "text-aether-overdue": due.variant === "today",
                "text-aether-due-soon": due.variant === "soon",
                "text-aether-text-muted": due.variant === "normal",
              })}
            >
              {due.label}
            </span>
          )}
        </div>
        {task.description && (
          <p className="mt-1 text-sm font-light leading-snug text-aether-text-muted">
            {task.description}
          </p>
        )}
      </div>

      {/* Delete (visible on hover) */}
      <button
        type="button"
        onClick={handleDelete}
        disabled={deleting}
        className="mt-0.5 shrink-0 text-aether-outline opacity-0 transition-all hover:text-destructive group-hover:opacity-100"
        aria-label={`Delete "${task.title}"`}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
