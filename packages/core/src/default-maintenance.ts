import type { IntervalType, Season } from "./enums";

export interface DefaultMaintenanceItem {
  title: string;
  description?: string;
  intervalType: IntervalType;
  intervalValue: number;
  season?: Season;
  /**
   * USDA hardiness zone constraint. When set, the item is only seeded for
   * homes whose parsed USDA zone falls within `[min, max]` (inclusive). When
   * omitted the item is universal.
   */
  zones?: { min?: number; max?: number };
}

/**
 * Curated starter maintenance schedule seeded for every new home.
 * Covers the most common tasks a homeowner will forget without a system.
 * Items without a `zones` constraint apply to every home; items with one
 * are filtered to climate-appropriate homes only (see `selectDefaultMaintenanceForZone`).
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
    zones: { max: 7 },
  },
  {
    title: "Winterize outdoor faucets",
    description: "Disconnect hoses, shut off and drain outdoor spigots to prevent pipe freezing.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    zones: { max: 7 },
  },
  {
    title: "Check door and window seals",
    description: "Inspect weatherstripping and door sweeps. Replace any worn seals before winter.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    zones: { max: 7 },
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

  // Cold zones (3–7)
  {
    title: "Service snow blower",
    description:
      "Change oil, inspect auger and shear pins, and top off fuel stabilizer before first snow.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "fall",
    zones: { min: 3, max: 7 },
  },
  {
    title: "Check for ice dams",
    description:
      "Inspect roof eaves and gutters after snowstorms. Clear ice buildup that could back water under shingles.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "winter",
    zones: { min: 3, max: 7 },
  },
  {
    title: "Inspect for salt & ice-melt damage",
    description:
      "Check driveways, walkways, and concrete near entries for spalling or staining once snow clears.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "spring",
    zones: { min: 3, max: 7 },
  },

  // Hot zones (7–11)
  {
    title: "Hurricane / storm prep",
    description:
      "Secure or store outdoor furniture, check shutters, trim weak limbs, and verify generator readiness before storm season.",
    intervalType: "seasonal",
    intervalValue: 1,
    season: "summer",
    zones: { min: 7, max: 11 },
  },
  {
    title: "Trim palm and tropical trees",
    description:
      "Remove dead fronds and thin canopies on palms, oaks, and other tropicals to reduce storm damage and pest habitat.",
    intervalType: "months",
    intervalValue: 12,
    zones: { min: 7, max: 11 },
  },
  {
    title: "Flush HVAC condensate line",
    description:
      "Pour a cup of distilled vinegar through the AC condensate drain to prevent algae clogs and overflow damage.",
    intervalType: "months",
    intervalValue: 3,
    zones: { min: 7, max: 11 },
  },
];

/**
 * Filter `DEFAULT_MAINTENANCE_ITEMS` to those appropriate for a home's USDA
 * zone. Items without a `zones` constraint are always included. When the
 * home has no parsed zone, only universal items are returned.
 */
export function selectDefaultMaintenanceForZone(
  zone: number | null | undefined,
): DefaultMaintenanceItem[] {
  return DEFAULT_MAINTENANCE_ITEMS.filter((item) => {
    if (!item.zones) return true;
    if (zone == null) return false;
    const { min, max } = item.zones;
    if (min != null && zone < min) return false;
    if (max != null && zone > max) return false;
    return true;
  });
}
