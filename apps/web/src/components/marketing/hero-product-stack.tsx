"use client";

import { useState } from "react";
import { HollowCheck } from "@/components/hollow-check";
import { ItemRow } from "@/components/item-row";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { DesignTag } from "@/components/tag";

type Priority = "low" | "medium" | "high" | "urgent";
type Task = { id: number; title: string; due: string; priority: Priority; done: boolean };

export function HeroProductStack() {
  const [tasks, setTasks] = useState<Task[]>([
    {
      id: 1,
      title: "Replace HVAC filter — main floor",
      due: "Tomorrow",
      priority: "high",
      done: false,
    },
    {
      id: 2,
      title: "Caulk north-facing bathroom window",
      due: "In 4d",
      priority: "medium",
      done: false,
    },
    { id: 3, title: "Pick up driveway salt", due: "In 9d", priority: "low", done: false },
  ]);
  const toggle = (id: number) =>
    setTasks((xs) => xs.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));

  return (
    <div className="relative">
      {/* Window chrome — primary card */}
      <KodamaCard variant="lifted" className="relative z-10 overflow-hidden">
        <div className="flex items-center justify-between border-b border-border/25 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-destructive/50" />
            <span className="h-2.5 w-2.5 rounded-full bg-warning/50" />
            <span className="h-2.5 w-2.5 rounded-full bg-primary/40" />
          </div>
          <div className="font-mono text-[10px] tracking-tight text-muted-foreground">
            honeydew · the willow house
          </div>
          <MSym name="more_horiz" size={16} className="text-muted-foreground" />
        </div>

        <div className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="font-serif text-xl text-foreground">Dashboard</div>
              <div className="text-xs text-muted-foreground">Thursday · a quiet week ahead</div>
            </div>
            <span className="inline-flex items-center gap-2 rounded-md border border-border/30 bg-card/60 px-2 py-1 text-[11px] font-mono text-muted-foreground">
              <span aria-hidden className="home-pulse" />
              All in sync
            </span>
          </div>

          {/* Overdue */}
          <div className="mb-4 rounded-md border border-destructive/20 bg-destructive/5 p-3">
            <div className="mb-2 flex items-center gap-2 text-xs text-destructive">
              <MSym name="error" size={14} fill={1} />
              <span className="font-normal">Overdue · 1</span>
            </div>
            <div className="flex items-center gap-3">
              <HollowCheck checked={false} onClick={() => {}} tone="overdue" />
              <span className="flex-1 truncate text-sm text-foreground">
                Flush water heater (annual)
              </span>
              <span className="text-[11px] font-light text-destructive">12d ago</span>
            </div>
          </div>

          {/* Upcoming tasks */}
          <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
            <MSym name="checklist" size={14} />
            <span>Open tasks</span>
            <span className="font-light">· {tasks.filter((t) => !t.done).length}</span>
          </div>
          <div className="divide-y divide-border/15">
            {tasks.map((t) => (
              <ItemRow
                key={t.id}
                checked={t.done}
                onToggle={() => toggle(t.id)}
                priority={t.priority}
                title={t.title}
                right={t.due}
              />
            ))}
          </div>

          {/* Mini activity */}
          <div className="mt-4 border-t border-border/20 pt-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <MSym name="history" size={14} />
              <span>Recent</span>
            </div>
            <div className="mt-2 space-y-1 text-[12px]">
              <div className="flex items-center gap-2">
                <MSym name="task_alt" size={14} className="text-primary" fill={1} />
                <span className="flex-1 truncate text-muted-foreground">
                  Gutter cleaning — NE corner
                </span>
                <span className="text-muted-foreground/70">Sun</span>
              </div>
              <div className="flex items-center gap-2">
                <MSym name="receipt_long" size={14} className="text-muted-foreground" />
                <span className="flex-1 truncate text-muted-foreground">
                  Receipt · Lowe&apos;s #2281 · caulk + gloves
                </span>
                <span className="text-muted-foreground/70">Sat</span>
              </div>
              <div className="flex items-center gap-2">
                <MSym name="handyman" size={14} className="text-muted-foreground" />
                <span className="flex-1 truncate text-muted-foreground">
                  Marshall&apos;s Plumbing — visit logged
                </span>
                <span className="text-muted-foreground/70">Fri</span>
              </div>
            </div>
          </div>
        </div>
      </KodamaCard>

      {/* Floating stat card */}
      <div className="absolute -left-8 top-32 hidden rounded-md border border-border/40 bg-card px-4 py-3 shadow-lg md:block">
        <div className="text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground">
          Home pulse
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-serif text-2xl text-foreground">94</span>
          <span className="text-xs text-muted-foreground">/ 100</span>
        </div>
        <svg
          viewBox="0 0 100 26"
          className="mt-1 h-6 w-[140px]"
          role="img"
          aria-label="Home pulse sparkline"
        >
          <polyline className="spark" points="0,20 12,18 22,19 34,14 46,16 58,10 70,12 82,7 95,9" />
        </svg>
      </div>

      {/* Floating inventory card */}
      <div className="absolute -right-4 -bottom-4 hidden w-[260px] rounded-md border border-border/40 bg-card p-4 shadow-xl md:block">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <MSym name="inventory_2" size={14} />
            <span>Appliance</span>
          </div>
          <DesignTag tone="primary">Good</DesignTag>
        </div>
        <div className="font-serif text-base text-foreground">Rheem Performance Plus</div>
        <div className="text-xs text-muted-foreground">50 gal · installed May 2022</div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
          <div>
            <div className="text-muted-foreground">Warranty</div>
            <div className="text-foreground">4y left</div>
          </div>
          <div>
            <div className="text-muted-foreground">Last svc</div>
            <div className="text-foreground">12d ago</div>
          </div>
          <div>
            <div className="text-muted-foreground">Manual</div>
            <div className="text-primary underline underline-offset-2">PDF</div>
          </div>
        </div>
      </div>
    </div>
  );
}
