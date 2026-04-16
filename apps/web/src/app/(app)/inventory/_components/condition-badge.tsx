import type { InventoryCondition } from "@honeydew/core";

const CONDITION_STYLES: Record<string, string> = {
  new: "bg-aether-mint-soft text-aether-forest-deep",
  good: "bg-aether-mint-soft text-aether-forest-deep",
  fair: "bg-aether-stone-high text-aether-text-muted",
  poor: "bg-aether-overdue-bg text-aether-overdue",
  needs_replacement: "bg-aether-overdue-bg text-aether-overdue",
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
