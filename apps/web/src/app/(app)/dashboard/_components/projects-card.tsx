"use client";

import type { ProjectSummary } from "@honeydew/core";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@honeydew/ui";
import Link from "next/link";
import { useMemo } from "react";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { useProjects, useRepairs } from "@/lib/hooks";
import { projectHref } from "@/lib/project-href";
import { useDb } from "@/lib/providers/home-provider";

function fmtMoney(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export function ProjectsCard() {
  const { homeId } = useDb();
  const { data: allSummaries = [] } = useProjects(homeId);
  const { data: repairs = [] } = useRepairs(homeId);

  const projects = useMemo(
    () => allSummaries.filter((s) => s.project.type !== "repair"),
    [allSummaries],
  );

  const activeProjects = projects.filter((s) => s.project.status === "in_progress").slice(0, 2);
  const activeRepairs = repairs
    .filter((s) => s.project.status === "reported" || s.project.status === "in_progress")
    .slice(0, 2);

  return (
    <KodamaCard className="p-0">
      <Tabs defaultValue="projects">
        <div className="flex flex-col gap-3 px-4 pt-4 pb-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:pt-5">
          <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
            <MSym name="architecture" size={16} className="text-muted-foreground" />
            <TabsList>
              <TabsTrigger value="projects">
                Projects
                <span className="ml-1 text-xs text-muted-foreground">· {projects.length}</span>
              </TabsTrigger>
              <TabsTrigger value="repairs">
                Repairs
                <span className="ml-1 text-xs text-muted-foreground">· {repairs.length}</span>
              </TabsTrigger>
            </TabsList>
          </div>
          <TabActionLink />
        </div>
        <TabsContent value="projects">
          <List
            active={activeProjects}
            empty={
              projects.length > 0 ? "No active projects. View all →" : "No projects yet. Start one."
            }
          />
        </TabsContent>
        <TabsContent value="repairs">
          <List
            active={activeRepairs}
            empty={
              repairs.length > 0
                ? "Nothing in progress. View all →"
                : "Nothing broken right now. Log one."
            }
          />
        </TabsContent>
      </Tabs>
    </KodamaCard>
  );
}

function TabActionLink() {
  return (
    <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
      <Link href="/projects" className="whitespace-nowrap hover:text-foreground">
        New project →
      </Link>
      <Link href="/repairs" className="whitespace-nowrap hover:text-foreground">
        Log a repair →
      </Link>
    </div>
  );
}

function List({ active, empty }: { active: ProjectSummary[]; empty: string }) {
  return (
    <div className="space-y-4 px-4 pb-4 sm:px-5 sm:pb-5">
      {active.length === 0 ? (
        <p className="text-xs font-light text-muted-foreground">{empty}</p>
      ) : (
        active.map((summary) => <ActiveRow key={summary.project.id} summary={summary} />)
      )}
    </div>
  );
}

function ActiveRow({ summary }: { summary: ProjectSummary }) {
  const { project, currentPhase, budgetCents, spentCents, linkCounts } = summary;
  const pct = budgetCents > 0 ? Math.min(100, Math.round((spentCents / budgetCents) * 100)) : 0;

  return (
    <Link
      href={projectHref(project)}
      className="block rounded-lg border border-border/60 bg-background/70 p-4 transition-colors hover:bg-secondary/60"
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
