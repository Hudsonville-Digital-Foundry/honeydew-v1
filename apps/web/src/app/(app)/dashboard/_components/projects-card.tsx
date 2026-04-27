"use client";

import type { ProjectSummary } from "@honeydew/core";
import Link from "next/link";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { useProjects } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

function fmtMoney(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export function ProjectsCard() {
  const { homeId } = useDb();
  const { data: summaries = [] } = useProjects(homeId);

  const active = summaries.filter((s) => s.project.status === "in_progress").slice(0, 2);

  return (
    <KodamaCard className="p-0">
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <div className="flex items-center gap-2">
          <MSym name="architecture" size={16} className="text-muted-foreground" />
          <Link href="/projects" className="text-sm text-foreground hover:text-primary">
            Projects
          </Link>
          <span className="text-xs text-muted-foreground">· {summaries.length}</span>
        </div>
        <Link href="/projects" className="text-[11px] text-muted-foreground hover:text-foreground">
          New project →
        </Link>
      </div>
      <div className="space-y-4 px-5 pb-5">
        {active.length === 0 ? (
          <p className="text-xs font-light text-muted-foreground">
            No active projects. {summaries.length > 0 ? "View all →" : "Start one."}
          </p>
        ) : (
          active.map((summary) => <ActiveProjectRow key={summary.project.id} summary={summary} />)
        )}
      </div>
    </KodamaCard>
  );
}

function ActiveProjectRow({ summary }: { summary: ProjectSummary }) {
  const { project, currentPhase, budgetCents, spentCents, linkCounts } = summary;
  const pct = budgetCents > 0 ? Math.min(100, Math.round((spentCents / budgetCents) * 100)) : 0;

  return (
    <Link
      href={`/projects/${project.id}`}
      className="block rounded-md border border-border/30 bg-background/60 p-4 transition-colors hover:bg-background"
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="font-serif text-base text-foreground">{project.name}</div>
          <div className="text-[11px] text-muted-foreground">
            {currentPhase ? `Phase ${currentPhase.name}` : "No active phase"}
            {linkCounts.contractor > 0 && ` · ${linkCounts.contractor} contractors`}
          </div>
        </div>
      </div>
      {budgetCents > 0 && (
        <div className="mt-3 flex items-baseline gap-2 text-[11px]">
          <div className="text-foreground">
            {fmtMoney(spentCents)} / {fmtMoney(budgetCents)}
          </div>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border/30">
            <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}
    </Link>
  );
}
