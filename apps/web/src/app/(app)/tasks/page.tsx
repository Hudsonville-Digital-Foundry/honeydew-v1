"use client";

import type { Task } from "@honeydew/core";
import { EmptyState, PageHeader, RowListSkeleton } from "@honeydew/ui";
import { useState } from "react";
import { useTasks } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { AddTaskSheet } from "./_components/add-task-sheet";
import { TaskDetailSheet } from "./_components/task-detail-sheet";
import { TaskRow } from "./_components/task-row";

export default function TasksPage() {
  const { homeId } = useDb();
  const { data: tasks = [], isLoading } = useTasks(homeId);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const open = tasks
    .filter((t) => t.status === "todo" || t.status === "in_progress")
    .sort((a, b) => {
      const pOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
      const pDiff = pOrder[a.priority] - pOrder[b.priority];
      if (pDiff !== 0) return pDiff;
      if (a.dueDate && b.dueDate) return a.dueDate.getTime() - b.dueDate.getTime();
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });

  const done = tasks
    .filter((t) => t.status === "done" || t.status === "cancelled")
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, 20);

  return (
    <div>
      <PageHeader
        title="Tasks"
        description={`${open.length} open${done.length > 0 ? ` · ${done.length} completed` : ""}`}
        actions={<AddTaskSheet />}
      />

      {isLoading && <RowListSkeleton className="mb-8" />}

      {!isLoading && tasks.length === 0 && (
        <EmptyState
          title="The list is empty."
          description="Add the thing you keep meaning to do."
        />
      )}

      {open.length > 0 && (
        <div className="mb-8 rounded-2xl bg-card px-5 shadow-sm">
          {open.map((task) => (
            <TaskRow key={task.id} task={task} onClick={() => setSelectedTask(task)} />
          ))}
        </div>
      )}

      {done.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
            Completed
          </h2>
          <div className="rounded-2xl bg-card px-5 shadow-sm">
            {done.map((task) => (
              <TaskRow key={task.id} task={task} onClick={() => setSelectedTask(task)} />
            ))}
          </div>
        </section>
      )}

      {selectedTask && (
        <TaskDetailSheet
          task={selectedTask}
          open={!!selectedTask}
          onOpenChange={(o) => {
            if (!o) setSelectedTask(null);
          }}
        />
      )}
    </div>
  );
}
