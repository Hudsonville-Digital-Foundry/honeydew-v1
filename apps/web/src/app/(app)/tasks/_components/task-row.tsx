"use client";

import type { Task } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { CheckCircle2, Circle, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTasks } from "@/lib/db";
import { formatTaskDueDate } from "./relative-date";

const PRIORITY_DOT_SIZE: Record<Task["priority"], string> = {
  low: "h-1.5 w-1.5 bg-muted",
  medium: "h-2 w-2 bg-muted",
  high: "h-2 w-2 bg-primary",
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
            ? "text-primary hover:text-muted-foreground"
            : "text-muted-foreground hover:text-primary",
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
              "font-normal leading-snug text-foreground",
              isDone && "text-muted-foreground line-through",
            )}
          >
            {task.title}
          </span>
          {due.variant !== "none" && (
            <span
              className={cn("text-xs font-light", {
                "text-destructive": due.variant === "overdue",
                "text-destructive": due.variant === "today",
                "text-warning": due.variant === "soon",
                "text-muted-foreground": due.variant === "normal",
              })}
            >
              {due.label}
            </span>
          )}
        </div>
        {task.description && (
          <p className="mt-1 text-sm font-light leading-snug text-muted-foreground">
            {task.description}
          </p>
        )}
      </div>

      {/* Delete (visible on hover) */}
      <button
        type="button"
        onClick={handleDelete}
        disabled={deleting}
        className="mt-0.5 shrink-0 text-muted-foreground opacity-0 transition-all hover:text-destructive group-hover:opacity-100"
        aria-label={`Delete "${task.title}"`}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
