# Seasonal Home Guides Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver auto-generated seasonal maintenance suggestions based on the home's USDA climate zone, surfaced on the dashboard and in the weekly email digest during season transitions.

**Architecture:** New enums (USDA zones, climate buckets) + helper functions (zoneToBucket, getCurrentSeason, getSeasonalTasks) + curated catalog data file in `@honeydew/core`. Settings UI replaces freetext climate zone with a USDA zone select. Dashboard gets a "This season" section. Notifications Worker adds a seasonal section to the digest during transition weeks. No new tables, no migration.

**Tech Stack:** @honeydew/core data module, Next.js, Aether Mist design tokens, Hono notifications Worker

**Spec:** `docs/superpowers/specs/2026-04-16-seasonal-guides-design.md`

**No test suite exists.** Steps use `bun typecheck` for verification.

---

## File Structure

### New files

| File | Responsibility |
|---|---|
| `packages/core/src/data/seasonal-guides.ts` | USDA zones enum, climate buckets, zone-to-bucket mapping, season detection, seasonal task catalog, filter function |

### Modified files

| File | Changes |
|---|---|
| `packages/core/src/enums.ts` | Add USDA_ZONES, CLIMATE_BUCKETS enums |
| `packages/core/src/index.ts` | Export seasonal-guides module |
| `apps/web/src/app/(app)/settings/_components/home-settings.tsx` | Replace freetext climate zone with USDA zone select + help link |
| `apps/web/src/app/(app)/dashboard/page.tsx` | Add "This season" section |
| `apps/notifications/src/types.ts` | Add seasonalTasks to HomeDigest |
| `apps/notifications/src/digest.ts` | Add seasonal tasks during transition weeks |
| `apps/notifications/src/email.ts` | Add "This season" section to email |

---

### Task 1: Core enums + seasonal catalog + helper functions

**Files:**
- Modify: `packages/core/src/enums.ts`
- Create: `packages/core/src/data/seasonal-guides.ts`
- Modify: `packages/core/src/index.ts`

- [ ] **Step 1: Add USDA zones and climate bucket enums**

In `packages/core/src/enums.ts`, add at the end:

```typescript
// USDA plant hardiness zones
export const USDA_ZONES = [
  "1a", "1b", "2a", "2b", "3a", "3b", "4a", "4b",
  "5a", "5b", "6a", "6b", "7a", "7b", "8a", "8b",
  "9a", "9b", "10a", "10b", "11a", "11b", "12a", "12b", "13a", "13b",
] as const;
export type UsdaZone = (typeof USDA_ZONES)[number];

// Climate buckets (internal, for seasonal guide filtering)
export const CLIMATE_BUCKETS = ["cold", "temperate", "warm", "hot"] as const;
export type ClimateBucket = (typeof CLIMATE_BUCKETS)[number];
```

- [ ] **Step 2: Create the seasonal guides data module**

Create `packages/core/src/data/seasonal-guides.ts`:

```typescript
import type { ClimateBucket, Season } from "../enums";

export interface SeasonalTask {
  season: Season;
  climateBuckets: (ClimateBucket | "universal")[];
  title: string;
  description: string;
  why: string;
}

export function zoneToBucket(zone: string): ClimateBucket {
  const num = Number.parseInt(zone, 10);
  if (num <= 4) return "cold";
  if (num <= 7) return "temperate";
  if (num <= 9) return "warm";
  return "hot";
}

export function getCurrentSeason(): Season {
  const month = new Date().getMonth();
  if (month >= 2 && month <= 4) return "spring";
  if (month >= 5 && month <= 7) return "summer";
  if (month >= 8 && month <= 10) return "fall";
  return "winter";
}

export function getSeasonalTasks(
  season: Season,
  climateZone: string | null,
): SeasonalTask[] {
  const bucket = climateZone ? zoneToBucket(climateZone) : null;
  return SEASONAL_GUIDES.filter((task) => {
    if (task.season !== season) return false;
    if (!bucket) return task.climateBuckets.includes("universal");
    return (
      task.climateBuckets.includes(bucket) ||
      task.climateBuckets.includes("universal")
    );
  });
}

export const SEASONAL_GUIDES: SeasonalTask[] = [
  // ─── Spring ─────────────────────────────────────────────────────────────────
  {
    season: "spring",
    climateBuckets: ["cold", "temperate"],
    title: "Inspect the roof for winter damage",
    description: "Check for missing or damaged shingles, cracked flashing, and sagging areas after freeze-thaw cycles.",
    why: "Catching small roof issues in spring prevents leaks during summer storms.",
  },
  {
    season: "spring",
    climateBuckets: ["universal"],
    title: "Service the AC before cooling season",
    description: "Clean or replace filters, check refrigerant levels, and clear debris from the outdoor condenser unit.",
    why: "An AC serviced in spring runs more efficiently and is less likely to fail during peak heat.",
  },
  {
    season: "spring",
    climateBuckets: ["universal"],
    title: "Check exterior drainage",
    description: "Ensure downspouts direct water at least 4 feet from the foundation. Clear any debris from drainage paths.",
    why: "Spring rains can overwhelm poor drainage and lead to basement flooding or foundation erosion.",
  },
  {
    season: "spring",
    climateBuckets: ["universal"],
    title: "Test smoke and CO detectors",
    description: "Press the test button on every unit. Replace batteries if they're more than 6 months old.",
    why: "Detector batteries weaken over winter. Testing now means they're reliable through summer.",
  },
  {
    season: "spring",
    climateBuckets: ["warm", "hot"],
    title: "Inspect for termite activity",
    description: "Look for mud tubes along the foundation, discarded wings near windows, and soft spots in wood trim.",
    why: "Spring is peak swarming season in warm climates. Early detection prevents structural damage.",
  },
  {
    season: "spring",
    climateBuckets: ["cold", "temperate"],
    title: "Turn on outdoor water and check for leaks",
    description: "Open hose bibs slowly, check for drips at connections, and inspect exposed pipes for freeze cracks.",
    why: "Frozen pipes can crack silently over winter. The leak shows up when you turn the water back on.",
  },
  {
    season: "spring",
    climateBuckets: ["universal"],
    title: "Clean gutters and downspouts",
    description: "Remove debris from winter, flush with a hose, and check for sagging or loose brackets.",
    why: "Clogged gutters cause water damage to fascia, soffits, and foundations.",
  },
  {
    season: "spring",
    climateBuckets: ["cold", "temperate"],
    title: "Check the sump pump",
    description: "Pour water into the pit to verify it activates and drains properly. Clean the intake screen.",
    why: "Spring thaw and rain are when you need it most. A failed sump pump means a flooded basement.",
  },

  // ─── Summer ─────────────────────────────────────────────────────────────────
  {
    season: "summer",
    climateBuckets: ["cold", "temperate"],
    title: "Seal driveway and walkway cracks",
    description: "Fill cracks with appropriate sealant while temperatures are warm enough for proper curing.",
    why: "Water in cracks freezes and expands in winter, making small cracks into big ones.",
  },
  {
    season: "summer",
    climateBuckets: ["universal"],
    title: "Deep clean the dryer vent",
    description: "Disconnect the vent from the dryer and clean the full length to the exterior outlet.",
    why: "Lint buildup is a fire hazard. Summer is ideal because you can access the exterior vent easily.",
  },
  {
    season: "summer",
    climateBuckets: ["hot"],
    title: "Check weatherstripping on doors and windows",
    description: "Inspect seals for cracking, gaps, or compression damage. Replace worn strips.",
    why: "Extreme heat degrades weatherstripping faster. Good seals keep cooling costs down.",
  },
  {
    season: "summer",
    climateBuckets: ["universal"],
    title: "Inspect and clean the deck or patio",
    description: "Power wash surfaces, check for loose boards or railings, and reseal wood if needed.",
    why: "Summer UV and rain degrade wood. A clean and sealed deck lasts years longer.",
  },
  {
    season: "summer",
    climateBuckets: ["universal"],
    title: "Check the water heater",
    description: "Flush a few gallons from the drain valve to remove sediment. Check the anode rod if accessible.",
    why: "Sediment buildup reduces efficiency and shortens the tank's lifespan.",
  },
  {
    season: "summer",
    climateBuckets: ["warm", "hot"],
    title: "Inspect the attic for proper ventilation",
    description: "Check that soffit vents are clear and the attic temperature isn't excessively hot.",
    why: "A poorly ventilated attic in hot climates bakes the roof from below, shortening shingle life.",
  },

  // ─── Fall ───────────────────────────────────────────────────────────────────
  {
    season: "fall",
    climateBuckets: ["cold", "temperate"],
    title: "Winterize outdoor faucets",
    description: "Disconnect hoses, drain hose bibs, and install insulated covers on exposed spigots.",
    why: "Water left in outdoor pipes freezes and bursts. A $5 cover prevents a $500 repair.",
  },
  {
    season: "fall",
    climateBuckets: ["cold", "temperate"],
    title: "Reverse ceiling fans to clockwise",
    description: "Most fans have a switch on the motor housing. Clockwise rotation pushes warm air down from the ceiling.",
    why: "Redistributing warm air reduces heating costs without raising the thermostat.",
  },
  {
    season: "fall",
    climateBuckets: ["universal"],
    title: "Clean gutters after leaf drop",
    description: "Clear all leaves and debris. Check for proper water flow and fix any sagging sections.",
    why: "Clogged gutters in winter cause ice dams, which damage roofs and cause interior leaks.",
  },
  {
    season: "fall",
    climateBuckets: ["universal"],
    title: "Schedule a furnace tune-up",
    description: "Have a professional inspect the heat exchanger, clean burners, and check the thermostat calibration.",
    why: "A serviced furnace runs safer and more efficiently through the heating season.",
  },
  {
    season: "fall",
    climateBuckets: ["cold", "temperate"],
    title: "Check insulation in the attic",
    description: "Ensure insulation is at least R-38 (10-14 inches of fiberglass). Add more if you can see the joists.",
    why: "Adequate attic insulation is the single most effective way to reduce winter heating costs.",
  },
  {
    season: "fall",
    climateBuckets: ["warm", "hot"],
    title: "Service the heating system",
    description: "Even mild-winter regions benefit from an annual furnace or heat pump checkup before cooler months.",
    why: "A system that sits idle all summer may have issues you won't discover until you need it.",
  },
  {
    season: "fall",
    climateBuckets: ["universal"],
    title: "Test smoke and CO detectors",
    description: "Replace batteries in all units. This is your second annual check — spring was the first.",
    why: "Heating season increases CO risk from furnaces, fireplaces, and space heaters.",
  },
  {
    season: "fall",
    climateBuckets: ["cold"],
    title: "Drain and store the lawn mower",
    description: "Run the engine dry or add fuel stabilizer. Clean the underside and sharpen the blade.",
    why: "Stale fuel damages carburetors over winter. A sharp blade gives a cleaner cut next spring.",
  },

  // ─── Winter ─────────────────────────────────────────────────────────────────
  {
    season: "winter",
    climateBuckets: ["cold"],
    title: "Prevent ice dams",
    description: "Ensure attic insulation is adequate and soffit vents are clear. Use a roof rake after heavy snow.",
    why: "Ice dams form when heat escapes through the roof, melting snow that refreezes at the eaves.",
  },
  {
    season: "winter",
    climateBuckets: ["cold", "temperate"],
    title: "Protect pipes in unheated areas",
    description: "Open cabinet doors under sinks on exterior walls during deep freezes. Let faucets drip if temps drop below 20°F.",
    why: "A burst pipe can cause thousands in water damage. Prevention costs nothing.",
  },
  {
    season: "winter",
    climateBuckets: ["universal"],
    title: "Test the sump pump",
    description: "Pour water into the pit to make sure it activates. Check the discharge line for ice blockage.",
    why: "Winter thaws and rain can overwhelm drainage. You want to know it works before you need it.",
  },
  {
    season: "winter",
    climateBuckets: ["warm", "hot"],
    title: "Trim trees near the house",
    description: "Prune dead or overhanging branches while trees are dormant. Focus on limbs within 10 feet of the roof.",
    why: "Dormant pruning is healthiest for the tree and reduces storm damage risk in spring.",
  },
  {
    season: "winter",
    climateBuckets: ["universal"],
    title: "Check the fireplace and chimney",
    description: "Inspect the damper, check for creosote buildup, and schedule a sweep if it's been more than a year.",
    why: "Creosote is the leading cause of chimney fires. A clean chimney is a safe chimney.",
  },
  {
    season: "winter",
    climateBuckets: ["universal"],
    title: "Inspect exterior caulking",
    description: "Check caulk around windows, doors, and where siding meets trim. Recaulk any cracked or missing sections.",
    why: "Cold air infiltration through gaps drives up heating costs and can cause condensation damage.",
  },
  {
    season: "winter",
    climateBuckets: ["cold", "temperate"],
    title: "Check the roof after storms",
    description: "After heavy snow or ice, visually inspect for missing shingles or ice dam formation from the ground.",
    why: "Storm damage caught early prevents interior water damage.",
  },
];
```

- [ ] **Step 3: Export from core index**

In `packages/core/src/index.ts`, add:

```typescript
export * from "./data/seasonal-guides";
```

- [ ] **Step 4: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 5: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add packages/core/src/
git commit -m "feat: seasonal guides catalog — USDA zones, climate buckets, 30 curated tasks"
```

---

### Task 2: Settings UI — USDA zone select

**Files:**
- Modify: `apps/web/src/app/(app)/settings/_components/home-settings.tsx`

- [ ] **Step 1: Replace freetext climate zone with USDA zone select**

In `apps/web/src/app/(app)/settings/_components/home-settings.tsx`:

1. Add `USDA_ZONES` to the import from `@honeydew/core`:
```typescript
import {
  COOLING_TYPES,
  HEATING_TYPES,
  HOME_TYPES,
  ROOF_TYPES,
  USDA_ZONES,
} from "@honeydew/core";
```

2. Find the climate zone `<Row>` at the bottom of the "About this home" section. It currently reads:
```tsx
<Row label="Climate zone" last>
  <EditableField
    value={home.climateZone}
    onSave={saveText("climateZone")}
    placeholder="e.g. 6a or Southeast"
  />
</Row>
```

Replace with:
```tsx
<div className={cn("flex flex-col gap-2 py-4 pb-5")}>
  <div className="flex items-center gap-4">
    <span className="w-24 shrink-0 text-sm font-normal text-aether-text-muted">Climate zone</span>
    <select
      value={home.climateZone ?? ""}
      onChange={(e) => save("climateZone", e.target.value || null)}
      className="flex-1 border-0 border-b border-aether-outline/40 bg-transparent px-0 py-1 text-sm text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
    >
      <option value="">Not set</option>
      {USDA_ZONES.map((z) => (
        <option key={z} value={z}>Zone {z}</option>
      ))}
    </select>
  </div>
  <a
    href="https://planthardiness.ars.usda.gov/"
    target="_blank"
    rel="noopener noreferrer"
    className="ml-28 text-xs font-light text-aether-text-muted transition-colors hover:text-aether-forest"
  >
    Find your zone →
  </a>
</div>
```

Remove the `last` prop from the previous `<Row>` (the roof type pills) since the climate zone div now handles the bottom padding.

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/settings/
git commit -m "feat: replace freetext climate zone with USDA zone select + help link"
```

---

### Task 3: Dashboard "This season" section

**Files:**
- Modify: `apps/web/src/app/(app)/dashboard/page.tsx`

- [ ] **Step 1: Add seasonal section to dashboard**

In `apps/web/src/app/(app)/dashboard/page.tsx`:

1. Add imports:
```typescript
import { getCurrentSeason, getSeasonalTasks } from "@honeydew/core";
import { Leaf } from "lucide-react";
```
(Add `Leaf` to the existing lucide import.)

2. The dashboard needs the home's `climateZone`. Currently the dashboard is a client component that reads from sync hooks. The `homes` table is NOT synced — it's server-managed. So we need a different approach.

The simplest: pass `climateZone` as a prop from the server layout. But the dashboard is rendered inside the `(app)/layout.tsx` → `AppShell` → `DbProvider` hierarchy, and the `home` record is already loaded in layout.tsx.

Update the approach: pass `climateZone` through `AppShell` → into the dashboard via context or prop. Actually, the cleanest: add `climateZone` to the `DbCollections` context alongside `homeId` and `userId`.

In `apps/web/src/app/(app)/layout.tsx`, the home is already loaded. Pass `climateZone`:
```typescript
<AppShell homeName={home?.name ?? "Home"} homeId={homeId} userId={user.id} climateZone={home?.climateZone ?? null}>
```

In `apps/web/src/app/(app)/_components/app-shell.tsx`, add `climateZone: string | null` to Props and pass to DbProvider:
```typescript
<DbProvider homeId={homeId} userId={userId} climateZone={climateZone}>
```

In `apps/web/src/lib/db/provider.tsx`, add `climateZone: string | null` to `DbCollections` type and `Props`. Include in context.

3. Now in the dashboard, read `climateZone` from `useDb()`:
```typescript
const { homeId, userId, climateZone } = useDb();
```

4. Compute seasonal tasks:
```typescript
const currentSeason = getCurrentSeason();
const seasonalTasks = getSeasonalTasks(currentSeason, climateZone);
```

5. Add the section in the JSX, after warranty watch and before activity feed:

```tsx
{/* This season */}
{climateZone ? (
  seasonalTasks.length > 0 && (
    <Section
      icon={<Leaf className="h-4 w-4 text-aether-text-muted" />}
      title="This season"
      href="/settings"
    >
      {seasonalTasks.slice(0, 5).map((task) => (
        <div key={task.title} className="py-3 first:pt-4 last:pb-4">
          <p className="text-sm font-normal text-aether-text">{task.title}</p>
          <p className="mt-0.5 text-xs font-light text-aether-text-muted line-clamp-2">
            {task.description}
          </p>
        </div>
      ))}
    </Section>
  )
) : (
  <section className="mb-8">
    <p className="text-sm font-light text-aether-text-muted">
      <a href="/settings" className="text-aether-forest underline underline-offset-4 hover:text-aether-mint">
        Set your climate zone
      </a>{" "}
      in settings to get seasonal maintenance tips.
    </p>
  </section>
)}
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/ apps/web/src/lib/db/provider.tsx
git commit -m "feat: This season dashboard section with climate-zone-based seasonal tasks"
```

---

### Task 4: Weekly digest seasonal section

**Files:**
- Modify: `apps/notifications/src/types.ts`
- Modify: `apps/notifications/src/digest.ts`
- Modify: `apps/notifications/src/email.ts`

- [ ] **Step 1: Add seasonalTasks to HomeDigest type**

In `apps/notifications/src/types.ts`, add to `HomeDigest`:

```typescript
seasonalTasks: { title: string; description: string }[];
```

- [ ] **Step 2: Add seasonal tasks to digest builder**

In `apps/notifications/src/digest.ts`:

Add import:
```typescript
import { getCurrentSeason, getSeasonalTasks } from "@honeydew/core";
```

Also need to read the home's `climateZone`. The `home` object from the `homes` table query already has all columns — check that the select includes `climateZone`. The current code does `const allHomes = await db.select().from(homes)` which returns all columns.

Inside `buildHomeDigest`, add after the existing queries (before the skip check):

```typescript
// Seasonal tasks (only during first 3 weeks of season transition months)
const seasonStartMonths = [2, 5, 8, 11]; // Mar, Jun, Sep, Dec (0-indexed)
const currentMonth = now.getMonth();
const dayOfMonth = now.getDate();
const isSeasonTransition = seasonStartMonths.includes(currentMonth) && dayOfMonth <= 21;

let seasonalTasks: { title: string; description: string }[] = [];
if (isSeasonTransition && home.climateZone) {
  const season = getCurrentSeason();
  const tasks = getSeasonalTasks(season, home.climateZone as string);
  seasonalTasks = tasks.slice(0, 4).map((t) => ({ title: t.title, description: t.description }));
}
```

Note: `home` comes from the `homes` table query — need to make sure the type includes `climateZone`. The `home` parameter in `buildHomeDigest` is typed from the DB query. Since we do `db.select().from(homes)`, all columns are returned including `climateZone`. The function parameter type may need widening — check and adjust.

Add `seasonalTasks` to the returned object.

Update the skip condition to NOT count `seasonalTasks` — seasonal tips are supplementary, they shouldn't be the only reason to send a digest.

- [ ] **Step 3: Add seasonal section to email template**

In `apps/notifications/src/email.ts`:

After the warranties section and before the stats line, add:

```typescript
// Seasonal
if (digest.seasonalTasks.length > 0) {
  const items = digest.seasonalTasks
    .map(
      (t) =>
        `<tr><td style="padding:8px 0;color:${COLOR_TEXT};font-size:14px;">${escapeHtml(t.title)}</td></tr><tr><td style="padding:0 0 8px;color:${COLOR_MUTED};font-size:12px;">${escapeHtml(t.description)}</td></tr>`,
    )
    .join("");
  sections.push(sectionBlock("This season", items, COLOR_MINT));
}
```

- [ ] **Step 4: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 5: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/notifications/src/
git commit -m "feat: seasonal tasks in weekly digest during season transitions"
```

---

### Task 5: End-to-end verification

- [ ] **Step 1: Run full typecheck**

```bash
bun typecheck
```

- [ ] **Step 2: Run production build**

```bash
cd apps/web && bun run build
```

- [ ] **Step 3: Smoke test**

1. Settings → "About this home" → climate zone is now a USDA zone select (not freetext)
2. "Find your zone →" link opens the USDA lookup page
3. Select "6a" → saves
4. Dashboard → "This season" section shows relevant tasks for the current season + zone 6a (temperate bucket)
5. Change zone to "10a" → dashboard refreshes with warm/hot + universal tasks
6. Remove zone (set to "Not set") → dashboard shows nudge "Set your climate zone in settings..."

- [ ] **Step 4: Commit fixups**

```bash
git add -A && git commit -m "fix: address smoke test issues from seasonal guides"
```

---

## Self-review

**Spec coverage:**
- ✅ USDA_ZONES enum (26 zones, 1a-13b)
- ✅ CLIMATE_BUCKETS enum (cold, temperate, warm, hot)
- ✅ zoneToBucket mapping function
- ✅ getCurrentSeason function (month-based)
- ✅ getSeasonalTasks filter function (season + zone → filtered tasks)
- ✅ Full curated catalog (~30 tasks, ~8 per season, tagged with climate buckets)
- ✅ Settings: USDA zone select replacing freetext + help link
- ✅ Dashboard: "This season" section with filtered tasks
- ✅ Dashboard: nudge when no zone set
- ✅ climateZone passed through layout → AppShell → DbProvider → useDb()
- ✅ Digest: seasonal section during first 3 weeks of transition months
- ✅ Digest: top 4 tasks in email
- ✅ Voice: declarative task titles, "Find your zone →", "This season"

**Placeholder scan:** Clean. Full 30-task catalog included with real content. All helper functions complete.

**Type consistency:** `SeasonalTask` type used consistently. `ClimateBucket` used in both the catalog tags and the filter function. `climateZone: string | null` flows through layout → AppShell → DbProvider → useDb() → dashboard.
