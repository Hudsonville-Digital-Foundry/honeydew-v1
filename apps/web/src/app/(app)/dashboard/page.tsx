"use client";

import type { MaintenanceCompletion, MaintenanceItem, Task } from "@honeydew/core";
import { calculateNextDueAt, getCurrentSeason, getSeasonalTasks } from "@honeydew/core";
import { Badge, Card, CardContent, CardHeader, CardTitle, cn, HomePulse } from "@honeydew/ui";
import { CalendarClock, CheckCircle2, Circle, ClipboardList, History, Home, Leaf, ShieldCheck, Wrench } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  useDb,
  useInventoryItems,
  useMaintenanceCompletions,
  useMaintenanceItems,
  useTasks,
  useWarranties,
} from "@/lib/db";
import { useSyncStatus } from "@/lib/use-sync-status";

const PRIORITY_DOT_SIZE: Record<Task["priority"], string> = {
  low: "h-1.5 w-1.5 bg-muted-foreground",
  medium: "h-2 w-2 bg-warning",
  high: "h-2 w-2 bg-destructive",
  urgent: "h-2.5 w-2.5 bg-destructive",
};

export default function DashboardPage() {
  const syncStatus = useSyncStatus();
  const { homeId, userId, climateZone } = useDb();
  const currentSeason = getCurrentSeason();
  const seasonalTasks = getSeasonalTasks(currentSeason, climateZone);
  const { data: tasks, collection: tasksCollection } = useTasks();
  const { data: maintenance, collection: maintenanceCollection } = useMaintenanceItems();
  const { data: completions, collection: completionsCollection } = useMaintenanceCompletions();
  const { data: warranties } = useWarranties();
  const { data: inventoryItems } = useInventoryItems();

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

  // Activity feed — recent completions + recently done tasks, merged by date
  const recentCompletions: ActivityItem[] = completions
    .sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime())
    .slice(0, 10)
    .map((c) => {
      const item = maintenance.find((m) => m.id === c.itemId);
      return {
        id: c.id,
        label: item?.title ?? "Maintenance completed",
        timestamp: c.completedAt,
        type: "maintenance" as const,
      };
    });

  const recentlyDoneTasks: ActivityItem[] = tasks
    .filter((t) => t.completedAt != null)
    .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0))
    .slice(0, 10)
    .map((t) => ({
      id: t.id,
      label: t.title,
      timestamp: t.completedAt!,
      type: "task" as const,
    }));

  const activityFeed = [...recentCompletions, ...recentlyDoneTasks]
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, 8);

  const ninetyDaysFromNow = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const inventoryNameMap = new Map(inventoryItems.map((i) => [i.id, i.name]));

  const warrantyWatch = warranties
    .filter((w) => w.expiresAt <= ninetyDaysFromNow && w.expiresAt >= thirtyDaysAgo)
    .sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime())
    .slice(0, 5);

  const hasAnything =
    overdueItems.length > 0 || upcomingItems.length > 0 || openTasks.length > 0 || warrantyWatch.length > 0;
  const nextUp = upcomingItems[0] ?? overdueItems[0];

  function handleCompleteMaintenance(item: MaintenanceItem) {
    const now = new Date();
    maintenanceCollection.update(item.id, (draft) => {
      draft.lastCompletedAt = now;
      draft.updatedAt = now;
      draft.nextDueAt = calculateNextDueAt(
        draft.intervalType,
        draft.intervalValue,
        now,
        draft.season,
      );
    });
    completionsCollection.insert({
      id: crypto.randomUUID(),
      itemId: item.id,
      homeId,
      completedById: userId,
      completedAt: now,
      cost: null,
      contractorId: null,
      notes: null,
    });
  }

  function handleCompleteTask(task: Task) {
    const now = new Date();
    tasksCollection.update(task.id, (draft) => {
      draft.status = "done";
      draft.completedAt = now;
      draft.updatedAt = now;
    });
  }

  return (
    <main className="relative mx-auto max-w-2xl p-6 md:p-8">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-64 mesh-wash" />

      {/* Header */}
      <div className="mb-8 flex items-end justify-between">
        <h1 className="text-3xl font-light text-foreground tracking-[-0.02em]">Dashboard</h1>
        <SyncIndicator status={syncStatus} />
      </div>

      {!hasAnything && activityFeed.length === 0 && <EmptyState nextItem={nextUp} />}

      {/* Overdue maintenance */}
      {overdueItems.length > 0 && (
        <Section
          icon={<Circle className="h-3 w-3 fill-destructive text-destructive" />}
          title="Overdue maintenance"
          count={overdueItems.length}
          href="/maintenance"
        >
          {overdueItems.slice(0, 5).map((item) => (
            <MaintenanceRow
              key={item.id}
              item={item}
              now={now}
              onComplete={() => handleCompleteMaintenance(item)}
            />
          ))}
          {overdueItems.length > 5 && (
            <div className="py-3 text-center">
              <Link
                href="/maintenance"
                className="text-xs font-light text-muted-foreground hover:text-primary"
              >
                See the rest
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
          {upcomingItems.map((item) => (
            <MaintenanceRow
              key={item.id}
              item={item}
              now={now}
              onComplete={() => handleCompleteMaintenance(item)}
            />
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
          {openTasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              onComplete={() => handleCompleteTask(task)}
            />
          ))}
        </Section>
      )}

      {/* Warranty watch */}
      {warrantyWatch.length > 0 && (
        <Section
          icon={<ShieldCheck className="h-4 w-4 text-muted-foreground" />}
          title="Warranty watch"
          href="/inventory"
        >
          {warrantyWatch.map((w) => {
            const daysUntil = Math.round((w.expiresAt.getTime() - now.getTime()) / 86400000);
            const isExpired = daysUntil < 0;
            const isUrgent = daysUntil >= 0 && daysUntil <= 30;
            const itemName = inventoryNameMap.get(w.inventoryItemId) ?? "Unknown item";
            const label = isExpired
              ? `Expired ${Math.abs(daysUntil)}d ago`
              : `Expires in ${daysUntil}d`;

            return (
              <div key={w.id} className="flex items-center gap-3 py-3 first:pt-4 last:pb-4">
                <ShieldCheck
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    isExpired || isUrgent ? "text-destructive" : "text-muted-foreground",
                  )}
                />
                <span className="min-w-0 flex-1 truncate text-sm font-light text-muted-foreground">
                  {itemName} — {w.name}
                </span>
                <span
                  className={cn(
                    "shrink-0 text-xs font-light",
                    isExpired || isUrgent ? "text-destructive" : "text-muted-foreground",
                  )}
                >
                  {label}
                </span>
              </div>
            );
          })}
        </Section>
      )}

      {/* This season */}
      {climateZone ? (
        seasonalTasks.length > 0 && (
          <Section
            icon={<Leaf className="h-4 w-4 text-muted-foreground" />}
            title="This season"
            href="/settings"
          >
            {seasonalTasks.slice(0, 5).map((task) => (
              <div key={task.title} className="py-3 first:pt-4 last:pb-4">
                <p className="text-sm font-normal text-foreground">{task.title}</p>
                <p className="mt-0.5 text-xs font-light text-muted-foreground line-clamp-2">
                  {task.description}
                </p>
              </div>
            ))}
          </Section>
        )
      ) : (
        <section className="mb-8">
          <p className="text-sm font-light text-muted-foreground">
            <a href="/settings" className="text-primary underline underline-offset-4 hover:text-primary/80">
              Set your climate zone
            </a>{" "}
            in settings to get seasonal maintenance tips.
          </p>
        </section>
      )}

      {/* Activity feed */}
      {activityFeed.length > 0 && (
        <Section
          icon={<History className="h-4 w-4 text-muted-foreground" />}
          title="Recent activity"
          href="/maintenance/history"
        >
          {activityFeed.map((activity) => (
            <ActivityRow key={activity.id} activity={activity} now={now} />
          ))}
        </Section>
      )}
    </main>
  );
}

// ─── Types ────────────────────────────────────────────────────────────────────

type ActivityItem = {
  id: string;
  label: string;
  timestamp: Date;
  type: "maintenance" | "task";
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function SyncIndicator({
  status,
}: {
  status: "idle" | "syncing" | "offline" | "error";
}) {
  if (status === "idle") {
    return (
      <Badge variant="secondary" className="flex items-center gap-2 font-light">
        <HomePulse />
        All in sync
      </Badge>
    );
  }
  if (status === "syncing") {
    return (
      <Badge variant="secondary" className="flex items-center gap-2 font-light">
        <HomePulse />
        Catching up
      </Badge>
    );
  }
  if (status === "offline") {
    return (
      <Badge variant="outline" className="flex items-center gap-2 font-light text-muted-foreground">
        <span className="h-2 w-2 rounded-full bg-muted-foreground" />
        Saved locally
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="flex items-center gap-2 font-light text-destructive">
      <span className="h-2 w-2 rounded-full bg-destructive" />
      Sync error
    </Badge>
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
    <Card className="mb-8">
      <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
        <Home className="h-8 w-8 text-muted-foreground/50" />
        <p className="text-2xl font-light text-foreground tracking-[-0.02em]">All caught up.</p>
        <p className="max-w-xs text-sm font-light text-muted-foreground">{tagline}</p>
      </CardContent>
    </Card>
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
    <Card className="mb-8">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-normal text-foreground">
          {icon}
          {title}
          {count !== undefined && (
            <span className="text-xs font-light text-muted-foreground">· {count}</span>
          )}
        </CardTitle>
        <Link
          href={href}
          className="text-xs font-light text-muted-foreground transition-colors hover:text-primary"
        >
          See all →
        </Link>
      </CardHeader>
      <CardContent className="px-5 pt-0">{children}</CardContent>
    </Card>
  );
}

function MaintenanceRow({
  item,
  now,
  onComplete,
}: {
  item: MaintenanceItem;
  now: Date;
  onComplete: () => void;
}) {
  const isOverdue = item.nextDueAt !== null && item.nextDueAt < now;
  const [completing, setCompleting] = useState(false);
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

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    if (completing) return;
    setCompleting(true);
    onComplete();
    // Brief visual feedback before the item moves
    setTimeout(() => setCompleting(false), 500);
  }

  return (
    <div className="flex items-center gap-3 py-4 first:pt-5 last:pb-5">
      <button
        type="button"
        onClick={handleClick}
        disabled={completing}
        className={cn(
          "shrink-0 transition-colors",
          isOverdue
            ? "text-destructive hover:text-primary"
            : "text-muted-foreground hover:text-primary",
          completing && "text-primary",
        )}
        aria-label={`Complete "${item.title}"`}
      >
        {completing ? (
          <CheckCircle2 className="h-4 w-4" />
        ) : (
          <Circle className="h-4 w-4" />
        )}
      </button>
      <span className="min-w-0 flex-1 truncate text-sm font-normal text-foreground">
        {item.title}
      </span>
      {dateLabel && (
        <span
          className={cn(
            "shrink-0 text-xs font-light",
            isOverdue ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {dateLabel}
        </span>
      )}
    </div>
  );
}

function TaskRow({
  task,
  onComplete,
}: {
  task: Task;
  onComplete: () => void;
}) {
  const [completing, setCompleting] = useState(false);

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation();
    if (completing) return;
    setCompleting(true);
    onComplete();
    setTimeout(() => setCompleting(false), 500);
  }

  return (
    <div className="flex items-center gap-3 py-4 first:pt-5 last:pb-5">
      <button
        type="button"
        onClick={handleClick}
        disabled={completing}
        className={cn(
          "shrink-0 transition-colors text-muted-foreground hover:text-primary",
          completing && "text-primary",
        )}
        aria-label={`Complete "${task.title}"`}
      >
        {completing ? (
          <CheckCircle2 className="h-4 w-4" />
        ) : (
          <Circle className="h-4 w-4" />
        )}
      </button>
      <span
        className={cn("shrink-0 rounded-full", PRIORITY_DOT_SIZE[task.priority])}
        title={`${task.priority} priority`}
      />
      <span className="min-w-0 flex-1 truncate text-sm font-normal text-foreground">
        {task.title}
      </span>
      {task.dueDate && (
        <span className="shrink-0 text-xs font-light text-muted-foreground">
          {task.dueDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        </span>
      )}
    </div>
  );
}

function ActivityRow({ activity, now }: { activity: ActivityItem; now: Date }) {
  const diff = now.getTime() - activity.timestamp.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  let timeLabel: string;
  if (minutes < 1) timeLabel = "Just now";
  else if (minutes < 60) timeLabel = `${minutes}m ago`;
  else if (hours < 24) timeLabel = `${hours}h ago`;
  else if (days === 1) timeLabel = "Yesterday";
  else if (days < 7) timeLabel = `${days}d ago`;
  else
    timeLabel = activity.timestamp.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

  return (
    <div className="flex items-center gap-3 py-3 first:pt-4 last:pb-4">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
      <span className="min-w-0 flex-1 truncate text-sm font-light text-muted-foreground">
        {activity.label}
      </span>
      <span className="shrink-0 text-xs font-light text-muted-foreground">{timeLabel}</span>
    </div>
  );
}
