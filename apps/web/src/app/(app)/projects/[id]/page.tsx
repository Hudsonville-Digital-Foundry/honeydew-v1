"use client";

import { Button, PageHeader } from "@honeydew/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useProject } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { PhaseTimeline } from "./_components/phase-timeline";
import { ProjectStatusPill } from "./_components/project-status-pill";

export default function ProjectDetailPage() {
  const { homeId } = useDb();
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { data, isLoading } = useProject(homeId, id);

  const phases = data?.phases ?? [];
  const initialPhaseId =
    phases.find((ph) => ph.status === "in_progress")?.id ?? phases[0]?.id ?? null;
  const [selectedPhaseId, setSelectedPhaseId] = useState<string | null>(null);
  const activePhaseId = selectedPhaseId ?? initialPhaseId;

  if (isLoading || !data) {
    return (
      <div>
        <PageHeader
          title="Loading…"
          actions={
            <Button asChild variant="whisper" size="pill-sm">
              <Link href="/projects">← Projects</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const { project } = data;

  return (
    <div>
      <PageHeader
        title={project.name}
        description={project.description ?? undefined}
        meta={<ProjectStatusPill status={project.status} />}
        actions={
          <Button asChild variant="whisper" size="pill-sm">
            <Link href="/projects">← Projects</Link>
          </Button>
        }
      />

      <section className="mb-8 rounded-2xl bg-card p-6 shadow-sm">
        <h2 className="mb-3 text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
          Phases
        </h2>
        <PhaseTimeline
          phases={phases}
          selectedId={activePhaseId}
          onSelect={setSelectedPhaseId}
        />
      </section>

      <section className="mb-8 rounded-2xl bg-card p-6 shadow-sm">
        <p className="text-sm text-muted-foreground">
          {activePhaseId ? `Selected phase: ${activePhaseId}` : "Select a phase above."}
        </p>
      </section>
    </div>
  );
}
