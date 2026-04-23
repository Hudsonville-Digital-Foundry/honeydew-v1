"use client";

import type { MaintenanceCompletion } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useContractors, useDb, useMaintenanceCompletions } from "@/lib/db";

interface CompletionRowProps {
  readonly completion: MaintenanceCompletion;
  readonly showItemTitle?: string;
}

function formatCompletionDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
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
  const { data: contractors } = useContractors();
  const { collection } = useMaintenanceCompletions();

  const [editing, setEditing] = useState(false);
  const [cost, setCost] = useState<string>(completion.cost != null ? String(completion.cost) : "");
  const [contractorId, setContractorId] = useState<string>(completion.contractorId ?? "");
  const [notes, setNotes] = useState<string>(completion.notes ?? "");

  const contractor = completion.contractorId
    ? contractors.find((c) => c.id === completion.contractorId)
    : null;

  const isYou = completion.completedById === userId;
  const hasDetails = completion.cost != null || completion.contractorId != null;

  function handleSave() {
    const parsedCost = cost.trim() !== "" ? Number(cost) : null;
    const resolvedContractorId = contractorId || null;
    const resolvedNotes = notes.trim() || null;

    collection.delete(completion.id);
    collection.insert({
      ...completion,
      id: crypto.randomUUID(),
      cost: parsedCost,
      contractorId: resolvedContractorId,
      notes: resolvedNotes,
    });

    setEditing(false);
  }

  function handleCancel() {
    setCost(completion.cost != null ? String(completion.cost) : "");
    setContractorId(completion.contractorId ?? "");
    setNotes(completion.notes ?? "");
    setEditing(false);
  }

  function handleDelete() {
    collection.delete(completion.id);
  }

  if (editing) {
    return (
      <div className="rounded-xl bg-background/50 p-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-light text-muted-foreground">Cost</label>
            <input
              type="number"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="0.00"
              className="w-full border-0 border-b border-border/40 bg-transparent px-0 py-1 text-xs text-foreground focus:border-primary focus:border-b-2 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-light text-muted-foreground">
              Contractor
            </label>
            <select
              value={contractorId}
              onChange={(e) => setContractorId(e.target.value)}
              className="w-full border-0 border-b border-border/40 bg-transparent px-0 py-1 text-xs text-foreground focus:border-primary focus:border-b-2 focus:outline-none"
            >
              <option value="">None</option>
              {contractors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3">
          <label className="mb-1 block text-xs font-light text-muted-foreground">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Any notes…"
            className="w-full border-0 border-b border-border/40 bg-transparent px-0 py-1 text-xs text-foreground focus:border-primary focus:border-b-2 focus:outline-none"
          />
        </div>

        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="rounded-full bg-primary px-3 py-1 text-xs font-medium text-white"
          >
            Save
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="text-xs font-light text-muted-foreground"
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
        {showItemTitle && (
          <p className="mb-0.5 font-normal text-foreground">{showItemTitle}</p>
        )}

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
        {!hasDetails && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-xs font-light text-muted-foreground hover:text-foreground"
          >
            Add details
          </button>
        )}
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
