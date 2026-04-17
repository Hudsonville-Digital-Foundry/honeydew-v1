# Seasonal Home Guides — Design Spec

**Goal:** Auto-generated seasonal maintenance suggestions based on the home's USDA climate zone. Surfaces on the dashboard and in the weekly email digest during season transitions.

---

## Climate Zone System

### USDA zones as structured input

Replace the freetext `climateZone` input in settings with a select dropdown of real USDA plant hardiness zones (1a through 13b — 26 options). The column stays `text` in the schema (no migration needed), but the UI constrains input to valid zone values.

### New enum

```typescript
export const USDA_ZONES = [
  "1a", "1b", "2a", "2b", "3a", "3b", "4a", "4b",
  "5a", "5b", "6a", "6b", "7a", "7b", "8a", "8b",
  "9a", "9b", "10a", "10b", "11a", "11b", "12a", "12b", "13a", "13b",
] as const;
export type UsdaZone = (typeof USDA_ZONES)[number];
```

### Internal climate bucket mapping

Used only by the seasonal guides module for filtering — not exposed to users.

```typescript
export const CLIMATE_BUCKETS = ["cold", "temperate", "warm", "hot"] as const;
export type ClimateBucket = (typeof CLIMATE_BUCKETS)[number];

export function zoneToBucket(zone: string): ClimateBucket {
  const num = parseInt(zone, 10);
  if (num <= 4) return "cold";
  if (num <= 7) return "temperate";
  if (num <= 9) return "warm";
  return "hot";
}
```

### Settings UI change

Replace the `climateZone` ghost text input with a `<select>` dropdown:
- "Not set" empty option
- All 26 USDA zones grouped or listed (e.g. "1a", "1b", ... "13b")
- Help link beneath: "Find your zone →" linking to `https://planthardiness.ars.usda.gov/`
- On change, calls the existing `updateHome` server action

---

## Seasonal Catalog

### New data file: `packages/core/src/data/seasonal-guides.ts`

Static, curated catalog of seasonal maintenance tasks.

```typescript
export interface SeasonalTask {
  season: Season;
  climateBuckets: (ClimateBucket | "universal")[];
  title: string;
  description: string;
  why: string;
}

export const SEASONAL_GUIDES: SeasonalTask[] = [
  // ~6-10 tasks per season, ~30-40 total
];
```

Each task is tagged with which climate buckets it applies to. `"universal"` means it applies to all zones.

### Example entries

**Fall:**
- cold+temperate: "Winterize outdoor faucets — drain hose bibs and insulate exposed pipes before the first freeze."
- cold+temperate: "Reverse ceiling fans — switch to clockwise rotation to push warm air down."
- universal: "Clean gutters — remove leaves and debris to prevent ice dams and water damage."
- universal: "Test smoke and CO detectors — replace batteries in all units."
- warm+hot: "Service your heating system — even mild-winter regions benefit from annual furnace or heat pump checkups."

**Spring:**
- cold+temperate: "Inspect roof for winter damage — check for missing shingles, damaged flashing after freeze-thaw cycles."
- universal: "Service your AC — clean or replace filters before cooling season."
- universal: "Check exterior drainage — ensure downspouts direct water away from the foundation."
- warm+hot: "Inspect for termite activity — spring is peak swarming season in warm regions."

**Summer:**
- cold+temperate: "Seal driveway cracks — warm weather makes sealant set properly."
- universal: "Deep clean the dryer vent — lint buildup is a fire hazard year-round but summer is ideal for exterior access."
- hot: "Check weatherstripping — extreme heat degrades door and window seals faster."

**Winter:**
- cold: "Prevent ice dams — ensure attic insulation is adequate and check soffit vents."
- cold+temperate: "Monitor pipes in unheated areas — keep cabinet doors open during deep freezes."
- universal: "Test your sump pump — winter thaws and rain can overwhelm drainage."
- warm+hot: "Trim trees near the house — dormant pruning season, reduces storm damage risk."

The full catalog will have ~8 entries per season across buckets, totaling ~32 tasks. Curated at implementation time.

### Season detection

Derived from the current month:
- Spring: March, April, May
- Summer: June, July, August
- Fall: September, October, November
- Winter: December, January, February

```typescript
export function getCurrentSeason(): Season {
  const month = new Date().getMonth(); // 0-indexed
  if (month >= 2 && month <= 4) return "spring";
  if (month >= 5 && month <= 7) return "summer";
  if (month >= 8 && month <= 10) return "fall";
  return "winter";
}
```

### Filter function

```typescript
export function getSeasonalTasks(season: Season, climateZone: string | null): SeasonalTask[] {
  const bucket = climateZone ? zoneToBucket(climateZone) : null;
  return SEASONAL_GUIDES.filter((task) => {
    if (task.season !== season) return false;
    if (!bucket) return task.climateBuckets.includes("universal");
    return task.climateBuckets.includes(bucket) || task.climateBuckets.includes("universal");
  });
}
```

---

## Dashboard: "This season" section

New section on the dashboard after warranty watch, before activity feed.

**Behavior:**
- If `climateZone` is NOT set on the home profile: show a one-line nudge — "Set your climate zone in settings to get seasonal maintenance tips." Links to `/settings`. No seasonal tasks shown.
- If `climateZone` IS set: show filtered seasonal tasks for the current season + home's zone.

**Each row:**
- Title (font-normal text-aether-text)
- Description below (text-xs font-light text-aether-text-muted, truncated to 2 lines)
- No actions — these are informational. Users manually create maintenance items if they want to act.

**Section:** Icon `Leaf` from Lucide (seasonal/nature feel). Title: "This season". No "See all →" link (no dedicated page).

**Only renders when there are tasks to show** (or when the nudge applies).

---

## Weekly digest: "Seasonal" section

Added to the notifications Worker's email during **the first 3 weeks of each season** — roughly the first 21 days of March, June, September, December.

**Logic in digest builder:**
```typescript
const seasonStartMonths = [2, 5, 8, 11]; // Mar, Jun, Sep, Dec (0-indexed)
const currentMonth = now.getMonth();
const dayOfMonth = now.getDate();
const isSeasonTransition = seasonStartMonths.includes(currentMonth) && dayOfMonth <= 21;
```

If `isSeasonTransition` and the home has a `climateZone` set:
- Get seasonal tasks for the current season + zone
- Add a "Seasonal" section to the email with the top 4 tasks (title + short description)
- If no zone set, skip the section

**Email format:** Same `sectionBlock` pattern. Title: "This season". Items show title + description (not the "why" — keep the email concise).

---

## No new tables. No migration.

The `climateZone` column already exists as `text` on the `homes` table. The settings UI change constrains input to valid USDA zones. All seasonal data is static in `@honeydew/core`.

The home profile is server-managed (not synced), so the settings update goes through the existing `updateHome` server action.

---

## Voice

- Dashboard section: "This season"
- Nudge: "Set your climate zone in settings to get seasonal maintenance tips."
- Digest section: "This season"
- Task format: declarative, specific. "Winterize outdoor faucets." Not "Don't forget to winterize!"
- Help link: "Find your zone →"

---

## Out of scope

- Map integration for auto-detecting zone from address
- User-dismissable seasonal tasks ("I already did this")
- Converting seasonal suggestions to maintenance items with one tap
- Per-home customization of the seasonal catalog
- Southern hemisphere season inversion
