"use client";

import type { ProjectExpense } from "@honeydew/core";
import { Button, PageHeader } from "@honeydew/ui";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useState } from "react";
import { useProject } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { EditPhaseSheet } from "./_components/edit-phase-sheet";
import { ExpenseSheet } from "./_components/expense-sheet";
import { LinksSection } from "./_components/links-section";
import { PhasePanel } from "./_components/phase-panel";
import { PhaseTimeline } from "./_components/phase-timeline";
import { ProjectNotes } from "./_components/project-notes";
import { ProjectStatusMenu } from "./_components/project-status-menu";

export default function ProjectDetailPage() {
  const { homeId } = useDb();
  const params = useParams<{ id: string }>();
  const id = params.id;
  const pathname = usePathname();
  const isRepairRoute = pathname.startsWith("/repairs/");
  const { data, isLoading } = useProject(homeId, id);

  const phases = data?.phases ?? [];
  const initialPhaseId =
    phases.find((ph) => ph.status === "in_progress")?.id ?? phases[0]?.id ?? null;
  const [selectedPhaseId, setSelectedPhaseId] = useState<string | null>(null);
  const activePhaseId = selectedPhaseId ?? initialPhaseId;

  const [expenseSheet, setExpenseSheet] = useState<
    { mode: "create" } | { mode: "edit"; expense: ProjectExpense } | null
  >(null);
  const [editPhaseId, setEditPhaseId] = useState<string | null>(null);

  const backHref = isRepairRoute ? "/repairs" : "/projects";
  const backLabel = isRepairRoute ? "← Repairs" : "← Projects";

  if (isLoading || !data) {
    return (
      <div>
        <PageHeader
          title="Loading…"
          actions={
            <Button asChild variant="whisper" size="pill-sm">
              <Link href={backHref}>{backLabel}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const { project } = data;
  const activePhase = activePhaseId ? phases.find((p) => p.id === activePhaseId) : null;

  return (
    <div>
      <PageHeader
        title={project.name}
        description={project.description ?? undefined}
        meta={<ProjectStatusMenu projectId={project.id} status={project.status} />}
        actions={
          <>
            <Button variant="whisper" size="pill-sm" onClick={() => setEditPhaseId("__new__")}>
              + Add phase
            </Button>
            <Button asChild variant="whisper" size="pill-sm">
              <Link href={backHref}>{backLabel}</Link>
            </Button>
          </>
        }
      />

      {phases.length > 0 && (
        <section className="mb-8 rounded-2xl bg-card p-6 shadow-sm">
          <h2 className="mb-3 text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
            Phases
          </h2>
          <PhaseTimeline phases={phases} selectedId={activePhaseId} onSelect={setSelectedPhaseId} />
        </section>
      )}

      {activePhase && (
        <section className="mb-8 rounded-2xl bg-card p-6 shadow-sm">
          <PhasePanel
            projectId={id}
            phase={activePhase}
            expenses={data.expenses}
            links={data.links}
            onAddExpense={() => setExpenseSheet({ mode: "create" })}
            onEditExpense={(e) => setExpenseSheet({ mode: "edit", expense: e })}
            onEditPhase={() => setEditPhaseId(activePhase.id)}
          />
        </section>
      )}

      <section className="mb-8 rounded-2xl bg-card p-6 shadow-sm">
        <LinksSection
          projectId={id}
          phaseId={null}
          links={data.links}
          tabs={["contractor", "document"]}
        />
      </section>

      <section className="mb-8">
        <ProjectNotes projectId={project.id} initialNotes={project.notes} />
      </section>

      <ExpenseSheet
        projectId={id}
        phaseId={activePhaseId}
        expense={expenseSheet?.mode === "edit" ? expenseSheet.expense : null}
        open={expenseSheet !== null}
        onOpenChange={(o) => !o && setExpenseSheet(null)}
      />
      <EditPhaseSheet
        projectId={id}
        phase={
          editPhaseId && editPhaseId !== "__new__"
            ? (phases.find((p) => p.id === editPhaseId) ?? null)
            : null
        }
        open={editPhaseId !== null}
        onOpenChange={(o) => !o && setEditPhaseId(null)}
      />
    </div>
  );
}
