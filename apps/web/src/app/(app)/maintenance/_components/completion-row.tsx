"use client";

import type { MaintenanceCompletion } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  useContractors,
  useDeleteMaintenanceCompletion,
  useUpdateMaintenanceCompletion,
} from "@/lib/hooks";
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

export function CompletionRow({ completion, showItemTitle }: CompletionRowProps) {
  const { userId, homeId } = useDb();
  const { data: contractors = [] } = useContractors(homeId);
  const deleteCompletion = useDeleteMaintenanceCompletion(homeId);
  const updateCompletion = useUpdateMaintenanceCompletion(homeId);

  const [isEditing, setIsEditing] = useState(false);
  const [editCost, setEditCost] = useState(completion.cost != null ? String(completion.cost) : "");
  const [editContractorId, setEditContractorId] = useState<string>(completion.contractorId ?? "");
  const [editNotes, setEditNotes] = useState(completion.notes ?? "");

  const contractor = completion.contractorId
    ? contractors.find((c) => c.id === completion.contractorId)
    : null;

  const isYou = completion.completedById === userId;

  function handleDelete() {
    deleteCompletion.mutate({ itemId: completion.itemId, completionId: completion.id });
  }

  function handleSave() {
    const costNum = editCost.trim() ? Number(editCost) : undefined;
    updateCompletion.mutate(
      {
        itemId: completion.itemId,
        completionId: completion.id,
        cost: Number.isFinite(costNum) ? (costNum as number) : undefined,
        contractorId: editContractorId || null,
        notes: editNotes.trim() || null,
      },
      { onSuccess: () => setIsEditing(false) },
    );
  }

  if (isEditing) {
    return (
      <div className="space-y-2 rounded-md border border-border/40 p-2">
        <div className="flex gap-2">
          <input
            type="number"
            step="0.01"
            value={editCost}
            onChange={(e) => setEditCost(e.target.value)}
            placeholder="Cost"
            className="w-24 rounded border border-input bg-background px-2 py-1 text-xs"
          />
          <select
            value={editContractorId}
            onChange={(e) => setEditContractorId(e.target.value)}
            className="flex-1 rounded border border-input bg-background px-2 py-1 text-xs"
          >
            <option value="">No contractor</option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <input
          type="text"
          value={editNotes}
          onChange={(e) => setEditNotes(e.target.value)}
          placeholder="Notes"
          className="w-full rounded border border-input bg-background px-2 py-1 text-xs"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={updateCompletion.isPending}
            className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-white"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="rounded-full border border-border px-3 py-1 text-xs"
          >
            Cancel
          </button>
        </div>
      </div>
    );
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
          onClick={() => setIsEditing(true)}
          aria-label="Edit completion"
          className={cn(
            "text-muted-foreground transition-colors hover:text-foreground",
            "opacity-100 md:opacity-0 md:group-hover:opacity-100",
          )}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleDelete}
          aria-label="Delete completion"
          className={cn(
            "text-muted-foreground transition-colors hover:text-destructive",
            "opacity-100 md:opacity-0 md:group-hover:opacity-100",
          )}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
