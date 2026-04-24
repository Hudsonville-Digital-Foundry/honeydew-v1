import type * as React from "react";
import { HollowCheck } from "./hollow-check";
import { PriorityDot } from "./priority-dot";

type Props = {
  checked?: boolean;
  onToggle?: () => void;
  title: string;
  right?: React.ReactNode;
  priority?: "low" | "medium" | "high" | "urgent";
  tone?: "muted" | "overdue";
  leading?: React.ReactNode;
};

export function ItemRow({
  checked,
  onToggle,
  title,
  right,
  priority,
  tone = "muted",
  leading,
}: Props) {
  return (
    <div className="flex items-center gap-3 py-3 first:pt-4 last:pb-4">
      {onToggle ? (
        <HollowCheck checked={Boolean(checked)} onClick={onToggle} tone={tone} />
      ) : (
        leading
      )}
      {priority && <PriorityDot priority={priority} />}
      <span
        className={`min-w-0 flex-1 truncate text-sm ${
          checked
            ? "text-muted-foreground line-through decoration-muted-foreground/40"
            : "text-foreground"
        }`}
      >
        {title}
      </span>
      {right && (
        <span
          className={`shrink-0 text-xs font-light ${
            tone === "overdue" ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {right}
        </span>
      )}
    </div>
  );
}
