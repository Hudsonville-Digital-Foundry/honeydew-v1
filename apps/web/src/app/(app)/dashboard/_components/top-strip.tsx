"use client";

import { getCurrentSeason } from "@honeydew/core";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { DesignTag } from "@/components/tag";
import { useMaintenanceItems, useTasks, useWarranties } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";

const DAY_MS = 24 * 60 * 60 * 1000;

const SEASONAL_TAGLINE: Record<ReturnType<typeof getCurrentSeason>, string> = {
  spring: "Spring is a good window for exterior inspections.",
  summer: "Hot days ahead — check your HVAC and shades.",
  fall: "Cooler days arriving — a good window for exterior prep.",
  winter: "Keep an eye on drafts and furnace filters.",
};

export function TopStrip({ homeId }: { homeId: string }) {
  const { climateZone } = useHomeContext();
  const { data: maintenance = [] } = useMaintenanceItems(homeId);
  const { data: warranties = [] } = useWarranties(homeId);
  const { data: tasks = [] } = useTasks(homeId);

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

  const rows = [
    {
      i: "build_circle",
      t: "Maintenance on track",
      d: `${overdue} overdue · ${upcoming} upcoming`,
    },
    {
      i: "verified",
      t: "Warranties healthy",
      d: expiringSoon > 0 ? `${expiringSoon} expire in 90d` : "All clear",
    },
    { i: "receipt_long", t: "Receipts current", d: "On the roadmap" },
    { i: "sync", t: "All in sync", d: "Just now" },
  ];

  const tagline = climateZone
    ? SEASONAL_TAGLINE[season]
    : SEASONAL_TAGLINE[season];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.4fr]">
      {/* Pulse */}
      <KodamaCard variant="lifted" className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
            <span aria-hidden className="home-pulse" /> Home pulse
          </div>
          <DesignTag>Coming soon</DesignTag>
        </div>
        <div className="mt-4 flex items-center gap-6">
          <div className="flex h-[132px] w-[132px] flex-col items-center justify-center rounded-full border-2 border-dashed border-border/40 text-center">
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Home pulse
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">On the roadmap</div>
          </div>
          <div className="min-w-0 flex-1 space-y-2 text-sm">
            {rows.map((r) => (
              <div key={r.t} className="flex items-center gap-2">
                <MSym name={r.i} size={14} className="text-primary" />
                <span className="flex-1 truncate text-foreground">{r.t}</span>
                <span className="truncate text-[11px] text-muted-foreground">{r.d}</span>
              </div>
            ))}
          </div>
        </div>
      </KodamaCard>

      {/* Today */}
      <KodamaCard className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
              <MSym name="wb_sunny" size={14} /> Today, {weekday} {monthName} {day}
            </div>
            <div className="mt-1 font-serif text-2xl text-foreground">{tagline}</div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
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
