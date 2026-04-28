"use client";

import type { ProjectExpense } from "@honeydew/core";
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
import {
  useContractors,
  useCreateExpense,
  useDeleteExpense,
  useDocuments,
  useUpdateExpense,
} from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

export function ExpenseSheet({
  projectId,
  phaseId,
  expense,
  open,
  onOpenChange,
}: {
  projectId: string;
  phaseId: string | null;
  expense: ProjectExpense | null; // null = create mode
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { homeId } = useDb();
  const createMut = useCreateExpense(homeId, projectId);
  const updateMut = useUpdateExpense(homeId, projectId);
  const deleteMut = useDeleteExpense(homeId, projectId);
  const { data: contractors = [] } = useContractors(homeId);
  const { data: documents = [] } = useDocuments(homeId);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [occurredAt, setOccurredAt] = useState("");
  const [description, setDescription] = useState("");
  const [contractorId, setContractorId] = useState<string>("");
  const [documentId, setDocumentId] = useState<string>("");

  // biome-ignore lint/correctness/useExhaustiveDependencies: `open` is intentional — re-opening the sheet without an expense change should still reset edits the user abandoned.
  useEffect(() => {
    if (expense) {
      setAmount((expense.amountCents / 100).toFixed(2));
      const d =
        typeof expense.occurredAt === "string" ? new Date(expense.occurredAt) : expense.occurredAt;
      setOccurredAt(d.toISOString().slice(0, 10));
      setDescription(expense.description);
      setContractorId(expense.contractorId ?? "");
      setDocumentId(expense.documentId ?? "");
    } else {
      setAmount("");
      setOccurredAt(new Date().toISOString().slice(0, 10));
      setDescription("");
      setContractorId("");
      setDocumentId("");
    }
  }, [expense, open]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amountCents = Math.round(Number.parseFloat(amount || "0") * 100);
    const payload = {
      phaseId: expense ? expense.phaseId : phaseId,
      amountCents,
      occurredAt: new Date(occurredAt).toISOString(),
      description: description.trim(),
      contractorId: contractorId || null,
      documentId: documentId || null,
    };
    if (expense) {
      await updateMut.mutateAsync({ ...payload, expenseId: expense.id });
    } else {
      await createMut.mutateAsync(payload);
    }
    onOpenChange(false);
  }

  async function onDelete() {
    if (!expense) return;
    await deleteMut.mutateAsync(expense.id);
    onOpenChange(false);
  }

  const isPending = createMut.isPending || updateMut.isPending;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{expense ? "Edit expense" : "Add expense"}</SheetTitle>
          </SheetHeader>
          <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-6">
            <div className="flex gap-4">
              <div className="flex w-32 flex-col gap-2">
                <label
                  htmlFor="amount"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Amount
                </label>
                <input
                  id="amount"
                  inputMode="decimal"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className={ghostInputClass}
                />
              </div>
              <div className="flex flex-1 flex-col gap-2">
                <label
                  htmlFor="occurredAt"
                  className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
                >
                  Date
                </label>
                <input
                  id="occurredAt"
                  type="date"
                  required
                  value={occurredAt}
                  onChange={(e) => setOccurredAt(e.target.value)}
                  className={ghostInputClass}
                />
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <label
                htmlFor="description"
                className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
              >
                Description
              </label>
              <input
                id="description"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={ghostInputClass}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label
                htmlFor="contractor"
                className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
              >
                Contractor (optional)
              </label>
              <select
                id="contractor"
                value={contractorId}
                onChange={(e) => setContractorId(e.target.value)}
                className={ghostInputClass}
              >
                <option value="">—</option>
                {contractors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label
                htmlFor="document"
                className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
              >
                Receipt / document (optional)
              </label>
              <select
                id="document"
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                className={ghostInputClass}
              >
                <option value="">—</option>
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <SheetFooter className="mt-2 flex-row items-center justify-between gap-2">
              {expense ? (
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
                <Button type="submit" variant="anchor" size="pill" disabled={isPending}>
                  {isPending ? "Saving…" : expense ? "Save" : "Add expense"}
                </Button>
              </div>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete expense?"
        description="This can't be undone."
        onConfirm={onDelete}
      />
    </>
  );
}
