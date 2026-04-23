import type { InventoryCondition } from "@honeydew/core";

const CONDITION_STYLES: Record<string, string> = {
  new: "bg-accent text-primary",
  good: "bg-accent text-primary",
  fair: "bg-muted text-muted-foreground",
  poor: "bg-destructive/10 text-destructive",
  needs_replacement: "bg-destructive/10 text-destructive",
};

const CONDITION_LABELS: Record<string, string> = {
  new: "New",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
  needs_replacement: "Needs replacement",
};

interface ConditionBadgeProps {
  readonly condition: InventoryCondition | null;
}

export function ConditionBadge({ condition }: ConditionBadgeProps) {
  if (!condition) return null;
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium tracking-[0.02em] ${CONDITION_STYLES[condition] ?? ""}`}
    >
      {CONDITION_LABELS[condition] ?? condition}
    </span>
  );
}
