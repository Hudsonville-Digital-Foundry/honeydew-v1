"use client";

import type { MaintenanceItem } from "@honeydew/core";
import { calculateNextDueAt } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { CheckCircle2, Circle } from "lucide-react";
import { useState } from "react";
import { useMaintenanceItems } from "@/lib/db";
import { formatDueDate, formatIntervalLabel } from "./relative-date";

type Props = {
  item: MaintenanceItem;
  isOverdue: boolean;
  onClick: () => void;
};

export function MaintenanceItemRow({ item, isOverdue, onClick }: Props) {
  const { collection } = useMaintenanceItems();
  const [completing, setCompleting] = useState(false);

  async function handleComplete(e: React.MouseEvent) {
    e.stopPropagation();
    if (completing) return;
    setCompleting(true);
    try {
      const now = new Date();
      const tx = collection.update(item.id, (draft) => {
        draft.lastCompletedAt = now;
        draft.updatedAt = now;
        draft.nextDueAt = calculateNextDueAt(
          draft.intervalType,
          draft.intervalValue,
          now,
          draft.season,
        );
      });
      await tx.isPersisted.promise;
    } finally {
      setCompleting(false);
    }
  }

  const intervalLabel = formatIntervalLabel(item.intervalType, item.intervalValue, item.season);
  const dueDateLabel = formatDueDate(item.nextDueAt);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className="group flex cursor-pointer items-start gap-3 py-3"
    >
      <button
        type="button"
        onClick={handleComplete}
        disabled={completing}
        className={cn(
          "mt-0.5 shrink-0 transition-colors",
          isOverdue
            ? "text-orange-500 hover:text-orange-600"
            : "text-muted-foreground hover:text-foreground",
          completing && "opacity-50",
        )}
        aria-label={`Mark "${item.title}" complete`}
      >
        {completing ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-medium leading-snug">{item.title}</span>
          <span
            className={cn(
              "text-xs",
              isOverdue ? "text-orange-500 font-medium" : "text-muted-foreground",
            )}
          >
            {dueDateLabel}
          </span>
        </div>
        {item.description && (
          <p className="text-muted-foreground mt-0.5 text-sm leading-snug">{item.description}</p>
        )}
      </div>

      <span className="text-muted-foreground mt-0.5 shrink-0 text-xs">{intervalLabel}</span>
    </div>
  );
}
