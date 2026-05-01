"use client";

import type { MaintenanceItem } from "@honeydew/core";
import { calculateNextDueAt } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { CheckCircle2, Circle } from "lucide-react";
import { useState } from "react";
import { useLogMaintenanceCompletion, useUpdateMaintenanceItem } from "@/lib/hooks";
import { memberLabel, useOrgMembers } from "@/lib/hooks/org-members";
import { useDb } from "@/lib/providers/home-provider";
import { formatDueDate, formatIntervalLabel } from "./relative-date";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

type Props = {
  item: MaintenanceItem;
  isOverdue: boolean;
  onClick: () => void;
};

export function MaintenanceItemRow({ item, isOverdue, onClick }: Props) {
  const { homeId } = useDb();
  const updateItem = useUpdateMaintenanceItem(homeId);
  const logCompletion = useLogMaintenanceCompletion(homeId);
  const { data: members = [] } = useOrgMembers();
  const [completing, setCompleting] = useState(false);
  const assignedMember = item.assignedTo ? members.find((m) => m.userId === item.assignedTo) : null;
  const assigneeLabel = assignedMember ? memberLabel(assignedMember) : null;

  async function handleComplete(e: React.MouseEvent) {
    e.stopPropagation();
    if (completing) return;
    setCompleting(true);
    try {
      const now = new Date();
      await logCompletion.mutateAsync({ itemId: item.id, completedAt: now });
      await updateItem.mutateAsync({
        id: item.id,
        lastCompletedAt: now,
        nextDueAt: calculateNextDueAt(item.intervalType, item.intervalValue, now, item.season),
      });
    } finally {
      setCompleting(false);
    }
  }

  const intervalLabel = formatIntervalLabel(item.intervalType, item.intervalValue, item.season);
  const dueDateLabel = formatDueDate(item.nextDueAt);

  return (
    // biome-ignore lint/a11y/useSemanticElements: row contains a nested <button> (complete toggle); a <button> wrapper would be invalid HTML
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className="group flex cursor-pointer items-start gap-3 py-4 first:pt-5 last:pb-5"
    >
      <button
        type="button"
        onClick={handleComplete}
        disabled={completing}
        className={cn(
          "-m-2 shrink-0 p-2 transition-colors",
          isOverdue
            ? "text-destructive hover:text-primary"
            : "text-muted-foreground hover:text-primary",
          completing && "opacity-50",
        )}
        aria-label={`Mark "${item.title}" complete`}
      >
        {completing ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-normal leading-snug text-foreground">{item.title}</span>
          <span
            className={cn(
              "text-xs font-light",
              isOverdue ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {dueDateLabel}
          </span>
        </div>
        {(item.description || item.category) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-light leading-snug text-muted-foreground">
            {item.category && (
              <span className="rounded-full border border-border/50 bg-background/40 px-2 py-0.5 text-[11px] uppercase tracking-wide text-muted-foreground capitalize">
                {item.category}
              </span>
            )}
            {item.description && <span className="min-w-0">{item.description}</span>}
          </div>
        )}
      </div>

      <div className="mt-0.5 flex shrink-0 items-center gap-2">
        {assigneeLabel && (
          <span
            className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[10px] font-medium uppercase text-muted-foreground"
            title={`Assigned to ${assigneeLabel}`}
          >
            {initials(assigneeLabel)}
          </span>
        )}
        <span className="text-xs font-light text-muted-foreground">{intervalLabel}</span>
      </div>
    </div>
  );
}
