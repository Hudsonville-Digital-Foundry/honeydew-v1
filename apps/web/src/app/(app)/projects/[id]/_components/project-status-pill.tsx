import type { ProjectStatus } from "@honeydew/core";

const TONE: Record<ProjectStatus, string> = {
  reported: "text-muted-foreground border-border/40 bg-card",
  planning: "text-muted-foreground border-border/40 bg-card",
  in_progress: "text-primary border-primary/40 bg-primary/10",
  on_hold: "text-muted-foreground border-border/40 bg-muted/30",
  done: "text-primary border-primary/40 bg-primary/10",
  cancelled: "text-muted-foreground border-border/40 bg-muted/20 line-through",
};

const LABEL: Record<ProjectStatus, string> = {
  reported: "Reported",
  planning: "Planning",
  in_progress: "In progress",
  on_hold: "On hold",
  done: "Done",
  cancelled: "Cancelled",
};

export function ProjectStatusPill({ status }: { status: ProjectStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-mono uppercase tracking-wide ${TONE[status]}`}
    >
      {LABEL[status]}
    </span>
  );
}
