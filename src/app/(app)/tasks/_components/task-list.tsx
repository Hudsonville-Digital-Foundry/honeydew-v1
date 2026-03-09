"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { createTask, updateTask } from "@/features/tasks/actions";
import type { TaskWithTags } from "@/features/tasks/queries";
import { FilterBar } from "./filter-bar";
import { TaskDetailSheet } from "./task-detail-sheet";

function formatDate(date: Date | null) {
  if (!date) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

const PRIORITY_COLORS: Record<string, string> = {
  high: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  medium:
    "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  low: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
};

export function TaskList({
  tasks,
  tags,
  members,
  selectedTask,
  contractors,
  linkedContractors,
}: {
  tasks: TaskWithTags[];
  tags: { id: string; name: string; color: string }[];
  members: { userId: string; role: string; userName: string }[];
  selectedTask?: TaskWithTags | null;
  contractors: { id: string; name: string; company: string | null; specialty: string | null }[];
  linkedContractors: { id: string; name: string }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [newTitle, setNewTitle] = useState("");
  const [isPending, startTransition] = useTransition();
  const [showCompleted, setShowCompleted] = useState(false);

  const activeTasks = tasks.filter((t) => t.status !== "done");
  const completedTasks = tasks.filter((t) => t.status === "done");

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;

    setNewTitle("");
    startTransition(async () => {
      await createTask(title);
    });
  }

  function handleToggleDone(task: TaskWithTags) {
    const newStatus = task.status === "done" ? "todo" : "done";
    startTransition(async () => {
      await updateTask(task.id, { status: newStatus });
    });
  }

  function openDetail(taskId: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("id", taskId);
    router.push(`/tasks?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-4">
      <FilterBar tags={tags} members={members} />

      {/* Quick-add input */}
      <form onSubmit={handleQuickAdd}>
        <Input
          type="text"
          placeholder="What needs to be done?"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          disabled={isPending}
        />
      </form>

      {/* Active tasks */}
      {activeTasks.length === 0 && completedTasks.length === 0 && (
        <p className="text-muted-foreground text-sm text-center py-8">
          No tasks yet. Add one above to get started.
        </p>
      )}

      <div className="flex flex-col">
        {activeTasks.map((task) => (
          <div
            key={task.id}
            role="button"
            tabIndex={0}
            onClick={() => openDetail(task.id)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDetail(task.id); } }}
            className="cursor-pointer flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-muted/50 transition-colors text-left w-full group"
          >
            <div
              onClick={(e) => {
                e.stopPropagation();
                handleToggleDone(task);
              }}
            >
              <Checkbox checked={false} />
            </div>

            <span className="flex-1 text-sm truncate">{task.title}</span>

            {task.priority !== "none" && (
              <Badge
                variant="secondary"
                className={PRIORITY_COLORS[task.priority] ?? ""}
              >
                {task.priority}
              </Badge>
            )}

            {task.tags.map((tag) => (
              <Badge
                key={tag.id}
                variant="outline"
                style={{ borderColor: tag.color, color: tag.color }}
              >
                {tag.name}
              </Badge>
            ))}

            {task.dueDate && (
              <span className="text-xs text-muted-foreground shrink-0">
                {formatDate(task.dueDate)}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Show completed toggle */}
      {completedTasks.length > 0 && (
        <div className="flex flex-col gap-0">
          <button
            type="button"
            onClick={() => setShowCompleted(!showCompleted)}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors py-2 text-center"
          >
            {showCompleted ? "Hide" : "Show"} completed ({completedTasks.length}
            )
          </button>

          {showCompleted && (
            <div className="flex flex-col">
              {completedTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => openDetail(task.id)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-muted/50 transition-colors text-left w-full opacity-50"
                >
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleDone(task);
                    }}
                  >
                    <Checkbox checked={true} />
                  </div>
                  <span className="flex-1 text-sm truncate line-through">
                    {task.title}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedTask && (
        <TaskDetailSheet
          key={selectedTask.id}
          task={selectedTask}
          tags={tags}
          members={members}
          contractors={contractors}
          linkedContractors={linkedContractors}
        />
      )}
    </div>
  );
}
