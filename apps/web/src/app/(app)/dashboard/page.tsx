"use client";

import type { MaintenanceItem, Task } from "@honeydew/core";
import { Separator } from "@honeydew/ui";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Circle,
  ClipboardList,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useMaintenanceItems, useTasks } from "@/lib/db";
import { useSyncStatus } from "@/lib/use-sync-status";

const PRIORITY_DOT: Record<Task["priority"], string> = {
  low: "bg-slate-300",
  medium: "bg-blue-400",
  high: "bg-orange-400",
  urgent: "bg-red-500",
};

export default function DashboardPage() {
  const syncStatus = useSyncStatus();
  const { data: tasks } = useTasks();
  const { data: maintenance } = useMaintenanceItems();

  const now = new Date();
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  // Maintenance buckets
  const overdueItems = maintenance
    .filter((m) => m.nextDueAt !== null && m.nextDueAt < now)
    .sort((a, b) => (a.nextDueAt?.getTime() ?? 0) - (b.nextDueAt?.getTime() ?? 0));

  const upcomingItems = maintenance
    .filter((m) => m.nextDueAt !== null && m.nextDueAt >= now && m.nextDueAt <= thirtyDays)
    .sort((a, b) => (a.nextDueAt?.getTime() ?? 0) - (b.nextDueAt?.getTime() ?? 0))
    .slice(0, 5);

  // Task buckets
  const openTasks = tasks
    .filter((t) => t.status === "todo" || t.status === "in_progress")
    .sort((a, b) => {
      const pOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
      return pOrder[a.priority] - pOrder[b.priority];
    })
    .slice(0, 5);

  const hasAnything = overdueItems.length > 0 || upcomingItems.length > 0 || openTasks.length > 0;

  return (
    <main className="mx-auto max-w-2xl p-6 md:p-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <div className="flex items-center gap-1.5 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              syncStatus === "idle"
                ? "bg-green-500"
                : syncStatus === "syncing"
                  ? "bg-yellow-500 animate-pulse"
                  : syncStatus === "offline"
                    ? "bg-gray-400"
                    : "bg-red-500"
            }`}
          />
          <span className="text-muted-foreground capitalize">{syncStatus}</span>
        </div>
      </div>

      {!hasAnything && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-20 text-center">
          <CheckCircle2 className="mb-2 h-10 w-10 opacity-20" />
          <p className="font-medium">All caught up</p>
          <p className="text-sm">No overdue maintenance or open tasks.</p>
        </div>
      )}

      {/* Overdue maintenance */}
      {overdueItems.length > 0 && (
        <Section
          icon={<AlertCircle className="h-4 w-4 text-orange-500" />}
          title="Overdue maintenance"
          count={overdueItems.length}
          href="/maintenance"
          variant="warning"
        >
          {overdueItems.slice(0, 5).map((item, i) => (
            <div key={item.id}>
              {i > 0 && <Separator />}
              <MaintenanceRow item={item} now={now} />
            </div>
          ))}
          {overdueItems.length > 5 && (
            <div className="border-border border-t py-2 text-center">
              <Link href="/maintenance" className="text-muted-foreground text-xs hover:underline">
                +{overdueItems.length - 5} more
              </Link>
            </div>
          )}
        </Section>
      )}

      {/* Upcoming maintenance */}
      {upcomingItems.length > 0 && (
        <Section
          icon={<Wrench className="h-4 w-4 text-muted-foreground" />}
          title="Upcoming maintenance"
          href="/maintenance"
        >
          {upcomingItems.map((item, i) => (
            <div key={item.id}>
              {i > 0 && <Separator />}
              <MaintenanceRow item={item} now={now} />
            </div>
          ))}
        </Section>
      )}

      {/* Open tasks */}
      {openTasks.length > 0 && (
        <Section
          icon={<ClipboardList className="h-4 w-4 text-muted-foreground" />}
          title="Open tasks"
          count={tasks.filter((t) => t.status === "todo" || t.status === "in_progress").length}
          href="/tasks"
        >
          {openTasks.map((task, i) => (
            <div key={task.id}>
              {i > 0 && <Separator />}
              <TaskRow task={task} />
            </div>
          ))}
        </Section>
      )}
    </main>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Section({
  icon,
  title,
  count,
  href,
  variant,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count?: number;
  href: string;
  variant?: "warning";
  children: React.ReactNode;
}) {
  return (
    <section className="mb-6">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {icon}
          <h2
            className={`text-xs font-semibold uppercase tracking-wider ${
              variant === "warning" ? "text-orange-500" : "text-muted-foreground"
            }`}
          >
            {title}
          </h2>
          {count !== undefined && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-xs font-medium ${
                variant === "warning"
                  ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {count}
            </span>
          )}
        </div>
        <Link
          href={href}
          className="text-muted-foreground hover:text-foreground text-xs transition-colors"
        >
          View all →
        </Link>
      </div>
      <div className="bg-card border-border rounded-lg border px-4">{children}</div>
    </section>
  );
}

function MaintenanceRow({ item, now }: { item: MaintenanceItem; now: Date }) {
  const isOverdue = item.nextDueAt !== null && item.nextDueAt < now;
  const daysUntil =
    item.nextDueAt !== null
      ? Math.round((item.nextDueAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null;

  let dateLabel = "";
  if (daysUntil !== null) {
    if (daysUntil < 0) {
      const d = Math.abs(daysUntil);
      dateLabel = d === 1 ? "Yesterday" : `${d}d ago`;
    } else if (daysUntil === 0) {
      dateLabel = "Today";
    } else if (daysUntil === 1) {
      dateLabel = "Tomorrow";
    } else {
      dateLabel = `In ${daysUntil}d`;
    }
  }

  return (
    <div className="flex items-center gap-3 py-2.5">
      <CalendarClock
        className={`h-4 w-4 shrink-0 ${isOverdue ? "text-orange-500" : "text-muted-foreground"}`}
      />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.title}</span>
      {dateLabel && (
        <span
          className={`shrink-0 text-xs ${isOverdue ? "text-orange-500 font-medium" : "text-muted-foreground"}`}
        >
          {dateLabel}
        </span>
      )}
    </div>
  );
}

function TaskRow({ task }: { task: Task }) {
  const isDone = task.status === "done" || task.status === "cancelled";
  return (
    <div className="flex items-center gap-3 py-2.5">
      {isDone ? (
        <CheckCircle2 className="text-muted-foreground h-4 w-4 shrink-0" />
      ) : (
        <Circle className="text-muted-foreground h-4 w-4 shrink-0" />
      )}
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_DOT[task.priority]}`}
        title={`${task.priority} priority`}
      />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{task.title}</span>
      {task.dueDate && (
        <span className="text-muted-foreground shrink-0 text-xs">
          {task.dueDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        </span>
      )}
    </div>
  );
}
