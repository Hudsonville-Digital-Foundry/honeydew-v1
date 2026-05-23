"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { HollowCheck } from "@/components/hollow-check";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { PriorityDot } from "@/components/priority-dot";
import { useCreateTask, useMaintenanceItems, useTasks, useUpdateTask } from "@/lib/hooks";

const DAY_MS = 24 * 60 * 60 * 1000;

function relDue(d: Date, now: Date): string {
  const diff = d.getTime() - now.getTime();
  const days = Math.round(diff / DAY_MS);
  if (days < -1) return `${Math.abs(days)}d ago`;
  if (days === -1) return "Yesterday";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 7) return `In ${days}d`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function weekdayShort(d: Date): string {
  return d.toLocaleDateString("en-US", { weekday: "short" });
}

export function WorkColumns({ homeId }: { homeId: string }) {
  const { data: tasks = [] } = useTasks(homeId);
  const { data: maintenance = [] } = useMaintenanceItems(homeId);
  const updateTask = useUpdateTask(homeId);
  const createTask = useCreateTask(homeId);
  const [draft, setDraft] = useState("");

  const handleQuickAdd = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const title = draft.trim();
    if (!title || createTask.isPending) return;
    createTask.mutate(
      { title, priority: "medium", status: "todo" },
      { onSuccess: () => setDraft("") },
    );
  };

  const now = new Date();

  const openTasks = tasks
    .filter((t) => t.status !== "done" && t.status !== "cancelled")
    .sort((a, b) => {
      const ad = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
      const bd = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
      return ad - bd;
    });

  const firstOverdue = openTasks.find((t) => t.dueDate !== null && new Date(t.dueDate) < now);
  const overdueDays = firstOverdue?.dueDate
    ? Math.abs(Math.round((new Date(firstOverdue.dueDate).getTime() - now.getTime()) / DAY_MS))
    : 0;

  const topTasks = openTasks.slice(0, 5);
  const remainingCount = Math.max(0, openTasks.length - topTasks.length);

  const sortedMaintenance = [...maintenance]
    .filter((m) => m.nextDueAt !== null)
    .sort((a, b) => {
      const ad = a.nextDueAt ? new Date(a.nextDueAt).getTime() : Infinity;
      const bd = b.nextDueAt ? new Date(b.nextDueAt).getTime() : Infinity;
      return ad - bd;
    })
    .slice(0, 5);

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.2fr_1fr]">
      {/* Open work */}
      <KodamaCard className="p-0">
        <div className="flex items-center justify-between px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
          <div className="flex items-center gap-2">
            <MSym name="checklist" size={16} className="text-muted-foreground" />
            <span className="text-sm text-foreground">Open work</span>
            <span className="text-xs text-muted-foreground">· {openTasks.length}</span>
          </div>
          <Link href="/tasks" className="text-[11px] text-muted-foreground hover:text-primary">
            See all →
          </Link>
        </div>

        <div className="border-b border-border/40 px-4 pb-3 sm:px-5">
          <form
            onSubmit={handleQuickAdd}
            className="flex min-h-11 items-center gap-3 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground transition-colors focus-within:border-primary/45 focus-within:text-foreground"
          >
            <MSym name="add" size={16} />
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-full bg-transparent text-foreground outline-none placeholder:text-muted-foreground/70 disabled:opacity-50"
              placeholder="Add a chore — press enter"
              disabled={createTask.isPending}
              aria-label="Quick-add a task"
            />
            <kbd className="font-mono text-[10px] text-muted-foreground">↵</kbd>
          </form>
        </div>

        {firstOverdue && (
          <div className="border-b border-border/40 bg-destructive/5 px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2 text-xs text-destructive">
              <MSym name="error" size={14} fill={1} />
              <span className="truncate">Overdue — {firstOverdue.title}</span>
              <span className="ml-auto font-mono text-[11px]">{overdueDays}d ago</span>
            </div>
          </div>
        )}

        {topTasks.length === 0 ? (
          <div className="px-5 py-6 text-center text-sm text-muted-foreground">
            No open tasks — you're caught up.
          </div>
        ) : (
          <div className="divide-y divide-border/40 px-4 sm:px-5">
            {topTasks.map((t) => {
              const due = t.dueDate ? new Date(t.dueDate) : null;
              const dueLabel = due
                ? due < now
                  ? relDue(due, now)
                  : due.getTime() - now.getTime() < 7 * DAY_MS
                    ? weekdayShort(due)
                    : relDue(due, now)
                : "";
              return (
                <div key={t.id} className="flex items-center gap-3 py-3">
                  <HollowCheck
                    checked={t.status === "done"}
                    onClick={() =>
                      updateTask.mutate({
                        id: t.id,
                        status: t.status === "done" ? "todo" : "done",
                        completedAt: t.status === "done" ? null : new Date(),
                      })
                    }
                  />
                  <PriorityDot priority={t.priority} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-foreground">{t.title}</div>
                    {t.description && (
                      <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {t.description}
                      </div>
                    )}
                  </div>
                  {dueLabel && (
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                      {dueLabel}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {remainingCount > 0 && (
          <div className="border-t border-border/40 px-4 py-3 text-center sm:px-5">
            <Link href="/tasks" className="text-[11px] text-muted-foreground hover:text-primary">
              + {remainingCount} more · open full list →
            </Link>
          </div>
        )}
      </KodamaCard>

      {/* Maintenance */}
      <KodamaCard className="p-0">
        <div className="flex items-center justify-between px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
          <div className="flex items-center gap-2">
            <MSym name="build_circle" size={16} className="text-muted-foreground" />
            <span className="text-sm text-foreground">Maintenance</span>
          </div>
          <Link
            href="/maintenance"
            className="text-[11px] text-muted-foreground hover:text-primary"
          >
            Schedule →
          </Link>
        </div>

        {sortedMaintenance.length === 0 ? (
          <div className="px-5 pb-5 text-center text-sm text-muted-foreground">
            No maintenance scheduled yet.
          </div>
        ) : (
          <div className="space-y-0 divide-y divide-border/40 px-4 pb-4 sm:px-5">
            {sortedMaintenance.map((m) => {
              const due = m.nextDueAt ? new Date(m.nextDueAt) : null;
              const diff = due ? due.getTime() - now.getTime() : 0;
              const isOverdue = due !== null && due < now;
              const isSoon = due !== null && !isOverdue && diff < 7 * DAY_MS;
              const tone: "destructive" | "warning" | "muted" = isOverdue
                ? "destructive"
                : isSoon
                  ? "warning"
                  : "muted";
              const dateLabel = due ? relDue(due, now) : "—";
              return (
                <div key={m.id} className="flex items-center gap-3 py-3">
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                      tone === "destructive"
                        ? "bg-destructive/15 text-destructive"
                        : tone === "warning"
                          ? "bg-warning/20 text-warning-foreground"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <MSym name="build_circle" size={14} />
                  </div>
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">{m.title}</span>
                  <span
                    className={`text-[11px] font-light ${
                      tone === "destructive"
                        ? "text-destructive"
                        : tone === "warning"
                          ? "text-warning-foreground"
                          : "text-muted-foreground"
                    }`}
                  >
                    {dateLabel}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </KodamaCard>
    </div>
  );
}
