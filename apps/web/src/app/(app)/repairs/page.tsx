"use client";

import { EmptyState, PageHeader, RowListSkeleton } from "@honeydew/ui";
import { ScopedSearch } from "@/components/search/scoped-search";
import { useRepairs } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { ProjectRow } from "../projects/_components/project-row";
import { LogRepairSheet } from "./_components/log-repair-sheet";

export default function RepairsPage() {
  const { homeId } = useDb();
  const { data: summaries = [], isLoading } = useRepairs(homeId);

  return (
    <div>
      <PageHeader
        title="Repairs"
        description={
          summaries.length === 0
            ? "Log incidents and fixes — leaky faucets, broken appliances, anything that needs attention."
            : `${summaries.length} ${summaries.length === 1 ? "repair" : "repairs"}`
        }
        actions={
          <>
            <ScopedSearch type="project" placeholder="Search repairs…" className="w-64" />
            <LogRepairSheet />
          </>
        }
      />

      {isLoading && <RowListSkeleton rowHeight="h-16" />}

      {!isLoading && summaries.length === 0 && (
        <EmptyState
          title="Nothing broken right now."
          description="Log a repair when something needs attention — a leaky faucet, a broken doorknob, an appliance acting up."
        />
      )}

      {summaries.length > 0 && (
        <div className="rounded-2xl bg-card shadow-sm">
          {summaries.map((s) => (
            <ProjectRow key={s.project.id} summary={s} />
          ))}
        </div>
      )}
    </div>
  );
}
