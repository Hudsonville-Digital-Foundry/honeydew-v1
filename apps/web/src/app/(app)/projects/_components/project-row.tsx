import type { ProjectSummary } from "@honeydew/core";
import Link from "next/link";
import { projectHref } from "@/lib/project-href";

const STATUS_LABELS: Record<ProjectSummary["project"]["status"], string> = {
  reported: "Reported",
  planning: "Planning",
  in_progress: "In progress",
  on_hold: "On hold",
  done: "Done",
  cancelled: "Cancelled",
};

function fmtMoney(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function fmtDate(d: Date | string | null): string | null {
  if (!d) return null;
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function ProjectRow({ summary }: { summary: ProjectSummary }) {
  const { project, phaseCount, currentPhase, budgetCents, spentCents, linkCounts } = summary;
  const target = fmtDate(project.targetDate);
  const pct = budgetCents > 0 ? Math.min(100, Math.round((spentCents / budgetCents) * 100)) : 0;

  return (
    <Link
      href={projectHref(project)}
      className="block border-b border-border/15 px-5 py-4 last:border-b-0 hover:bg-accent/30 transition-colors"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-base text-foreground truncate">{project.name}</span>
            <span className="text-xs text-muted-foreground">{STATUS_LABELS[project.status]}</span>
          </div>
          {project.description && (
            <div className="mt-1 truncate text-xs text-muted-foreground">{project.description}</div>
          )}
          <div className="mt-2 text-[11px] text-muted-foreground">
            {currentPhase
              ? `Phase ${currentPhase.name}`
              : phaseCount > 0
                ? `${phaseCount} phase${phaseCount === 1 ? "" : "s"}`
                : "No phases yet"}
            {target && ` · target ${target}`}
          </div>
        </div>
        <div className="shrink-0 text-right text-[11px] text-muted-foreground">
          {budgetCents > 0 && (
            <div className="font-medium text-foreground">
              {fmtMoney(spentCents)} / {fmtMoney(budgetCents)}
            </div>
          )}
          {budgetCents > 0 && (
            <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-border/30">
              <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
          )}
          <div className="mt-1">
            {linkCounts.task} task{linkCounts.task === 1 ? "" : "s"} · {linkCounts.document} doc
            {linkCounts.document === 1 ? "" : "s"}
          </div>
        </div>
      </div>
    </Link>
  );
}
