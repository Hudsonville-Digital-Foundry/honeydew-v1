"use client";

import { getCurrentSeason } from "@honeydew/core";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import {
  useAllMaintenanceCompletions,
  useMaintenanceItems,
  useTasks,
  useWarranties,
} from "@/lib/hooks";

const DAY_MS = 24 * 60 * 60 * 1000;

const SEASONAL_TAGLINE: Record<ReturnType<typeof getCurrentSeason>, string> = {
  spring: "Spring is a good window for exterior inspections.",
  summer: "Hot days ahead — check your HVAC and shades.",
  fall: "Cooler days arriving — a good window for exterior prep.",
  winter: "Keep an eye on drafts and furnace filters.",
};

function relTime(d: Date, now: Date): string {
  const diff = now.getTime() - d.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function TopStrip({ homeId }: { homeId: string }) {
  const { data: maintenance = [] } = useMaintenanceItems(homeId);
  const { data: warranties = [] } = useWarranties(homeId);
  const { data: tasks = [] } = useTasks(homeId);
  const { data: completions = [] } = useAllMaintenanceCompletions(homeId);

  const now = new Date();
  const in30d = new Date(now.getTime() + 30 * DAY_MS);
  const in90d = new Date(now.getTime() + 90 * DAY_MS);

  const overdue = maintenance.filter(
    (m) => m.nextDueAt !== null && new Date(m.nextDueAt) < now,
  ).length;
  const upcoming = maintenance.filter((m) => {
    if (!m.nextDueAt) return false;
    const d = new Date(m.nextDueAt);
    return d >= now && d < in30d;
  }).length;

  const expiringSoon = warranties.filter((w) => {
    const d = new Date(w.expiresAt);
    return d >= now && d < in90d;
  }).length;

  const openTasksCount = tasks.filter(
    (t) => t.status !== "done" && t.status !== "cancelled",
  ).length;

  const season = getCurrentSeason();
  const seasonLabel = season.charAt(0).toUpperCase() + season.slice(1);

  const today = new Date();
  const weekday = today.toLocaleDateString("en-US", { weekday: "long" });
  const monthName = today.toLocaleDateString("en-US", { month: "short" });
  const day = today.getDate();

  const lastActivityAt = (() => {
    const stamps: number[] = [];
    for (const t of tasks) {
      if (t.completedAt) stamps.push(new Date(t.completedAt).getTime());
    }
    for (const c of completions) {
      stamps.push(new Date(c.completedAt).getTime());
    }
    return stamps.length ? new Date(Math.max(...stamps)) : null;
  })();

  const maintenanceRow =
    overdue > 0
      ? {
          i: "build_circle",
          t: `${overdue} maintenance ${overdue === 1 ? "item is" : "items are"} overdue`,
          d: upcoming > 0 ? `+${upcoming} upcoming` : "",
        }
      : {
          i: "build_circle",
          t: "Maintenance on track",
          d: upcoming > 0 ? `${upcoming} upcoming` : "All clear",
        };

  const warrantyRow =
    expiringSoon > 0
      ? {
          i: "verified",
          t: `${expiringSoon} ${expiringSoon === 1 ? "warranty expires" : "warranties expire"} in 90d`,
          d: "",
        }
      : { i: "verified", t: "Warranties healthy", d: "All clear" };

  const activityRow = lastActivityAt
    ? { i: "sync", t: "Last activity", d: relTime(lastActivityAt, now) }
    : { i: "sync", t: "No activity yet", d: "Log a task to get started" };

  const rows = [maintenanceRow, warrantyRow, activityRow];

  const tagline = SEASONAL_TAGLINE[season];

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.4fr]">
      {/* Pulse */}
      <KodamaCard variant="lifted" className="p-4 sm:p-5">
        <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
          <span aria-hidden className="home-pulse" /> Home pulse
        </div>
        <div className="mt-4 min-w-0 space-y-2 text-sm">
          {rows.map((r) => (
            <div key={r.t} className="flex items-center gap-2">
              <MSym name={r.i} size={14} className="text-primary" />
              <span className="flex-1 truncate text-foreground">{r.t}</span>
              {r.d && <span className="truncate text-[11px] text-muted-foreground">{r.d}</span>}
            </div>
          ))}
        </div>
      </KodamaCard>

      {/* Today */}
      <KodamaCard className="p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
              <MSym name="wb_sunny" size={14} /> Today, {weekday} {monthName} {day}
            </div>
            <div className="mt-1 font-serif text-xl leading-tight text-foreground sm:text-2xl">
              {tagline}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-border/30 bg-background/60 p-3">
            <MSym name="event_available" size={16} className="text-muted-foreground" />
            <div className="mt-1 font-serif text-xl text-foreground">{openTasksCount}</div>
            <div className="text-[11px] text-muted-foreground">chores queued</div>
          </div>
          <div className="rounded-md border border-border/30 bg-background/60 p-3">
            <MSym name="build_circle" size={16} className="text-muted-foreground" />
            <div className="mt-1 font-serif text-xl text-foreground">{overdue + upcoming}</div>
            <div className="text-[11px] text-muted-foreground">open maintenance</div>
          </div>
          <div className="rounded-md border border-border/30 bg-background/60 p-3">
            <MSym name="eco" size={16} className="text-muted-foreground" />
            <div className="mt-1 font-serif text-xl text-primary">{seasonLabel}</div>
            <div className="text-[11px] text-muted-foreground">seasonal prompts active</div>
          </div>
        </div>
      </KodamaCard>
    </div>
  );
}
