"use client";

import type { ProjectLink, ProjectLinkEntityType } from "@honeydew/core";
import { Button } from "@honeydew/ui";
import { useState } from "react";
import { MSym } from "@/components/msym";
import { useContractors, useDeleteLink, useDocuments, useTasks } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { LinkEntitySheet } from "./link-entity-sheet";

export function LinksSection({
  projectId,
  phaseId,
  links,
  tabs,
}: {
  projectId: string;
  phaseId: string | null;
  links: ProjectLink[];
  tabs?: ProjectLinkEntityType[];
}) {
  const { homeId } = useDb();
  const { data: tasks = [] } = useTasks(homeId);
  const { data: contractors = [] } = useContractors(homeId);
  const { data: documents = [] } = useDocuments(homeId);
  const deleteMut = useDeleteLink(homeId, projectId);

  const [open, setOpen] = useState(false);

  const phaseLinks = links.filter((l) => {
    const matchesPhase = phaseId ? l.phaseId === phaseId : l.phaseId === null;
    if (!matchesPhase) return false;
    return tabs ? tabs.includes(l.entityType) : true;
  });

  function labelFor(l: ProjectLink): string {
    if (l.entityType === "task") return tasks.find((t) => t.id === l.entityId)?.title ?? "(task)";
    if (l.entityType === "contractor")
      return contractors.find((c) => c.id === l.entityId)?.name ?? "(contractor)";
    return documents.find((d) => d.id === l.entityId)?.name ?? "(document)";
  }

  function iconFor(l: ProjectLink): string {
    return l.entityType === "task"
      ? "checklist"
      : l.entityType === "contractor"
        ? "handyman"
        : "description";
  }

  const excludeIds = {
    task: new Set(phaseLinks.filter((l) => l.entityType === "task").map((l) => l.entityId)),
    contractor: new Set(
      phaseLinks.filter((l) => l.entityType === "contractor").map((l) => l.entityId),
    ),
    document: new Set(phaseLinks.filter((l) => l.entityType === "document").map((l) => l.entityId)),
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
          Linked
        </h3>
        <Button variant="whisper" size="pill-sm" onClick={() => setOpen(true)}>
          <MSym name="add_link" size={14} />
          Link
        </Button>
      </div>
      {phaseLinks.length === 0 ? (
        <p className="text-xs font-light text-muted-foreground">Nothing linked yet.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {phaseLinks.map((l) => (
            <span
              key={l.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-border/40 bg-card px-3 py-1 text-xs text-foreground"
            >
              <MSym name={iconFor(l)} size={12} className="text-muted-foreground" />
              {labelFor(l)}
              <button
                type="button"
                onClick={() => deleteMut.mutate(l.id)}
                className="ml-1 text-muted-foreground hover:text-destructive"
                aria-label="Unlink"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <LinkEntitySheet
        projectId={projectId}
        phaseId={phaseId}
        open={open}
        onOpenChange={setOpen}
        excludeIds={excludeIds}
        tabs={tabs}
      />
    </div>
  );
}
