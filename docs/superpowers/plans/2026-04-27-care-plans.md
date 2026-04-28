# Care Plans Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Care Plans — curated + user-created multi-step care programs that emit unified `maintenanceItems` linked to plants/contractors/inventory via junction tables. Replace `plantCareSchedules` with the unified model.

**Architecture:** New `care_plans` / `care_plan_steps` / `care_plan_step_materials` tables for user-created templates. Presets live in a typed static module in `@honeydew/core` (no DB rows). Installation tracking via `home_care_plan_installations` (references either `planId` or `presetSlug`). Each install creates `maintenanceItems` rows linked to plants via the new `maintenance_item_plants` junction. Plant-specific schedules are removed; everything recurring lives in `maintenanceItems`.

**Tech Stack:** Drizzle ORM (D1/SQLite), Hono OpenAPI on Cloudflare Workers, Next.js App Router, TanStack Query, shadcn/ui, Tailwind v4, Better Auth.

**Spec:** [`docs/superpowers/specs/2026-04-27-care-plans-design.md`](../specs/2026-04-27-care-plans-design.md)

---

## File structure

### New files

```
packages/db/src/schema/care-plans.ts                       — schema for plan/step/material/installation/junction
packages/core/src/types/care-plans.ts                      — runtime types
packages/core/src/data/care-plan-presets.ts                — typed CARE_PLAN_PRESETS array + helpers
apps/api/src/routes/care-plans.ts                          — Hono OpenAPI routes
apps/web/src/lib/hooks/care-plans.ts                       — TanStack Query hooks
apps/web/src/app/(app)/care-plans/page.tsx                 — list view
apps/web/src/app/(app)/care-plans/_components/             — shared components
apps/web/src/app/(app)/care-plans/browse/page.tsx          — preset catalog
apps/web/src/app/(app)/care-plans/browse/[slug]/page.tsx   — preset install page
apps/web/src/app/(app)/care-plans/new/page.tsx             — custom plan creation
apps/web/src/app/(app)/care-plans/[installationId]/page.tsx — installation detail
apps/web/src/app/(app)/care-plans/plan/[planId]/edit/page.tsx — custom plan edit
apps/web/src/app/(app)/care-plans/plan/[planId]/install/page.tsx — custom plan install
```

### Modified files

```
packages/db/src/schema/plants.ts        — drop plantCareSchedules + plantCareCompletions
packages/db/src/schema/maintenance.ts   — add columns: category, assignedTo, contractorId, installationId
packages/db/src/schema/index.ts         — export new tables
packages/core/src/index.ts              — export new types/data
apps/api/src/routes/plants.ts           — remove care schedule routes; add plant-linked items endpoint; rewrite overdue summary
apps/api/src/routes/maintenance.ts      — surface new fields in responses
apps/api/src/index.ts                   — mount care-plans router
apps/web/src/lib/hooks/plants.ts        — drop schedule hooks; add usePlantMaintenanceItems
apps/web/src/lib/hooks/maintenance.ts   — surface new fields
apps/web/src/components/<sidebar>.tsx   — add Care Plans entry
apps/web/src/app/(app)/plants/_components/plant-detail-sheet.tsx — read items via junction
```

---

## Phase 1 — Schema cutover (single Drizzle migration)

### Task 1: Update `maintenance_items` schema with new columns

**Files:**
- Modify: `packages/db/src/schema/maintenance.ts`

- [ ] **Step 1: Replace the `maintenanceItems` table definition**

Add these fields to the existing definition (in this exact order, after `nextDueAt`):
- `category: text("category")` — operation type, free-form
- `assignedTo: text("assigned_to")` — Better Auth user ID
- `contractorId: text("contractor_id").references(() => contractors.id, { onDelete: "set null" })`
- `installationId: text("installation_id")` — soft FK; constraint not enforced (see Task 5)

Keep `inventoryItemId`, the timestamps, and the existing relations exports intact.

- [ ] **Step 2: Verify**

`cd packages/db && bunx tsc --noEmit` — expect no errors.

### Task 2: Create `care-plans` schema file

**Files:**
- Create: `packages/db/src/schema/care-plans.ts`

- [ ] **Step 1: Define the tables**

Create the file exporting these Drizzle tables (mirror the column definitions in the spec data model section):

- `carePlans` — `id`, `name`, `description`, `category` (NOT NULL), `applicableZonesMin`, `applicableZonesMax`, `isPreset` (boolean default false), `presetSlug` (unique), `homeId` (FK homes, cascade), `createdById`, `createdAt`, `updatedAt`
- `carePlanSteps` — `id`, `planId` (FK carePlans, cascade), `order` (int), `title`, `description`, `intervalType` (enum days/weeks/months/seasonal), `intervalValue`, `season` (enum), `estimatedMinutes`, `notes`, `needsPlant` (boolean default false), `category`, `createdAt`
- `carePlanStepMaterials` — `id`, `stepId` (FK carePlanSteps, cascade), `name`, `brand`, `quantity` (int), `unit`, `notes`, `purchaseLink`, `inventoryItemId` (FK inventoryItems, set null)
- `homeCarePlanInstallations` — `id`, `homeId` (FK homes, cascade), `planId` (FK carePlans, set null), `presetSlug`, `installedAt`, `installedById`, `defaultPlantId` (FK plants, set null), `defaultContractorId` (FK contractors, set null), `notes`
- `maintenanceItemPlants` — `id`, `itemId` (FK maintenanceItems, cascade), `plantId` (FK plants, cascade), `homeId` (FK homes, cascade), `createdAt`, with `uniqueIndex("maintenance_item_plants_uidx").on(itemId, plantId)`

Mirror the patterns from `packages/db/src/schema/plants.ts` (especially the `plantTasks` junction with its uniqueIndex) and `packages/db/src/schema/maintenance.ts`. All UUIDs use `crypto.randomUUID()`. All timestamps use `{ mode: "timestamp" }`.

- [ ] **Step 2: Define relations**

Export `carePlansRelations`, `carePlanStepsRelations`, `carePlanStepMaterialsRelations`, `homeCarePlanInstallationsRelations`, `maintenanceItemPlantsRelations`. Mirror the existing relations style from `plants.ts`.

`homeCarePlanInstallationsRelations` should expose: `home`, `plan`, `defaultPlant`, `defaultContractor`, plus `items: many(maintenanceItems)` keyed on `installationId`.

- [ ] **Step 3: Verify**

`cd packages/db && bunx tsc --noEmit` — expect no errors.

### Task 3: Drop `plantCareSchedules` and `plantCareCompletions`

**Files:**
- Modify: `packages/db/src/schema/plants.ts`

- [ ] **Step 1: Remove the two table definitions and their relations**

Delete `plantCareSchedules`, `plantCareCompletions`, and their `Relations` exports. Update `plantsRelations` to remove the `careSchedules` line. Keep `plants`, `plantTasks`, `harvests`, and their relations as-is.

- [ ] **Step 2: Verify**

`cd packages/db && bunx tsc --noEmit` — expect no errors.

### Task 4: Update schema barrel exports

**Files:**
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 1: Add the new module export**

Append: `export * from "./care-plans";`

- [ ] **Step 2: Verify**

`cd packages/db && bunx tsc --noEmit` — expect no errors.

### Task 5: Generate, inspect, apply migration

- [ ] **Step 1: Generate the migration**

```bash
cd packages/db && bun db:generate
```

A new SQL file appears in `packages/db/migrations/`.

- [ ] **Step 2: Inspect the SQL**

Confirm the file contains: 5 `CREATE TABLE` statements (`care_plans`, `care_plan_steps`, `care_plan_step_materials`, `home_care_plan_installations`, `maintenance_item_plants`); 4 `ALTER TABLE maintenance_items ADD COLUMN` statements; `DROP TABLE plant_care_completions;`; `DROP TABLE plant_care_schedules;`.

If multiple migration files were generated, that's fine — keep them in order.

- [ ] **Step 3: Add a soft-FK comment for `installation_id`**

Above the `ALTER TABLE maintenance_items ADD COLUMN installation_id TEXT;` line add a comment:
```sql
-- installation_id soft references home_care_plan_installations(id);
-- D1 does not enforce FK constraints on ALTER TABLE ADD COLUMN.
```

- [ ] **Step 4: Apply locally**

```bash
cd apps/api && bunx wrangler d1 migrations apply honeydew-db --local
```

- [ ] **Step 5: Verify tables**

```bash
cd apps/api && bunx wrangler d1 execute honeydew-db --local --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
```

Expect: includes the 5 new tables; does NOT include `plant_care_schedules` or `plant_care_completions`.

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/schema/ packages/db/migrations/
git commit -m "feat(db): care plans schema; drop plant care schedules"
```

---

## Phase 2 — Core types & preset catalog

### Task 6: Add care plan runtime types

**Files:**
- Create: `packages/core/src/types/care-plans.ts`
- Modify: `packages/core/src/index.ts`

- [ ] **Step 1: Author the types file**

Define and export: `IntervalType` (`"days" | "weeks" | "months" | "seasonal"`), `Season` (`"spring" | "summer" | "fall" | "winter"`), and interfaces `CarePlan`, `CarePlanStep`, `CarePlanStepMaterial`, `HomeCarePlanInstallation`, `MaintenanceItemPlant`. Each interface mirrors the DB columns; nullable columns become `T | null`; timestamps are `string` (ISO).

- [ ] **Step 2: Wire export**

In `packages/core/src/index.ts` add: `export * from "./types/care-plans";`

- [ ] **Step 3: Verify**

`cd packages/core && bunx tsc --noEmit` — expect no errors.

### Task 7: Author the preset catalog

**Files:**
- Create: `packages/core/src/data/care-plan-presets.ts`
- Modify: `packages/core/src/index.ts`

- [ ] **Step 1: Define the preset types**

```ts
import type { IntervalType, Season } from "../types/care-plans";

export interface CarePlanPresetMaterial {
  name: string;
  brand?: string;
  quantity?: number;
  unit?: string;
  notes?: string;
}

export interface CarePlanPresetStep {
  order: number;
  title: string;
  description: string;
  intervalType: IntervalType;
  intervalValue: number;
  season?: Season;
  estimatedMinutes?: number;
  needsPlant: boolean;
  category?: string;
  materials?: CarePlanPresetMaterial[];
}

export interface CarePlanPreset {
  slug: string;
  name: string;
  description: string;
  category: string;
  applicableZonesMin?: number;
  applicableZonesMax?: number;
  steps: CarePlanPresetStep[];
}
```

- [ ] **Step 2: Author the 8 launch presets**

Build `export const CARE_PLAN_PRESETS: CarePlanPreset[]` with these entries. Each step has `order` starting at 1, descriptive `title`, multi-sentence `description`, plant-needing flag, and seasonal cadence where applicable. Reference manufacturer/extension guidance for accuracy:

1. **`scotts-4-step-lawn`** — name "Scotts 4-Step Lawn Program", category `"lawn"`, zones 3–8. Four steps: Crabgrass Preventer + Lawn Food (spring, needsPlant, category `"fertilize"`, material "Scotts Turf Builder Halts Crabgrass Preventer with Lawn Food"); Weed & Feed (spring, needsPlant, fertilize); SummerGuard (summer, needsPlant, fertilize); WinterGuard (fall, needsPlant, fertilize). All seasonal/intervalValue 1.

2. **`cool-season-lawn-northern`** — Northern States cool-season grasses, category `"lawn"`, zones 3–6. Six steps: spring fertilizer (needsPlant, fertilize), pre-emergent crabgrass control (spring, needsPlant, fertilize), late-summer/early-fall fertilizer (fall, needsPlant, fertilize), core aeration alternate years (fall, needsPlant, category `"aerate"`, intervalValue 2), overseeding alternate years (fall, needsPlant, category `"other"`, intervalValue 2), late-fall winterizer (fall, needsPlant, fertilize).

3. **`warm-season-lawn-southern`** — Southern States warm-season grasses, category `"lawn"`, zones 7–11. Four steps: spring greenup fertilizer, summer feeding, late-summer feeding (all summer/needsPlant/fertilize), pre-winter potassium boost (fall, needsPlant, fertilize).

4. **`pool-open-close`** — category `"pool"`, no zone limits. Two steps: Spring pool opening (spring, needsPlant false, category `"service"`, ~240 min); Fall pool closing/winterization (fall, same shape).

5. **`furnace-hvac-seasonal`** — category `"hvac"`, no zone limits. Three steps: Replace HVAC filter (intervalType months, intervalValue 2, no season, needsPlant false, category `"hvac"`, ~10 min); Spring AC tune-up (seasonal spring, needsPlant false, service, ~90 min); Fall furnace tune-up (seasonal fall, service, ~90 min).

6. **`sprinkler-spring-fall`** — category `"lawn"`, zones 3–8. Two steps: Spring de-winterization (spring, needsPlant false, service, ~90 min); Fall winterization (fall, same).

7. **`vegetable-garden-annual`** — category `"garden_bed"`, no zone limits. Five steps: Spring soil prep & amendment (needsPlant, other), Plant warm-season crops (spring, needsPlant, other), Apply summer mulch (summer, needsPlant, other), Mid-season feeding (summer, needsPlant, fertilize), Fall cleanup & cover crop (fall, needsPlant, other).

8. **`gutter-cleaning-seasonal`** — category `"exterior"`, no zone limits. Two steps: Spring gutter clean & inspection (needsPlant false, category `"exterior"`, ~90 min); Fall gutter clean post-leaf-drop (same).

Each step's `description` must be 1–2 plain-English sentences a homeowner can act on (not just a label).

- [ ] **Step 3: Add helper functions**

```ts
export function getPresetBySlug(slug: string): CarePlanPreset | undefined {
  return CARE_PLAN_PRESETS.find((p) => p.slug === slug);
}

export function listPresets(filter?: { category?: string; zone?: number }): CarePlanPreset[] {
  return CARE_PLAN_PRESETS.filter((p) => {
    if (filter?.category && p.category !== filter.category) return false;
    if (filter?.zone !== undefined) {
      if (p.applicableZonesMin !== undefined && filter.zone < p.applicableZonesMin) return false;
      if (p.applicableZonesMax !== undefined && filter.zone > p.applicableZonesMax) return false;
    }
    return true;
  });
}
```

- [ ] **Step 4: Wire export**

In `packages/core/src/index.ts` add: `export * from "./data/care-plan-presets";`

- [ ] **Step 5: Verify**

`cd packages/core && bunx tsc --noEmit` — expect no errors.

- [ ] **Step 6: Commit**

```bash
git add packages/core/
git commit -m "feat(core): care plan types and 8 launch presets"
```

---

## Phase 3 — Refactor existing plant care code paths

### Task 8: Remove plant care schedule routes

**Files:**
- Modify: `apps/api/src/routes/plants.ts`

- [ ] **Step 1: Identify and remove**

Delete from the file:
- `CareTypeEnum`, `CareScheduleSchema`, and any related Zod schemas referencing care schedules
- All route handlers under paths matching `/care-schedules` or `/completions` (for plant care)
- Imports of `plantCareSchedules` and `plantCareCompletions` from `@honeydew/db`

Keep `IntervalTypeEnum`, `SeasonEnum`, `UnitEnum`, harvest endpoints, and the rest of the plant CRUD.

- [ ] **Step 2: Verify**

`cd apps/api && bunx tsc --noEmit` — expect no errors.

### Task 9: Remove care-schedule hooks

**Files:**
- Modify: `apps/web/src/lib/hooks/plants.ts`

- [ ] **Step 1: Delete**

Remove: `usePlantSchedules`, `useCreatePlantSchedule`, `useUpdatePlantSchedule`, `useDeletePlantSchedule`, `useCompletePlantSchedule`, the `plantSchedulesKey` query key, and any imports of `PlantCareSchedule` from `@honeydew/core`.

Keep: `usePlantsOverdueSummary` (the API endpoint will be rewritten in Task 18 to query through the junction).

- [ ] **Step 2: Verify**

`cd apps/web && bunx tsc --noEmit` — expect errors in components that referenced these hooks. Note them for Task 10.

### Task 10: Stub out the plant detail "care" section

**Files:**
- Modify: `apps/web/src/app/(app)/plants/_components/plant-detail-sheet.tsx`

- [ ] **Step 1: Replace the broken section with a placeholder**

Find the section of the component that previously rendered `usePlantSchedules` data. Replace it with:

```tsx
{/* Care tasks rendered via maintenance_item_plants junction once Care Plans is wired (Task 28) */}
<div className="text-sm text-muted-foreground">
  Care tasks for this plant will appear here once Care Plans is wired up.
</div>
```

Remove imports of deleted hooks and `PlantCareSchedule` from this file.

- [ ] **Step 2: Verify**

`cd apps/web && bunx tsc --noEmit` — expect no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/routes/plants.ts apps/web/src/lib/hooks/plants.ts apps/web/src/app/\(app\)/plants/_components/plant-detail-sheet.tsx
git commit -m "refactor: remove plant care schedule paths ahead of care plans"
```

---

## Phase 4 — Backend: care-plans router

The router file `apps/api/src/routes/care-plans.ts` is created in Task 11 and grows across the next several tasks. Mirror the patterns in `apps/api/src/routes/plants.ts`: `OpenAPIHono<AppEnv>`, `homeMiddleware` on the path prefix, `getDb(c.env)`, `ser`/`serMany` for response shaping, `notFound(c, "...")` for 404s, `c.get("userId")` for the authenticated user.

### Task 11: Router skeleton + mount

**Files:**
- Create: `apps/api/src/routes/care-plans.ts`
- Modify: `apps/api/src/index.ts`

- [ ] **Step 1: Author the skeleton**

Imports to include: `CARE_PLAN_PRESETS`, `getPresetBySlug`, `listPresets`, `type CarePlanPreset` from `@honeydew/core`; `* as schema` from `@honeydew/db`; `createRoute`, `OpenAPIHono`, `z` from `@hono/zod-openapi`; `and`, `desc`, `eq`, `getTableColumns`, `inArray`, `lt` from `drizzle-orm`; `getDb`, `ser`, `serMany` from `../lib/db`; `notFound` from `../lib/errors`; `homeMiddleware` from `../middleware/home`; `type AppEnv` from `../types`.

Mount middleware on `/v1/homes/:homeId/care-plans` and `/v1/homes/:homeId/care-plans/*`.

Define common Zod enums: `IntervalTypeEnum = z.enum(["days", "weeks", "months", "seasonal"])`, `SeasonEnum = z.enum(["spring", "summer", "fall", "winter"])`.

`export default router;`

- [ ] **Step 2: Mount in `apps/api/src/index.ts`**

Mirror existing `app.route("/", plantsRouter)` pattern. Import as `carePlansRouter` and add `app.route("/", carePlansRouter)`.

- [ ] **Step 3: Verify**

`cd apps/api && bunx tsc --noEmit` — expect no errors.

### Task 12: Installations list + detail endpoints

**Files:**
- Modify: `apps/api/src/routes/care-plans.ts`

- [ ] **Step 1: Define `InstallationSchema` Zod object**

Mirror the `HomeCarePlanInstallation` interface — all fields, `nullable` where the column is. `.openapi("CarePlanInstallation")`.

- [ ] **Step 2: GET `/v1/homes/{homeId}/care-plans/installations`**

Returns array of installations for the home, ordered by `desc(installedAt)`.

- [ ] **Step 3: GET `/v1/homes/{homeId}/care-plans/installations/{installationId}`**

Returns the installation augmented with:
- `presetData`: `CarePlanPreset | null` — resolved via `getPresetBySlug(installation.presetSlug)` if `presetSlug` set
- `customPlan`: `{ plan, steps, materials } | null` — fetched only when `installation.planId` is set; steps ordered by `order`; materials fetched with `inArray(carePlanStepMaterials.stepId, stepIds)` when stepIds is non-empty
- `generatedItems`: `maintenanceItems[]` filtered by `installationId`, ordered by `nextDueAt`

Use `ser`/`serMany` to coerce timestamps to ISO strings. Return 404 if not found.

- [ ] **Step 4: Verify**

`cd apps/api && bunx tsc --noEmit` — expect no errors.

### Task 13: Custom plan CRUD

**Files:**
- Modify: `apps/api/src/routes/care-plans.ts`

- [ ] **Step 1: Schemas**

Define `CarePlanSchema` (mirror `CarePlan` interface), `CreateCarePlanSchema` (`name` required min 1 max 200, `description` 0–5000 nullish, `category` required min 1 max 50, `applicableZonesMin`/`Max` int 1–13 nullish using the existing nullish-to-undefined transform pattern from `plants.ts`), and `UpdateCarePlanSchema = CreateCarePlanSchema.partial()`.

- [ ] **Step 2: Add five endpoints**

- `GET /v1/homes/{homeId}/care-plans/custom` — list custom plans (`isPreset = false`, `homeId = homeId`), order by `desc(createdAt)`
- `POST /v1/homes/{homeId}/care-plans/custom` — insert with `homeId`, `isPreset: false`, `createdById = c.get("userId")`. Return 201 + the row.
- `GET /v1/homes/{homeId}/care-plans/custom/{planId}` — verify ownership; return `{ plan, steps (ordered), materials }`. 404 if missing.
- `PATCH /v1/homes/{homeId}/care-plans/custom/{planId}` — update by `(id, homeId)`. 404 if zero rows updated.
- `DELETE /v1/homes/{homeId}/care-plans/custom/{planId}` — block with 409 `{ error: "Plan has active installations." }` if any `homeCarePlanInstallations.planId` row exists; otherwise delete and return 204.

Each route follows the exact handler structure used in `plants.ts`.

- [ ] **Step 3: Verify**

`cd apps/api && bunx tsc --noEmit` — expect no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/api/
git commit -m "feat(api): care plan custom CRUD endpoints"
```

### Task 14: Step CRUD + reorder

**Files:**
- Modify: `apps/api/src/routes/care-plans.ts`

- [ ] **Step 1: Schemas**

`CarePlanStepSchema` (mirror `CarePlanStep`); `CreateCarePlanStepSchema` (`order` int min 0, `title` required, `description` nullish, `intervalType` enum required, `intervalValue` int min 1, `season` enum nullish, `estimatedMinutes` int min 1 nullish, `notes` nullish, `needsPlant` bool default false, `category` nullish); `UpdateCarePlanStepSchema = CreateCarePlanStepSchema.partial()`; `ReorderStepsSchema = z.object({ orderedIds: z.array(z.string()).min(1) })`.

- [ ] **Step 2: Add four endpoints (under `/.../custom/{planId}/steps`)**

- `POST /` — verify plan ownership (planId + homeId match), then insert step with `planId`. 201.
- `PATCH /{stepId}` — verify plan ownership, update by `(stepId, planId)`. 404 if not found.
- `DELETE /{stepId}` — same ownership check. 204.
- `POST /reorder` — for each id in `orderedIds`, set `order = index`. 204.

- [ ] **Step 3: Verify**

`cd apps/api && bunx tsc --noEmit` — expect no errors.

### Task 15: Material CRUD

**Files:**
- Modify: `apps/api/src/routes/care-plans.ts`

- [ ] **Step 1: Schemas**

`MaterialSchema` (mirror `CarePlanStepMaterial`); `CreateMaterialSchema` (`name` required min 1 max 200, others nullish: `brand` max 200, `quantity` int min 0, `unit` max 50, `notes` max 2000, `purchaseLink` URL max 500, `inventoryItemId` string); `UpdateMaterialSchema = CreateMaterialSchema.partial()`.

- [ ] **Step 2: Add three endpoints (under `/.../custom/{planId}/steps/{stepId}/materials`)**

- `POST /` — verify plan AND step ownership chain (plan.homeId match, step.planId match). 201 with material.
- `PATCH /{materialId}` — same ownership check. 200.
- `DELETE /{materialId}` — same. 204.

- [ ] **Step 3: Verify**

`cd apps/api && bunx tsc --noEmit` — expect no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/routes/care-plans.ts apps/api/src/index.ts
git commit -m "feat(api): step + material CRUD for custom care plans"
```

### Task 16: Install / uninstall endpoints

This is the heart of the feature.

**Files:**
- Modify: `apps/api/src/routes/care-plans.ts`

- [ ] **Step 1: Add a `computeNextDueAt` helper**

Pure function at top of file (after imports):

```ts
function computeNextDueAt(
  intervalType: "days" | "weeks" | "months" | "seasonal",
  intervalValue: number,
  season: "spring" | "summer" | "fall" | "winter" | null | undefined,
  now: Date = new Date(),
): Date {
  if (intervalType === "seasonal" && season) {
    const year = now.getUTCFullYear();
    const seasonStart: Record<string, Date> = {
      spring: new Date(Date.UTC(year, 2, 20)),
      summer: new Date(Date.UTC(year, 5, 21)),
      fall: new Date(Date.UTC(year, 8, 22)),
      winter: new Date(Date.UTC(year, 11, 21)),
    };
    let target = seasonStart[season];
    if (target.getTime() < now.getTime()) {
      target = new Date(Date.UTC(year + 1, target.getUTCMonth(), target.getUTCDate()));
    }
    return target;
  }
  const ms = (() => {
    switch (intervalType) {
      case "days":
        return intervalValue * 24 * 60 * 60 * 1000;
      case "weeks":
        return intervalValue * 7 * 24 * 60 * 60 * 1000;
      case "months":
        return intervalValue * 30 * 24 * 60 * 60 * 1000;
      default:
        return 0;
    }
  })();
  return new Date(now.getTime() + ms);
}
```

- [ ] **Step 2: POST `/v1/homes/{homeId}/care-plans/install-preset`**

Body: `{ slug, defaultPlantId?, defaultContractorId?, notes? }`.

Logic:
1. Look up `getPresetBySlug(slug)`; 404 if missing.
2. Compute `needsPlantSomewhere = preset.steps.some(s => s.needsPlant)`. If true and no `defaultPlantId`, return 400 `{ error: "This plan has plant-needing steps; defaultPlantId is required." }`.
3. Insert `homeCarePlanInstallations` row with `presetSlug = preset.slug`, `planId = null`, `installedById = c.get("userId")`, defaults from body.
4. For each `step` of `preset.steps`:
   - Insert `maintenanceItems` row: `homeId`, `title = step.title`, `description = step.description`, `category = step.category ?? null`, `intervalType`, `intervalValue`, `season = step.season ?? null`, `nextDueAt = computeNextDueAt(...)`, `assignedTo = userId`, `contractorId = body.defaultContractorId ?? null`, `installationId = installation.id`.
   - If `step.needsPlant && body.defaultPlantId`: insert `maintenanceItemPlants` with `(itemId, plantId, homeId)`.
5. Return 201 with the installation.

- [ ] **Step 3: POST `/v1/homes/{homeId}/care-plans/install-custom`**

Body: `{ planId, defaultPlantId?, defaultContractorId?, notes? }`.

Logic:
1. Verify plan ownership (`planId, homeId` match); 404 if missing.
2. Fetch `carePlanSteps` ordered by `order`.
3. Same `needsPlant` precondition check.
4. Insert installation with `planId = plan.id`, `presetSlug = null`.
5. Same loop over steps creating `maintenanceItems` + junction rows.

- [ ] **Step 4: DELETE `/v1/homes/{homeId}/care-plans/installations/{installationId}`**

Logic:
1. Delete `maintenanceItems` where `installationId, homeId` match — junction rows cascade with the item.
2. Delete the installation row by `(id, homeId)`. 404 if missing.
3. Return 204.

- [ ] **Step 5: Verify**

`cd apps/api && bunx tsc --noEmit` — expect no errors.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/routes/care-plans.ts
git commit -m "feat(api): install/uninstall care plans"
```

### Task 17: Plant-linked maintenance items + overdue rewrite

**Files:**
- Modify: `apps/api/src/routes/plants.ts`

- [ ] **Step 1: Add GET `/v1/homes/{homeId}/plants/{plantId}/maintenance-items`**

Returns the `maintenanceItems` joined to `maintenanceItemPlants` where `plantId` matches and `homeId` matches the path param. Use `db.select(getTableColumns(schema.maintenanceItems)).from(maintenanceItems).innerJoin(maintenanceItemPlants, eq(...)).where(and(eq(...homeId), eq(...plantId)))`. Order by `nextDueAt`.

Define `PlantMaintenanceItemSchema` mirroring the `maintenanceItems` shape with the new fields (`category`, `assignedTo`, `contractorId`, `installationId`).

- [ ] **Step 2: Rewrite the overdue summary handler**

Find the existing `/v1/homes/:homeId/plants/overdue-summary` route. Replace its query to use `selectDistinct({ plantId: maintenanceItemPlants.plantId }).from(maintenanceItemPlants).innerJoin(maintenanceItems).where(and(eq(homeId), lt(nextDueAt, new Date())))`.

Add `lt` to the `drizzle-orm` import line.

- [ ] **Step 3: Verify**

`cd apps/api && bunx tsc --noEmit` — expect no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/routes/plants.ts
git commit -m "feat(api): plant-linked maintenance items + junction-based overdue"
```

---

## Phase 5 — Web hooks

### Task 18: Create care-plans hooks

**Files:**
- Create: `apps/web/src/lib/hooks/care-plans.ts`

- [ ] **Step 1: Header + types**

Marker `"use client"`. Import: types `CarePlan`, `CarePlanPreset`, `CarePlanStep`, `CarePlanStepMaterial`, `HomeCarePlanInstallation` from `@honeydew/core`; `CARE_PLAN_PRESETS`, `getPresetBySlug`, `listPresets` from `@honeydew/core`; `useMutation`, `useQuery`, `useQueryClient` from `@tanstack/react-query`; `apiClient` from `@/lib/api`; `toastError`, `toastSuccess` from `@/lib/toasts`.

- [ ] **Step 2: Query keys**

```ts
export const installationsKey = (homeId: string) =>
  ["care-plans", homeId, "installations"] as const;
export const installationKey = (homeId: string, id: string) =>
  ["care-plans", homeId, "installations", id] as const;
export const customPlansKey = (homeId: string) =>
  ["care-plans", homeId, "custom"] as const;
export const customPlanKey = (homeId: string, planId: string) =>
  ["care-plans", homeId, "custom", planId] as const;
```

- [ ] **Step 3: Preset wrappers (pure, no network)**

```ts
export function usePresets(filter?: { category?: string; zone?: number }) {
  return listPresets(filter);
}
export function usePreset(slug: string) {
  return getPresetBySlug(slug);
}
```

- [ ] **Step 4: Installations queries + mutations**

Define `useInstallations(homeId)`, `useInstallation(homeId, installationId)`, `useInstallPreset(homeId)` (mutation invalidating `installationsKey` and `["maintenance"]`, success toast "Plan installed"), `useInstallCustomPlan(homeId)` (same shape), `useUninstall(homeId)` (mutation, success toast "Plan uninstalled", invalidate installations + maintenance).

The `useInstallation` query result type must include the augmented `presetData`, `customPlan`, `generatedItems` shape returned by Task 12 step 3.

- [ ] **Step 5: Custom plan CRUD**

`useCustomPlans(homeId)`, `useCustomPlan(homeId, planId)`, `useCreateCustomPlan(homeId)` (typed input `CreateCarePlanInput`), `useUpdateCustomPlan(homeId)`, `useDeleteCustomPlan(homeId)`.

- [ ] **Step 6: Step + material mutations**

`useCreateStep(homeId, planId)`, `useUpdateStep(homeId, planId)`, `useDeleteStep(homeId, planId)`, `useReorderSteps(homeId, planId)`. All invalidate `customPlanKey`.

`useAddMaterial(homeId, planId)`, `useUpdateMaterial(homeId, planId)`, `useRemoveMaterial(homeId, planId)`. All take `stepId` in the input where applicable; all invalidate `customPlanKey`.

Mirror the patterns in `apps/web/src/lib/hooks/plants.ts` exactly.

- [ ] **Step 7: Verify**

`cd apps/web && bunx tsc --noEmit` — expect no errors.

### Task 19: Add `usePlantMaintenanceItems` hook

**Files:**
- Modify: `apps/web/src/lib/hooks/plants.ts`

- [ ] **Step 1: Add the hook**

```ts
export const plantMaintenanceItemsKey = (homeId: string, plantId: string) =>
  ["plants", homeId, plantId, "maintenance-items"] as const;

export function usePlantMaintenanceItems(homeId: string, plantId: string) {
  return useQuery({
    queryKey: plantMaintenanceItemsKey(homeId, plantId),
    queryFn: () =>
      apiClient.get<
        Array<{
          id: string;
          title: string;
          description: string | null;
          category: string | null;
          intervalType: "days" | "weeks" | "months" | "seasonal";
          intervalValue: number;
          season: "spring" | "summer" | "fall" | "winter" | null;
          lastCompletedAt: string | null;
          nextDueAt: string | null;
          contractorId: string | null;
        }>
      >(`/v1/homes/${homeId}/plants/${plantId}/maintenance-items`),
    enabled: Boolean(homeId) && Boolean(plantId),
  });
}
```

- [ ] **Step 2: Verify**

`cd apps/web && bunx tsc --noEmit` — expect no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/lib/hooks/
git commit -m "feat(web): care-plans hooks + plant-linked maintenance items hook"
```

---

## Phase 6 — Web UI: list view + sidebar

### Task 20: Sidebar entry

**Files:**
- Modify: the sidebar component (locate via `find apps/web/src -name "*sidebar*" -type f`)

- [ ] **Step 1: Add the entry**

After the "Plants" sidebar item (or in the appropriate group), add a Care Plans entry pointing to `/care-plans` with icon `ClipboardList` from `lucide-react`. Mirror the exact pattern of existing entries.

- [ ] **Step 2: Verify**

Run dev (`apps/api` + `apps/web`), open the app, confirm the sidebar entry appears and routes correctly.

### Task 21: List page + InstallationCard

**Files:**
- Create: `apps/web/src/app/(app)/care-plans/page.tsx`
- Create: `apps/web/src/app/(app)/care-plans/_components/installation-card.tsx`

- [ ] **Step 1: Author `installation-card.tsx`**

Client component. Props: `{ installation: HomeCarePlanInstallation }`. Resolve title/description: if `presetSlug`, call `getPresetBySlug(presetSlug)` for name + description; else show "Custom plan" / empty description (the list view doesn't have full plan data — it just shows the installation row).

Render as a clickable Card linking to `/care-plans/[installation.id]`. Show installed date in footer.

- [ ] **Step 2: Author `page.tsx`**

Client component using `useHomeContext` for `homeId`, `useInstallations`, `useCustomPlans`. Layout:
1. PageHeader with title "Care Plans" and a primary action `<Link href="/care-plans/new"><Button>New plan</Button></Link>`.
2. Section "Installed plans" — empty state with EmptyState component pointing at `/care-plans/browse` and `/care-plans/new`; otherwise grid of `InstallationCard`.
3. Section "Browse preset plans" — clickable Card linking to `/care-plans/browse`, says "8 curated programs available" (use `CARE_PLAN_PRESETS.length`).
4. Section "Your custom plans" (only if `customPlans.length > 0`) — list of cards each with name, category, "Edit" link to `/care-plans/plan/[id]/edit`, "Install" link to `/care-plans/plan/[id]/install`.

Use `@honeydew/ui` primitives: `Button`, `Card`, `CardHeader`, `CardContent`, `EmptyState`, `PageHeader`. Icons from `lucide-react`: `ClipboardList`, `Plus`.

- [ ] **Step 3: Verify**

Visit `/care-plans`. Empty state should show. Browse and Create CTAs work.

- [ ] **Step 4: Commit**

```bash
git add apps/web/
git commit -m "feat(web): care plans list page + sidebar entry"
```

---

## Phase 7 — Web UI: browse + install

### Task 22: Preset catalog page

**Files:**
- Create: `apps/web/src/app/(app)/care-plans/browse/page.tsx`
- Create: `apps/web/src/app/(app)/care-plans/_components/preset-card.tsx`

- [ ] **Step 1: `preset-card.tsx`**

Client component, props `{ preset: CarePlanPreset; homeZone: number | null }`. Render a clickable Card linking to `/care-plans/browse/[preset.slug]`. Show name, description, `Badge` with category, step count, zone range when applicable, and a zone-match badge:
- "Matches your zone" — green/default Badge — when `homeZone` is in range
- "Outside your zone" — destructive Badge — when out of range
- (no badge if `homeZone` is null OR preset has no zone limits)

- [ ] **Step 2: `browse/page.tsx`**

Client component. Use `useHomeContext` for `homeId` + `climateZone`. Parse `homeZone` from `climateZone` (regex `/^(\d+)/`).

Render:
- PageHeader "Preset Care Plans"
- Filter pill row: "All" + categories `["lawn", "pool", "hvac", "garden_bed", "exterior", "other"]` (controlled state)
- Grid of `PresetCard` for the filtered subset of `CARE_PLAN_PRESETS`

- [ ] **Step 3: Verify**

Visit `/care-plans/browse`. 8 cards render. Filter pills work. Zone match indicators correct for your dev home.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(app\)/care-plans/browse/ apps/web/src/app/\(app\)/care-plans/_components/preset-card.tsx
git commit -m "feat(web): browse preset care plans page"
```

### Task 23: Preset install page + InstallForm

**Files:**
- Create: `apps/web/src/app/(app)/care-plans/browse/[slug]/page.tsx`
- Create: `apps/web/src/app/(app)/care-plans/_components/install-form.tsx`

- [ ] **Step 1: `install-form.tsx`**

Client component. Discriminated-union props:

```ts
type InstallFormProps =
  | { kind: "preset"; preset: CarePlanPreset; homeId: string; homeZone: number | null }
  | { kind: "custom"; planId: string; steps: CarePlanStep[]; homeId: string };
```

Inside:
- Compute `needsPlant`: for preset, `preset.steps.some(s => s.needsPlant)`; for custom, `props.steps.some(s => s.needsPlant)`
- Use `usePlants(homeId)` and `useContractors(homeId)` to populate Select options (look up the actual `useContractors` export name in `apps/web/src/lib/hooks/contractors.ts`)
- State: `defaultPlantId`, `defaultContractorId`
- For preset path, also compute `zoneMismatch` and render a warning Alert when true
- Render a Select for plant (only if `needsPlant`), Select for contractor (always optional)
- Submit button calls either `useInstallPreset` or `useInstallCustomPlan` then routes to `/care-plans/[installation.id]`
- Disable submit until `(!needsPlant || defaultPlantId)`

- [ ] **Step 2: `[slug]/page.tsx`**

Client component. `useParams<{ slug: string }>()`. `getPresetBySlug(slug)` — call `notFound()` if missing.

Layout:
- PageHeader with name + description
- Meta row: step count, total estimated minutes (sum), zone range
- Steps list — one Card per step with order, title, description, materials list (when present, "BRAND NAME — quantity unit" format)
- "Install" section — render `<InstallForm kind="preset" preset={preset} homeId={homeId} homeZone={homeZone} />`

- [ ] **Step 3: Verify**

Visit `/care-plans/browse/scotts-4-step-lawn`. Hero, steps, materials, install form all present. Plant picker is required. Install with a real plant. Verify:
- Redirect to `/care-plans/[id]`
- Maintenance items appear at `/maintenance` (4 of them, all "fertilize" category)
- Run: `cd apps/api && bunx wrangler d1 execute honeydew-db --local --command "SELECT * FROM maintenance_item_plants;"` — expect 4 junction rows linking the items to the chosen plant

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(app\)/care-plans/
git commit -m "feat(web): preset install page"
```

---

## Phase 8 — Web UI: custom plan creation, edit, and install

### Task 24: Custom plan creation page

**Files:**
- Create: `apps/web/src/app/(app)/care-plans/new/page.tsx`
- Create: `apps/web/src/app/(app)/care-plans/_components/plan-form.tsx`

- [ ] **Step 1: `plan-form.tsx`**

Client component. Props `{ homeId: string }`. State: `name`, `description`, `category` (default `"other"`), `zoneMin`, `zoneMax`. Submit calls `useCreateCustomPlan` then `router.push('/care-plans/plan/[plan.id]/edit')`.

Inputs: `name` (required), `description` (Textarea), `category` (Select with options `["lawn", "pool", "hvac", "garden_bed", "exterior", "other"]`), zone min/max (number inputs 1–13).

- [ ] **Step 2: `new/page.tsx`**

Client component. PageHeader + `<PlanForm homeId={homeId} />`.

- [ ] **Step 3: Verify**

Visit `/care-plans/new`. Submit a plan. Confirm redirect to the edit page (404 is OK — built next).

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(app\)/care-plans/new/ apps/web/src/app/\(app\)/care-plans/_components/plan-form.tsx
git commit -m "feat(web): custom care plan creation page"
```

### Task 25: Custom plan edit page (steps editor)

**Files:**
- Create: `apps/web/src/app/(app)/care-plans/plan/[planId]/edit/page.tsx`
- Create: `apps/web/src/app/(app)/care-plans/_components/steps-editor.tsx`
- Create: `apps/web/src/app/(app)/care-plans/_components/step-form-sheet.tsx`

- [ ] **Step 1: `step-form-sheet.tsx`**

Sheet component. Props `{ open, onOpenChange, homeId, planId, step?: CarePlanStep, defaultOrder: number }`. Uses `useCreateStep` or `useUpdateStep` depending on whether `step` is passed.

Form fields: `title` (required), `description` (Textarea), `intervalType` (Select), `intervalValue` (number), `season` (Select, only when `intervalType === "seasonal"`), `estimatedMinutes` (number), `category` (text input — free-form), `needsPlant` (Switch).

On submit: build payload, call create-or-update, then close sheet.

- [ ] **Step 2: `steps-editor.tsx`**

Client component. Props `{ homeId, planId, steps: CarePlanStep[] }`. Renders each step as a Card with order/title/description and Edit/Delete buttons. Uses `useDeleteStep`. State for "creating" + "editing" sheets.

Bottom button "Add step" opens the create sheet.

(Drag-reorder UI is deferred — for v1, manually editable order on the step itself is sufficient. If `react-beautiful-dnd` or similar is already in use elsewhere, you can wire `useReorderSteps` here, but it's not required for v1.)

- [ ] **Step 3: `edit/page.tsx`**

Client component using `useParams<{ planId: string }>()`, `useCustomPlan(homeId, planId)`. Loading state. Renders PageHeader with plan name + description, then `<StepsEditor homeId={homeId} planId={planId} steps={data.steps} />`.

- [ ] **Step 4: Verify**

Open the plan you created in Task 24. Add 3 steps. Edit one. Delete one. Confirm UI updates and DB reflects.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/app/\(app\)/care-plans/
git commit -m "feat(web): custom plan edit page with steps editor"
```

### Task 26: Custom plan install page

**Files:**
- Create: `apps/web/src/app/(app)/care-plans/plan/[planId]/install/page.tsx`

- [ ] **Step 1: Author**

Client component. `useParams<{ planId: string }>()`, `useCustomPlan(homeId, planId)`. Loading state. PageHeader. Render `<InstallForm kind="custom" planId={planId} steps={data.steps} homeId={homeId} />`.

- [ ] **Step 2: Verify**

Install a custom plan. Confirm redirect to the installation page and that maintenance items were created.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(app\)/care-plans/plan/
git commit -m "feat(web): install custom care plans"
```

---

## Phase 9 — Installation detail + plant integration

### Task 27: Installation detail page

**Files:**
- Create: `apps/web/src/app/(app)/care-plans/[installationId]/page.tsx`

- [ ] **Step 1: Author**

Client component. `useParams<{ installationId: string }>()`, `useInstallation`, `useUninstall`. Loading state. Resolve title from `data.presetData?.name ?? data.customPlan?.plan.name ?? "Plan"`.

PageHeader with title, description, and a destructive Uninstall button on the right that:
- `confirm()` prompt: "Uninstall this plan and remove all generated maintenance items?"
- On confirm, call `uninstall.mutateAsync(installationId)` and `router.push('/care-plans')`.

Below header, Tabs ("Steps", "History"):
- Steps tab: list `data.generatedItems` as Cards showing title, description, season, next-due date.
- History tab: placeholder — "Visit /maintenance/history" (full history wiring is out of scope for v1).

- [ ] **Step 2: Verify**

Visit the installation detail. Uninstall flow works. Maintenance items disappear after uninstall. Junction rows are gone.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(app\)/care-plans/\[installationId\]/
git commit -m "feat(web): installation detail page with uninstall"
```

### Task 28: Wire plant detail sheet to read maintenance items

**Files:**
- Modify: `apps/web/src/app/(app)/plants/_components/plant-detail-sheet.tsx`

- [ ] **Step 1: Replace the placeholder from Task 10**

Use `usePlantMaintenanceItems(homeId, plant.id)`. Render a "Care tasks" section with a list of items showing title, season, and "Next due" date. Empty state: "No care tasks yet."

- [ ] **Step 2: Verify**

Open the plant the install was bound to. Confirm care tasks appear and match `/maintenance`.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(app\)/plants/_components/plant-detail-sheet.tsx
git commit -m "feat(web): plant detail shows linked maintenance items"
```

---

## Phase 10 — End-to-end verification

### Task 29: Whole-repo lint, typecheck, manual flow

- [ ] **Step 1: Lint and typecheck**

```bash
bun typecheck
bun check
```

Expect: clean.

- [ ] **Step 2: Manual flow**

Start dev (`apps/api` and `apps/web` in separate terminals).

Walk through:
1. `/care-plans` empty state shows.
2. `/care-plans/browse` lists 8 presets with zone badges.
3. Open Scotts 4-Step → install with a Plant.
4. Land on `/care-plans/[id]` with 4 steps.
5. `/maintenance` lists those 4 items.
6. Plant detail sheet shows 4 linked care tasks.
7. `/care-plans/new` → create a custom plan.
8. `/care-plans/plan/[id]/edit` → add 2 steps.
9. `/care-plans/plan/[id]/install` → install with a different plant.
10. Uninstall both → maintenance items removed; junction rows gone.

- [ ] **Step 3: Commit any fixes**

```bash
git add .
git commit -m "fix: address e2e verification issues"
```

---

## Implementer notes

- **Concurrency / partial installs.** The install action does sequential inserts (one per step + one junction row). Drizzle on D1 doesn't transactionally batch by default. If a step insert fails midway, the install is partial. Accept this for v1 and surface a clear error to the user; a follow-up can wrap installs in `db.batch()` for atomicity.

- **Soft FK on `installation_id`.** D1 does not enforce constraints added via `ALTER TABLE ADD COLUMN`. App code is the only enforcement. Document this in the migration SQL comment (Task 5 step 3).

- **TanStack cache hygiene.** When deleting hooks in Task 9, also delete the `plantSchedulesKey` constant so stale query keys don't linger. Search the repo for any remaining references.

- **`climateZone` parsing.** The home provider's `climateZone` is assumed to be a string like `"6a"`. The regex `/^(\d+)/` extracts the integer. If the source format differs, adjust in one place — `useHomeZone` helper or wherever zone is parsed.

- **Drag-reorder for steps** is deferred. If you want to add it, `useReorderSteps` is already wired backend-side; on the frontend, follow whatever DnD library is already used by the repo (check `package.json` for `@dnd-kit/*` or `react-beautiful-dnd`).
