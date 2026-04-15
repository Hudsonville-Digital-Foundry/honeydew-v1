"use client";

import type { MaintenanceItem, Task } from "@honeydew/core";
import { cn, HomePulse } from "@honeydew/ui";
import { CalendarClock, Circle, ClipboardList, Wrench } from "lucide-react";
import Link from "next/link";
import { useMaintenanceItems, useTasks } from "@/lib/db";
import { useSyncStatus } from "@/lib/use-sync-status";

const PRIORITY_DOT_SIZE: Record<Task["priority"], string> = {
  low: "h-1.5 w-1.5 bg-aether-outline",
  medium: "h-2 w-2 bg-aether-outline",
  high: "h-2 w-2 bg-aether-mint",
  urgent: "h-2.5 w-2.5 bg-destructive",
};

export default function DashboardPage() {
  const syncStatus = useSyncStatus();
  const { data: tasks } = useTasks();
  const { data: maintenance } = useMaintenanceItems();

  const now = new Date();
  const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const overdueItems = maintenance
    .filter((m) => m.nextDueAt !== null && m.nextDueAt < now)
    .sort((a, b) => (a.nextDueAt?.getTime() ?? 0) - (b.nextDueAt?.getTime() ?? 0));

  const upcomingItems = maintenance
    .filter((m) => m.nextDueAt !== null && m.nextDueAt >= now && m.nextDueAt <= thirtyDays)
    .sort((a, b) => (a.nextDueAt?.getTime() ?? 0) - (b.nextDueAt?.getTime() ?? 0))
    .slice(0, 5);

  const openTasks = tasks
    .filter((t) => t.status === "todo" || t.status === "in_progress")
    .sort((a, b) => {
      const pOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
      return pOrder[a.priority] - pOrder[b.priority];
    })
    .slice(0, 5);

  const hasAnything = overdueItems.length > 0 || upcomingItems.length > 0 || openTasks.length > 0;

  // First upcoming item — used in the empty-state tagline
  const nextUp = upcomingItems[0] ?? overdueItems[0];

  return (
    <main className="relative mx-auto max-w-2xl p-6 md:p-8">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-64 mesh-wash" />

      {/* Header */}
      <div className="mb-8 flex items-end justify-between">
        <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">Dashboard</h1>
        <SyncIndicator status={syncStatus} />
      </div>

      {!hasAnything && <EmptyState nextItem={nextUp} />}

      {overdueItems.length > 0 && (
        <Section
          icon={<Circle className="h-3 w-3 fill-aether-overdue text-aether-overdue" />}
          title="Overdue maintenance"
          count={overdueItems.length}
          href="/maintenance"
        >
          {overdueItems.slice(0, 5).map((item) => (
            <MaintenanceRow key={item.id} item={item} now={now} />
          ))}
          {overdueItems.length > 5 && (
            <div className="py-3 text-center">
              <Link
                href="/maintenance"
                className="text-xs font-light text-aether-text-muted hover:text-aether-forest"
              >
                See the rest
              </Link>
            </div>
          )}
        </Section>
      )}

      {upcomingItems.length > 0 && (
        <Section
          icon={<Wrench className="h-4 w-4 text-aether-text-muted" />}
          title="Upcoming maintenance"
          href="/maintenance"
        >
          {upcomingItems.map((item) => (
            <MaintenanceRow key={item.id} item={item} now={now} />
          ))}
        </Section>
      )}

      {openTasks.length > 0 && (
        <Section
          icon={<ClipboardList className="h-4 w-4 text-aether-text-muted" />}
          title="Open tasks"
          count={tasks.filter((t) => t.status === "todo" || t.status === "in_progress").length}
          href="/tasks"
        >
          {openTasks.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </Section>
      )}
    </main>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SyncIndicator({
  status,
}: {
  status: "idle" | "syncing" | "offline" | "error";
}) {
  if (status === "idle") {
    return (
      <span className="flex items-center gap-2 text-xs font-light text-aether-text-muted">
        <HomePulse />
        All in sync
      </span>
    );
  }
  if (status === "syncing") {
    return (
      <span className="flex items-center gap-2 text-xs font-light text-aether-text-muted">
        <HomePulse />
        Catching up
      </span>
    );
  }
  if (status === "offline") {
    return (
      <span className="flex items-center gap-2 text-xs font-light text-aether-text-muted">
        <span className="h-2 w-2 rounded-full bg-aether-outline" />
        Saved locally
      </span>
    );
  }
  return (
    <span className="flex items-center gap-2 text-xs font-light text-destructive">
      <span className="h-2 w-2 rounded-full bg-destructive" />
      Sync error
    </span>
  );
}

function EmptyState({ nextItem }: { nextItem: MaintenanceItem | undefined }) {
  const tagline = (() => {
    if (!nextItem || !nextItem.nextDueAt) {
      return "Nothing on the calendar. Add a chore or a maintenance item to get started.";
    }
    const date = nextItem.nextDueAt.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
    });
    return `Next on the calendar: ${nextItem.title.toLowerCase()} — ${date}.`;
  })();

  return (
    <div className="flex flex-col items-center gap-4 py-24 text-center">
      <HomePulse className="!h-3 !w-3" />
      <p className="text-2xl font-light text-aether-text tracking-[-0.02em]">All caught up.</p>
      <p className="max-w-xs text-sm font-light text-aether-text-muted">{tagline}</p>
    </div>
  );
}

function Section({
  icon,
  title,
  count,
  href,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count?: number;
  href: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-sm font-normal text-aether-text">{title}</h2>
          {count !== undefined && (
            <span className="text-xs font-light text-aether-text-muted">·  {count}</span>
          )}
        </div>
        <Link
          href={href}
          className="text-xs font-light text-aether-text-muted transition-colors hover:text-aether-forest"
        >
          See all →
        </Link>
      </div>
      <div className="rounded-2xl bg-card px-5 whisper-lift">{children}</div>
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
    <div className="flex items-center gap-3 py-4 first:pt-5 last:pb-5">
      <CalendarClock
        className={cn(
          "h-4 w-4 shrink-0",
          isOverdue ? "text-aether-overdue" : "text-aether-text-muted",
        )}
      />
      <span className="min-w-0 flex-1 truncate text-sm font-normal text-aether-text">
        {item.title}
      </span>
      {dateLabel && (
        <span
          className={cn(
            "shrink-0 text-xs font-light",
            isOverdue ? "text-aether-overdue" : "text-aether-text-muted",
          )}
        >
          {dateLabel}
        </span>
      )}
    </div>
  );
}

function TaskRow({ task }: { task: Task }) {
  return (
    <div className="flex items-center gap-3 py-4 first:pt-5 last:pb-5">
      <span
        className={cn("shrink-0 rounded-full", PRIORITY_DOT_SIZE[task.priority])}
        title={`${task.priority} priority`}
      />
      <span className="min-w-0 flex-1 truncate text-sm font-normal text-aether-text">
        {task.title}
      </span>
      {task.dueDate && (
        <span className="shrink-0 text-xs font-light text-aether-text-muted">
          {task.dueDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        </span>
      )}
    </div>
  );
}
