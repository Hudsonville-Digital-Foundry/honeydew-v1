/**
 * Format a due date relative to now for display in the maintenance list.
 */
export function formatDueDate(date: Date | null): string {
  if (!date) return "No due date";

  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    const overdue = Math.abs(diffDays);
    if (overdue === 1) return "Overdue 1 day";
    if (overdue < 30) return `Overdue ${overdue} days`;
    const months = Math.round(overdue / 30);
    return `Overdue ${months} month${months !== 1 ? "s" : ""}`;
  }

  if (diffDays === 0) return "Due today";
  if (diffDays === 1) return "Due tomorrow";
  if (diffDays < 7) return `In ${diffDays} days`;
  if (diffDays < 30) {
    const weeks = Math.round(diffDays / 7);
    return `In ${weeks} week${weeks !== 1 ? "s" : ""}`;
  }
  if (diffDays < 365) {
    const months = Math.round(diffDays / 30);
    return `In ${months} month${months !== 1 ? "s" : ""}`;
  }

  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function formatIntervalLabel(
  intervalType: string,
  intervalValue: number,
  season: string | null,
): string {
  if (intervalType === "seasonal" && season) {
    return season.charAt(0).toUpperCase() + season.slice(1);
  }
  if (intervalType === "months") {
    if (intervalValue === 1) return "Monthly";
    if (intervalValue === 3) return "Quarterly";
    if (intervalValue === 12) return "Annual";
    return `Every ${intervalValue} months`;
  }
  if (intervalType === "weeks") {
    if (intervalValue === 1) return "Weekly";
    if (intervalValue === 2) return "Biweekly";
    return `Every ${intervalValue} weeks`;
  }
  if (intervalType === "days") {
    return `Every ${intervalValue} day${intervalValue !== 1 ? "s" : ""}`;
  }
  return "";
}
