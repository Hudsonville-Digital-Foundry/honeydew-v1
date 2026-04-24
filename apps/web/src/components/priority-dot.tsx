type Priority = "low" | "medium" | "high" | "urgent";

const spec: Record<Priority, { size: number; cls: string }> = {
  low: { size: 6, cls: "bg-muted-foreground/50" },
  medium: { size: 7, cls: "bg-warning" },
  high: { size: 7, cls: "bg-destructive" },
  urgent: { size: 9, cls: "bg-destructive" },
};

export function PriorityDot({ priority = "medium" }: { priority?: Priority }) {
  const s = spec[priority];
  return (
    <span
      className={`shrink-0 rounded-full ${s.cls}`}
      style={{ width: s.size, height: s.size }}
      title={`${priority} priority`}
    />
  );
}
