"use client";

import type { ProjectPhase, ProjectPhaseStatus } from "@honeydew/core";
import {
  Button,
  ConfirmDialog,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@honeydew/ui";
import { useEffect, useState } from "react";
import { useCreatePhase, useDeletePhase, useUpdatePhase } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

const STATUSES: ProjectPhaseStatus[] = ["pending", "in_progress", "done"];
const STATUS_LABEL: Record<ProjectPhaseStatus, string> = {
  pending: "Pending",
  in_progress: "Active",
  done: "Done",
};

export function EditPhaseSheet({
  projectId,
  phase,
  open,
  onOpenChange,
}: {
  projectId: string;
  phase: ProjectPhase | null; // null = create mode
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { homeId } = useDb();
  const createMut = useCreatePhase(homeId, projectId);
  const updateMut = useUpdatePhase(homeId, projectId);
  const deleteMut = useDeletePhase(homeId, projectId);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [name, setName] = useState("");
  const [status, setStatus] = useState<ProjectPhaseStatus>("pending");
  const [budget, setBudget] = useState("");

  // biome-ignore lint/correctness/useExhaustiveDependencies: `open` is intentional — re-opening the sheet without a phase change should still reset edits the user abandoned.
  useEffect(() => {
    if (phase) {
      setName(phase.name);
      setStatus(phase.status);
      setBudget(phase.budgetCents != null ? (phase.budgetCents / 100).toFixed(2) : "");
    } else {
      setName("");
      setStatus("pending");
      setBudget("");
    }
  }, [phase, open]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const budgetCents = budget ? Math.round(Number.parseFloat(budget) * 100) : null;
    if (phase) {
      await updateMut.mutateAsync({
        phaseId: phase.id,
        name: name.trim(),
        status,
        budgetCents,
      });
    } else {
      await createMut.mutateAsync({ name: name.trim(), budgetCents });
    }
    onOpenChange(false);
  }

  async function onDelete() {
    if (!phase) return;
    await deleteMut.mutateAsync(phase.id);
    onOpenChange(false);
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{phase ? "Edit phase" : "Add phase"}</SheetTitle>
          </SheetHeader>
          <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <label
                htmlFor="phase-name"
                className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
              >
                Name
              </label>
              <input
                id="phase-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={ghostInputClass}
              />
            </div>
            {phase && (
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="phase-status"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Status
                </label>
                <select
                  id="phase-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProjectPhaseStatus)}
                  className={ghostInputClass}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <label
                htmlFor="phase-budget"
                className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
              >
                Budget (optional)
              </label>
              <input
                id="phase-budget"
                inputMode="decimal"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="0.00"
                className={ghostInputClass}
              />
            </div>
            <SheetFooter className="mt-2 flex-row items-center justify-between gap-2">
              {phase ? (
                <Button
                  type="button"
                  variant="whisper"
                  size="pill"
                  onClick={() => setConfirmOpen(true)}
                  className="text-destructive"
                >
                  Delete
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="whisper"
                  size="pill"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="anchor"
                  size="pill"
                  disabled={createMut.isPending || updateMut.isPending}
                >
                  {createMut.isPending || updateMut.isPending
                    ? "Saving…"
                    : phase
                      ? "Save"
                      : "Add phase"}
                </Button>
              </div>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
      {phase && (
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete phase?"
          description={`"${phase.name}" will be removed from this project.`}
          onConfirm={onDelete}
        />
      )}
    </>
  );
}
