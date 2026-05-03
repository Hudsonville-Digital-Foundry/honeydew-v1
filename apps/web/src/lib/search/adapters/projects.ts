import type { ProjectSummary } from "@honeydew/core";
import type { IndexDoc } from "../types";

const STATUS_LABEL: Record<ProjectSummary["project"]["status"], string> = {
  reported: "Reported",
  planning: "Planning",
  in_progress: "In progress",
  on_hold: "On hold",
  done: "Done",
  cancelled: "Cancelled",
};

export function projectsToDocs(summaries: ProjectSummary[]): IndexDoc[] {
  return summaries.map((s) => {
    const target = s.project.targetDate
      ? new Date(s.project.targetDate).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
        })
      : null;
    return {
      id: `project:${s.project.id}`,
      type: "project" as const,
      entityId: s.project.id,
      title: s.project.name,
      subtitle: target
        ? `${STATUS_LABEL[s.project.status]} · target ${target}`
        : STATUS_LABEL[s.project.status],
      body: s.project.description ?? undefined,
      href: s.project.type === "repair" ? `/repairs/${s.project.id}` : `/projects/${s.project.id}`,
      icon: "architecture",
    };
  });
}
