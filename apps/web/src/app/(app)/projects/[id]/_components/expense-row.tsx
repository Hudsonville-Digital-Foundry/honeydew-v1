import type { ProjectExpense } from "@honeydew/core";
import { MSym } from "@/components/msym";

function fmtMoney(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function fmtDate(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function ExpenseRow({ expense, onEdit }: { expense: ProjectExpense; onEdit: () => void }) {
  return (
    <button
      type="button"
      onClick={onEdit}
      className="flex w-full items-center gap-3 border-b border-border/15 px-1 py-2 text-left last:border-b-0 hover:bg-accent/30"
    >
      <div className="w-16 shrink-0 text-xs text-muted-foreground">
        {fmtDate(expense.occurredAt)}
      </div>
      <div className="min-w-0 flex-1 text-sm text-foreground truncate">{expense.description}</div>
      {expense.documentId && (
        <MSym name="description" size={14} className="text-muted-foreground" />
      )}
      <div className="w-20 shrink-0 text-right text-sm text-foreground">
        {fmtMoney(expense.amountCents)}
      </div>
    </button>
  );
}
