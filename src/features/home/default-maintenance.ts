// src/features/home/default-maintenance.ts
export interface DefaultMaintenanceItem {
  title: string
  description: string | null
  intervalType: "days" | "months" | "seasonal"
  intervalValue: number | null
  season: "spring" | "summer" | "fall" | "winter" | null
}

export const DEFAULT_MAINTENANCE_ITEMS: DefaultMaintenanceItem[] = [
  {
    title: "Replace HVAC air filter",
    description: "Check monthly, replace every 1–3 months depending on filter type.",
    intervalType: "months",
    intervalValue: 3,
    season: null,
  },
  {
    title: "Test smoke & CO detectors",
    description: "Press test button on each unit.",
    intervalType: "months",
    intervalValue: 6,
    season: null,
  },
  {
    title: "Clean dryer vent",
    description: "A clogged dryer vent is a fire hazard.",
    intervalType: "months",
    intervalValue: 12,
    season: null,
  },
  {
    title: "Flush water heater",
    description: "Drain sediment to extend water heater life.",
    intervalType: "months",
    intervalValue: 12,
    season: null,
  },
  {
    title: "Deep clean refrigerator coils",
    description: "Dirty coils reduce efficiency and shorten appliance life.",
    intervalType: "months",
    intervalValue: 12,
    season: null,
  },
  {
    title: "Inspect roof",
    description: "Look for damaged shingles, flashing, or signs of leaks.",
    intervalType: "months",
    intervalValue: 12,
    season: null,
  },
  {
    title: "Service HVAC system",
    description: "Schedule a professional tune-up before peak season.",
    intervalType: "seasonal",
    intervalValue: null,
    season: "spring",
  },
  {
    title: "Clean gutters",
    description: "Remove leaves and debris to prevent water damage.",
    intervalType: "seasonal",
    intervalValue: null,
    season: "fall",
  },
  {
    title: "Check weatherstripping & caulking",
    description: "Inspect doors and windows for air leaks before winter.",
    intervalType: "seasonal",
    intervalValue: null,
    season: "fall",
  },
  {
    title: "Reverse ceiling fan direction",
    description: "Clockwise in winter pushes warm air down; counter-clockwise in summer.",
    intervalType: "seasonal",
    intervalValue: null,
    season: "winter",
  },
]
