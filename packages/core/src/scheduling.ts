import type { IntervalType, Season } from "./enums";

const SEASON_MONTHS: Record<Season, number> = {
  spring: 2, // March
  summer: 5, // June
  fall: 8, // September
  winter: 11, // December
};

/**
 * Calculate the next due date based on interval configuration.
 * Ported from v0 maintenance module — works for both maintenance items and plant care schedules.
 */
export function calculateNextDueAt(
  intervalType: IntervalType,
  intervalValue: number,
  lastCompletedAt: Date | null,
  season?: Season | null,
): Date | null {
  const baseDate = lastCompletedAt ?? new Date();
  const next = new Date(baseDate);

  switch (intervalType) {
    case "days": {
      next.setDate(next.getDate() + intervalValue);
      return next;
    }
    case "weeks": {
      next.setDate(next.getDate() + intervalValue * 7);
      return next;
    }
    case "months": {
      next.setMonth(next.getMonth() + intervalValue);
      return next;
    }
    case "seasonal": {
      if (!season) return null;
      const targetMonth = SEASON_MONTHS[season];
      next.setMonth(targetMonth);
      next.setDate(1);
      // If the target date is in the past, push to next year
      if (next <= baseDate) {
        next.setFullYear(next.getFullYear() + 1);
      }
      return next;
    }
    default:
      return null;
  }
}
