"use client";

import type { Task } from "@honeydew/core";
import { Separator } from "@honeydew/ui";
import { useState } from "react";
import { useTasks } from "@/lib/db";
import { AddTaskSheet } from "./_components/add-task-sheet";
import { TaskDetailSheet } from "./_components/task-detail-sheet";
import { TaskRow } from "./_components/task-row";

export default function TasksPage() {
  const { data: tasks } = useTasks();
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
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tasks</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {open.length} open{done.length > 0 ? ` · ${done.length} completed` : ""}
          </p>
        </div>
        <AddTaskSheet />
      </div>

      {tasks.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-16 text-center">
          <p className="text-sm">No tasks yet.</p>
          <p className="text-sm">Add something to get started.</p>
        </div>
      )}

      {open.length > 0 && (
        <div className="bg-card border-border mb-6 rounded-lg border px-4">
          {open.map((task, i) => (
            <div key={task.id}>
              {i > 0 && <Separator />}
              <TaskRow task={task} onClick={() => setSelectedTask(task)} />
            </div>
          ))}
        </div>
      )}

      {done.length > 0 && (
        <section>
          <h2 className="text-muted-foreground mb-2 text-xs font-semibold uppercase tracking-wider">
            Completed
          </h2>
          <div className="bg-card border-border rounded-lg border px-4">
            {done.map((task, i) => (
              <div key={task.id}>
                {i > 0 && <Separator />}
                <TaskRow task={task} onClick={() => setSelectedTask(task)} />
              </div>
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
