"use client";

import type { MaintenanceCompletion } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { Trash2 } from "lucide-react";
import { useContractors, useDeleteMaintenanceCompletion } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

interface CompletionRowProps {
  readonly completion: MaintenanceCompletion;
  readonly showItemTitle?: string;
}

function formatCompletionDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatCost(cost: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(cost);
}

// TODO: needs API endpoint — the old edit flow did a delete+reinsert to
// update cost/contractor/notes. The new API doesn't expose PATCH for a
// completion. Re-add when PATCH /v1/homes/:homeId/maintenance/:id/completions/:cid
// exists.

export function CompletionRow({ completion, showItemTitle }: CompletionRowProps) {
  const { userId, homeId } = useDb();
  const { data: contractors = [] } = useContractors(homeId);
  const deleteCompletion = useDeleteMaintenanceCompletion(homeId);

  const contractor = completion.contractorId
    ? contractors.find((c) => c.id === completion.contractorId)
    : null;

  const isYou = completion.completedById === userId;

  function handleDelete() {
    deleteCompletion.mutate({ itemId: completion.itemId, completionId: completion.id });
  }

  return (
    <div className="group flex items-start gap-2">
      <div className="min-w-0 flex-1">
        {showItemTitle && <p className="mb-0.5 font-normal text-foreground">{showItemTitle}</p>}

        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-xs font-light text-muted-foreground">
            {formatCompletionDate(completion.completedAt)}
          </span>
          {completion.cost != null && (
            <span className="text-xs font-light text-muted-foreground">
              {formatCost(completion.cost)}
            </span>
          )}
          {contractor && (
            <span className="text-xs font-light text-muted-foreground">{contractor.name}</span>
          )}
          {isYou && !contractor && (
            <span className="text-xs font-light text-muted-foreground">You</span>
          )}
        </div>

        {completion.notes && (
          <p className="mt-0.5 line-clamp-2 text-xs font-light text-muted-foreground">
            {completion.notes}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={handleDelete}
          aria-label="Delete completion"
          className={cn(
            "text-muted-foreground transition-colors hover:text-destructive",
            "opacity-0 group-hover:opacity-100",
          )}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
