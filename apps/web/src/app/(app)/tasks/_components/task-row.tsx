"use client";

import type { Task } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { CheckCircle2, Circle, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTasks } from "@/lib/db";
import { formatTaskDueDate } from "./relative-date";

const PRIORITY_DOT: Record<Task["priority"], string> = {
  low: "bg-slate-300",
  medium: "bg-blue-400",
  high: "bg-orange-400",
  urgent: "bg-red-500",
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
        "group flex cursor-pointer items-start gap-3 py-3",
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
            ? "text-green-500 hover:text-muted-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
        aria-label={isDone ? `Reopen "${task.title}"` : `Complete "${task.title}"`}
      >
        {isDone ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
      </button>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span
            className={cn(
              "inline-block h-2 w-2 shrink-0 rounded-full",
              PRIORITY_DOT[task.priority],
            )}
            title={`${task.priority} priority`}
          />
          <span
            className={cn(
              "font-medium leading-snug",
              isDone && "text-muted-foreground line-through",
            )}
          >
            {task.title}
          </span>
          {due.variant !== "none" && (
            <span
              className={cn("text-xs", {
                "text-red-500 font-medium": due.variant === "overdue",
                "text-orange-500 font-medium": due.variant === "today",
                "text-yellow-600 dark:text-yellow-400": due.variant === "soon",
                "text-muted-foreground": due.variant === "normal",
              })}
            >
              {due.label}
            </span>
          )}
        </div>
        {task.description && (
          <p className="text-muted-foreground mt-0.5 text-sm leading-snug">{task.description}</p>
        )}
      </div>

      {/* Delete (visible on hover) */}
      <button
        type="button"
        onClick={handleDelete}
        disabled={deleting}
        className="text-muted-foreground/40 hover:text-destructive mt-0.5 shrink-0 opacity-0 transition-all group-hover:opacity-100"
        aria-label={`Delete "${task.title}"`}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
