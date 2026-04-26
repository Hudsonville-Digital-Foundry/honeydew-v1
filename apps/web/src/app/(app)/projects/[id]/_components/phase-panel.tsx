"use client";

import type { ProjectExpense, ProjectLink, ProjectPhase } from "@honeydew/core";
import { Button } from "@honeydew/ui";
import { MSym } from "@/components/msym";
import { BudgetBar } from "./budget-bar";
import { ExpenseRow } from "./expense-row";
import { LinksSection } from "./links-section";

type PhaseWithSpent = ProjectPhase & { spentCents: number };

export function PhasePanel({
  projectId,
  phase,
  expenses,
  links,
  onAddExpense,
  onEditExpense,
  onEditPhase,
}: {
  projectId: string;
  phase: PhaseWithSpent;
  expenses: ProjectExpense[];
  links: ProjectLink[];
  onAddExpense: () => void;
  onEditExpense: (e: ProjectExpense) => void;
  onEditPhase: () => void;
}) {
  const phaseExpenses = expenses.filter((e) => e.phaseId === phase.id);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="font-serif text-lg text-foreground">{phase.name}</div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {phase.status === "done"
              ? "Complete"
              : phase.status === "in_progress"
                ? "Active"
                : "Pending"}
          </div>
        </div>
        <Button variant="whisper" size="pill-sm" onClick={onEditPhase}>
          Edit phase
        </Button>
      </div>

      <BudgetBar spentCents={phase.spentCents} budgetCents={phase.budgetCents} />

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-medium uppercase tracking-[0.02em] text-muted-foreground">
            Expenses
          </h3>
          <Button variant="whisper" size="pill-sm" onClick={onAddExpense}>
            <MSym name="add" size={14} />
            Add expense
          </Button>
        </div>
        {phaseExpenses.length === 0 ? (
          <p className="text-xs font-light text-muted-foreground">
            No expenses logged for this phase yet.
          </p>
        ) : (
          <div>
            {phaseExpenses.map((e) => (
              <ExpenseRow key={e.id} expense={e} onEdit={() => onEditExpense(e)} />
            ))}
          </div>
        )}
      </div>

      <LinksSection projectId={projectId} phaseId={phase.id} links={links} />
    </div>
  );
}
