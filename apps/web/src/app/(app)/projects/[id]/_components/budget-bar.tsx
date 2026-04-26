function fmtMoney(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export function BudgetBar({
  spentCents,
  budgetCents,
}: {
  spentCents: number;
  budgetCents: number | null;
}) {
  if (!budgetCents) {
    return (
      <div className="text-sm text-muted-foreground">
        Spent {fmtMoney(spentCents)} · no budget set
      </div>
    );
  }
  const pct = Math.min(100, Math.round((spentCents / budgetCents) * 100));
  const over = spentCents > budgetCents;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className={over ? "text-destructive" : "text-foreground"}>
          {fmtMoney(spentCents)}
        </span>
        <span className="text-muted-foreground">/ {fmtMoney(budgetCents)}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-border/30">
        <div
          className={`h-full ${over ? "bg-destructive" : "bg-primary"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
