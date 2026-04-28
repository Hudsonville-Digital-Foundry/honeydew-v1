"use client";

import type { Contractor } from "@honeydew/core";
import { ConfirmDialog, cn } from "@honeydew/ui";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useDeleteContractor } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

type Props = {
  contractor: Contractor;
  onClick: () => void;
  onDeleted: () => void;
};

export function ContractorRow({ contractor, onClick, onDeleted }: Props) {
  const { homeId } = useDb();
  const deleteContractor = useDeleteContractor(homeId);
  const [deleting, setDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteContractor.mutateAsync(contractor.id);
      onDeleted();
    } finally {
      setDeleting(false);
    }
  }

  const subtext = [contractor.specialty, contractor.company].filter(Boolean).join(" · ");

  const lastService = contractor.lastServiceDate
    ? new Date(contractor.lastServiceDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    // biome-ignore lint/a11y/useSemanticElements: intentional row-as-button pattern; delete button is nested inside
    <div
      role="button"
      tabIndex={0}
      aria-label={`View details for ${contractor.name}`}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className={cn("group flex cursor-pointer items-center gap-3 py-3", deleting && "opacity-50")}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{contractor.name}</p>
        {subtext && <p className="text-muted-foreground truncate text-xs">{subtext}</p>}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {lastService && <span className="text-muted-foreground text-xs">{lastService}</span>}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (!deleting) setConfirmOpen(true);
          }}
          disabled={deleting}
          className="text-muted-foreground hover:text-destructive rounded p-1 opacity-100 transition-[opacity,color] md:opacity-0 md:group-hover:opacity-100"
          aria-label="Delete contractor"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Remove contractor?"
        description={`"${contractor.name}" will be removed from your records.`}
        confirmLabel="Remove"
        onConfirm={handleDelete}
      />
    </div>
  );
}
