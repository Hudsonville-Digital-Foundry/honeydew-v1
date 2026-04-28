"use client";

import { EmptyState, PageHeader, RowListSkeleton } from "@honeydew/ui";
import { useMemo } from "react";
import { ScopedSearch } from "@/components/search/scoped-search";
import { useProjects } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { AddProjectSheet } from "./_components/add-project-sheet";
import { ProjectRow } from "./_components/project-row";

export default function ProjectsPage() {
  const { homeId } = useDb();
  const { data: allSummaries = [], isLoading } = useProjects(homeId);
  const summaries = useMemo(
    () => allSummaries.filter((s) => s.project.type !== "repair"),
    [allSummaries],
  );

  return (
    <div>
      <PageHeader
        title="Projects"
        description={
          summaries.length === 0
            ? "Plan, track, and look back on the work."
            : `${summaries.length} ${summaries.length === 1 ? "project" : "projects"}`
        }
        actions={
          <>
            <ScopedSearch type="project" placeholder="Search projects…" className="w-64" />
            <AddProjectSheet />
          </>
        }
      />

      {isLoading && <RowListSkeleton rowHeight="h-16" />}

      {!isLoading && summaries.length === 0 && (
        <EmptyState
          title="No projects yet."
          description="Kitchen reno, deck reseal, basement finish — anything multi-step lives here."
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
