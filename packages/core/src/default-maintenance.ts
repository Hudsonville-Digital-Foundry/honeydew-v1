import type { IntervalType, Season } from "./enums";

interface DefaultMaintenanceItem {
  title: string;
  description?: string;
  intervalType: IntervalType;
  intervalValue: number;
  season?: Season;
}

/**
 * Curated starter maintenance schedule seeded for every new home.
 * Covers the most common tasks a homeowner will forget without a system.
 */
export const DEFAULT_MAINTENANCE_ITEMS: DefaultMaintenanceItem[] = [
  // Monthly
  {
    title: "Replace HVAC filter",
    description: "Check filter and replace if dirty. Most 1-inch filters need monthly replacement.",
    intervalType: "months",
    intervalValue: 1,
  },
  {
    title: "Test smoke & CO detectors",
    description: "Press test button on each detector. Replace batteries if low.",
    intervalType: "months",
    intervalValue: 1,
  },

  // Quarterly
  {
    title: "Clean range hood filter",
    description: "Remove and wash the grease filter in warm soapy water or the dishwasher.",
    intervalType: "months",
    intervalValue: 3,
  },
  {
    title: "Run water in unused fixtures",
    description:
      "Run water through guest baths, utility sinks, and floor drains to prevent trap evaporation.",
    intervalType: "months",
    intervalValue: 3,
  },

  // Spring
  {
    title: "Clean gutters & downspouts",
    description: "Remove debris from gutters. Check that downspouts drain away from foundation.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
  },
  {
    title: "Service A/C (pre-season)",
    description:
      "Schedule HVAC tune-up before summer. Clean condenser coils and check refrigerant.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
  },
  {
    title: "Inspect roof and attic",
    description: "Look for missing shingles, damaged flashing, and signs of moisture in the attic.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
  },
  {
    title: "Check exterior caulking & weatherstripping",
    description: "Inspect and replace caulk around windows, doors, and penetrations as needed.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
  },

  // Fall
  {
    title: "Clean gutters & downspouts",
    description: "Clear fallen leaves before first freeze. Check for sagging sections.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
  },
  {
    title: "Service furnace / heat pump",
    description:
      "Schedule HVAC tune-up before heating season. Replace filter before turning on heat.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
  },
  {
    title: "Winterize outdoor faucets",
    description: "Disconnect hoses, shut off and drain outdoor spigots to prevent pipe freezing.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
  },
  {
    title: "Check door and window seals",
    description: "Inspect weatherstripping and door sweeps. Replace any worn seals before winter.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
  },

  // Annual
  {
    title: "Flush water heater",
    description:
      "Drain 2–3 gallons to remove sediment buildup. Extends heater life and efficiency.",
    intervalType: "months",
    intervalValue: 12,
  },
  {
    title: "Clean dryer vent",
    description:
      "Disconnect vent duct and clear lint buildup. A clogged dryer vent is a fire hazard.",
    intervalType: "months",
    intervalValue: 12,
  },
  {
    title: "Inspect chimney & fireplace",
    description:
      "Have chimney swept and inspected by a certified professional before using fireplace.",
    intervalType: "months",
    intervalValue: 12,
  },
  {
    title: "Deep clean refrigerator coils",
    description:
      "Vacuum coils at the back or bottom of the fridge. Improves efficiency and extends life.",
    intervalType: "months",
    intervalValue: 12,
  },
];
