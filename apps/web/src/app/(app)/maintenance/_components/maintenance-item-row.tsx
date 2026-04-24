"use client";

import type { MaintenanceItem } from "@honeydew/core";
import { calculateNextDueAt } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { CheckCircle2, Circle } from "lucide-react";
import { useState } from "react";
import { useDb, useMaintenanceCompletions, useMaintenanceItems } from "@/lib/db";
import { formatDueDate, formatIntervalLabel } from "./relative-date";

type Props = {
  item: MaintenanceItem;
  isOverdue: boolean;
  onClick: () => void;
};

export function MaintenanceItemRow({ item, isOverdue, onClick }: Props) {
  const { collection } = useMaintenanceItems();
  const { homeId, userId } = useDb();
  const { collection: completionsCollection } = useMaintenanceCompletions();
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
      completionsCollection.insert({
        id: crypto.randomUUID(),
        itemId: item.id,
        homeId,
        completedById: userId,
        completedAt: now,
        cost: null,
        contractorId: null,
        notes: null,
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
      className="group flex cursor-pointer items-start gap-3 py-4 first:pt-5 last:pb-5"
    >
      <button
        type="button"
        onClick={handleComplete}
        disabled={completing}
        className={cn(
          "mt-0.5 shrink-0 transition-colors",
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
        {item.description && (
          <p className="mt-1 text-sm font-light leading-snug text-muted-foreground">
            {item.description}
          </p>
        )}
      </div>

      <span className="mt-0.5 shrink-0 text-xs font-light text-muted-foreground">
        {intervalLabel}
      </span>
    </div>
  );
}
