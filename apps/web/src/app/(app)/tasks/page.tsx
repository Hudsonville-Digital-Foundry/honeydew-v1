"use client";

import type { Task } from "@honeydew/core";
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
      <div className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">Tasks</h1>
          <p className="mt-1 text-sm font-light text-aether-text-muted">
            {open.length} open{done.length > 0 ? ` · ${done.length} completed` : ""}
          </p>
        </div>
        <AddTaskSheet />
      </div>

      {tasks.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-24 text-center">
          <p className="text-2xl font-light text-aether-text tracking-[-0.02em]">
            The list is empty.
          </p>
          <p className="max-w-xs text-sm font-light text-aether-text-muted">
            Add the thing you keep meaning to do.
          </p>
        </div>
      )}

      {open.length > 0 && (
        <div className="mb-8 rounded-2xl bg-card px-5 whisper-lift">
          {open.map((task) => (
            <TaskRow key={task.id} task={task} onClick={() => setSelectedTask(task)} />
          ))}
        </div>
      )}

      {done.length > 0 && (
        <section>
          <h2 className="mb-3 text-xs font-medium text-aether-text-muted tracking-[0.02em]">
            Completed
          </h2>
          <div className="rounded-2xl bg-card px-5 whisper-lift">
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
