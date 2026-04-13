export function formatTaskDueDate(date: Date | null): {
  label: string;
  variant: "overdue" | "today" | "soon" | "normal" | "none";
} {
  if (!date) return { label: "", variant: "none" };

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const due = new Date(date);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.round((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const days = Math.abs(diffDays);
    return {
      label: days === 1 ? "Yesterday" : `${days}d overdue`,
      variant: "overdue",
    };
  }
  if (diffDays === 0) return { label: "Today", variant: "today" };
  if (diffDays === 1) return { label: "Tomorrow", variant: "soon" };
  if (diffDays <= 7) return { label: `${diffDays}d`, variant: "soon" };

  return {
    label: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    variant: "normal",
  };
}
