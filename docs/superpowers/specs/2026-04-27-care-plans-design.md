# Care Plans — Design Spec

**Date:** 2026-04-27
**Issue:** [#45 — Care Plans](https://github.com/dvflw/honeydew/issues/45)
**Status:** Design approved, pending implementation plan

## Overview

Care Plans are reusable, multi-step care programs that bundle scheduling, materials, and contractor handoffs into a single installable template. Honeydew ships a curated catalog of presets (Scotts 4-Step Lawn Program, pool open/close, furnace seasonal service, etc.) and users can author their own custom plans for their household.

Installing a plan generates a set of `maintenanceItems` linked to plants, contractors, and inventory items as appropriate. All recurring care — whether for a lawn, an HVAC system, or a houseplant — flows through the unified `maintenanceItems` model. Plant-specific scheduling (`plantCareSchedules`) is removed; plants link to maintenance items via a junction table.

## Goals

- One canonical "recurring care task" entity (`maintenanceItems`) regardless of subject — plant, equipment, or home area.
- Curated presets shipped as typed static data, no DB seeding.
- Users can author private custom plans for their household.
- Steps within a plan can mix plant-affecting work (apply fertilizer to lawn) and equipment work (winterize sprinkler system) without artificial bucketing.
- Zone-aware preset filtering and warnings, leveraging existing USDA zone data on `homes`.

## Non-goals (v1)

- Public sharing or publishing of custom plans.
- Amazon Associates product link generation.
- Dashboard "recommended plans for your zone" surfacing.
- Cloning a preset for customization (custom plans are built from scratch).
- Per-step contractor overrides at install time (one default contractor per installation; users can edit individual items afterward).
- Materials → inventory item auto-linking (the data model supports it; the UI flow defers).

## Architecture

### Data model

#### New tables

```
care_plans                          — template metadata
  id (uuid PK)
  name (text, not null)
  description (text)
  category (text, not null)         — plan classification: "lawn" | "pool" | "garden_bed" | "hvac" | "exterior" | "other"
  applicableZonesMin (integer)      — nullable; null = applies everywhere
  applicableZonesMax (integer)      — nullable
  isPreset (boolean, not null)
  presetSlug (text, unique nullable) — set for system presets only; never persisted (see install flow)
  homeId (text FK → homes.id, cascade delete, nullable) — null for presets, set for user-created
  createdById (text, nullable)
  createdAt, updatedAt
```

> Note: `care_plans` rows are written **only for user-created plans**. System presets live in TypeScript and are referenced by `presetSlug` on the installation row. See "Preset storage" below.

```
care_plan_steps                     — template steps
  id (uuid PK)
  planId (text FK → care_plans.id, cascade)
  order (integer, not null)
  title (text, not null)
  description (text)
  intervalType (text enum, not null) — "days" | "weeks" | "months" | "seasonal"
  intervalValue (integer, not null)
  season (text enum)                 — "spring" | "summer" | "fall" | "winter" | null
  estimatedMinutes (integer)
  notes (text)
  needsPlant (boolean, not null, default false)  — flag for install-time plant prompt
  category (text)                                — operation type ("fertilize", "water", "service"); flows to generated maintenanceItems.category
  createdAt
```

```
care_plan_step_materials            — structured material list per step (user-created plans only; preset materials live in the static module)
  id (uuid PK)
  stepId (text FK → care_plan_steps.id, cascade)
  name (text, not null)
  brand (text)
  quantity (real)
  unit (text)
  notes (text)
  purchaseLink (text)                — reserved for future Amazon Associates use
  inventoryItemId (text FK → inventory_items.id, set null on delete)
```

```
home_care_plan_installations        — per-home installation tracking
  id (uuid PK)
  homeId (text FK → homes.id, cascade)
  planId (text FK → care_plans.id, set null) — set for user-created plans only
  presetSlug (text)                          — set for system presets only
  installedAt (timestamp, not null)
  installedById (text, not null)
  defaultPlantId (text FK → plants.id, set null) — picked at install for needsPlant steps
  defaultContractorId (text FK → contractors.id, set null) — optional default for all steps
  notes (text)
  -- check constraint: exactly one of (planId, presetSlug) is non-null
```

```
maintenance_item_plants             — many-to-many junction
  id (uuid PK)
  itemId (text FK → maintenance_items.id, cascade)
  plantId (text FK → plants.id, cascade)
  homeId (text FK → homes.id, cascade)
  createdAt
  -- unique index on (itemId, plantId)
```

#### Modifications to existing tables

`maintenance_items` gains:
- `category` (text, nullable) — operation type (e.g. "water", "fertilize", "hvac filter change", "service"); free-form, with a typed enum in code. Distinct from the `category` on `care_plans`, which classifies the plan as a whole.
- `assignedTo` (text, nullable) — Better Auth user ID; previously only on `plantCareSchedules`
- `contractorId` (text FK → contractors.id, set null on delete) — direct contractor link on the item itself, in addition to the existing per-completion contractor
- `installationId` (text FK → home_care_plan_installations.id, set null on delete) — provenance for plan-generated items

#### Removed tables

- `plant_care_schedules`
- `plant_care_completions`

These were shipped recently with no real user data, so the schema change is a clean drop with no data migration. Plant care now lives entirely in `maintenance_items` joined through `maintenance_item_plants`.

### Schema cutover migration

A single Drizzle migration:

1. Add the new columns to `maintenance_items`.
2. Create `care_plans`, `care_plan_steps`, `care_plan_step_materials`, `home_care_plan_installations`, `maintenance_item_plants`.
3. Drop `plant_care_completions`, then `plant_care_schedules`.

Code refactors that ride along:
- Plant detail sheet's "Care Schedules" section reads `maintenance_items` joined via `maintenance_item_plants`.
- The `completeCareTask` server action in plants is removed; the existing maintenance completion flow is reused.
- Plant `careType` enum (`water`, `fertilize`, `prune`, `repot`, `mow`, `aerate`, `weed`, `harvest`, `inspect`, `other`) is folded into the new `category` text column on `maintenance_items`.
- Any references to `plantCareSchedules` / `plantCareCompletions` in `packages/db/src/schema/index.ts`, queries, types, and components are removed.

### Preset storage

System presets live as a typed static module in `@honeydew/core`:

```
packages/core/src/data/care-plan-presets.ts
```

```ts
export interface CarePlanPreset {
  slug: string;                            // unique, kebab-case
  name: string;
  description: string;
  category: string;                        // "lawn" | "pool" | "garden_bed" | "hvac" | "exterior" | "other"
  applicableZonesMin?: number;
  applicableZonesMax?: number;
  steps: CarePlanPresetStep[];
}

export interface CarePlanPresetStep {
  order: number;
  title: string;
  description: string;
  intervalType: "days" | "weeks" | "months" | "seasonal";
  intervalValue: number;
  season?: "spring" | "summer" | "fall" | "winter";
  estimatedMinutes?: number;
  needsPlant: boolean;
  category?: string;
  materials?: CarePlanPresetMaterial[];
}

export interface CarePlanPresetMaterial {
  name: string;
  brand?: string;
  quantity?: number;
  unit?: string;
  notes?: string;
}

export const CARE_PLAN_PRESETS: CarePlanPreset[];
```

The `/care-plans/browse` page reads directly from this array. Presets are not persisted to D1; installations reference them via `presetSlug`.

### Launch preset catalog (v1)

1. **Scotts 4-Step Lawn Program** (lawn, zones 3–8)
2. **Cool-Season Lawn Care — Northern States** (lawn, zones 3–6)
3. **Warm-Season Lawn Care — Southern States** (lawn, zones 7–11)
4. **Pool Open / Close** (pool, no zone limit)
5. **Furnace / HVAC Seasonal Service** (hvac, no zone limit)
6. **Sprinkler System Spring/Fall** (lawn, zones 3–8)
7. **Vegetable Garden Bed — Annual Cycle** (garden_bed, no zone limit)
8. **Gutter Cleaning Seasonal** (exterior, no zone limit)

Each preset's content is reviewed against agricultural extension guidance and manufacturer recommendations. Users can clone-and-edit at any time.

## UI surface

### Routes

```
/care-plans                           — list view: installed plans + "Browse Presets" + "Create Custom"
/care-plans/[installationId]          — installation detail (steps, completion history, edit/uninstall)
/care-plans/browse                    — preset catalog with filters (category, zone match)
/care-plans/browse/[slug]             — dedicated preset install page
/care-plans/new                       — dedicated custom plan creation page
/care-plans/[planId]/edit             — dedicated custom plan edit page
/care-plans/[planId]/install          — dedicated install page for a user-created plan
```

Sidebar entry: "Care Plans" (icon: `ClipboardList` from lucide-react).

### Install flow (dedicated full page)

The install page is a flagship feature surface — full page, not a sheet:

1. **Hero** — plan name, description, category, step count, total estimated time, applicable zone range. Zone match indicator (✅ "Hardy in your zone (zone 6)" or ⚠️ "This plan targets zones 3–6; your home is zone 8 — proceed with caution").
2. **Step preview** — full list of steps with title, schedule, description, materials, "needs plant" flag.
3. **Targeting form (sticky or below the steps):**
   - **"Apply plant-needing steps to which plant?"** — appears only if any step has `needsPlant: true`. Picker lists existing plants; "+ Create new plant" inline option.
   - **"Default contractor for service steps?"** — optional, applies to all steps unless edited later.
4. **Sticky install CTA** at page bottom.

On submit, a server action:
- Creates a `home_care_plan_installations` row
- For each preset step, creates a `maintenanceItems` row (`title`, `description`, `category`, schedule, `nextDueAt` calculated as `now + interval` or season's start, `installationId`, `contractorId` from default, `assignedTo` from current user)
- For each step with `needsPlant: true`, inserts a `maintenance_item_plants` junction row using the chosen `defaultPlantId`
- For each step's materials, inserts `care_plan_step_materials` rows (note: presets do not persist `care_plans`/`care_plan_steps` rows, but materials are denormalized onto the maintenance item via a separate read pattern — see "Open question" below)
- `revalidatePath('/care-plans')` and `revalidatePath('/maintenance')`

### Installation detail page

`/care-plans/[installationId]`:
- Header: plan name, installed date, default plant, default contractor, "Uninstall" button (destructive, confirms — cascades delete all generated `maintenanceItems`)
- Tabs:
  - **Steps** — generated `maintenanceItems` grouped by season/order, with materials and contractor info
  - **History** — completion log across all items
  - **Edit** — for user-created plans only, links to `/care-plans/[planId]/edit`

### Custom plan creation (`/care-plans/new`)

Dedicated full page:
- Plan-level: name, description, category, optional zone range
- Steps editor — drag-reorder, add/remove
- Per-step: title, description, intervalType + value, season, estimatedMinutes, "Needs Plant" toggle, category, materials (inline list)
- Save → writes to `care_plans` with `isPreset: false`, `homeId` = active home, `createdById` = current user

User-created plans appear alongside presets in the home's catalog, flagged "Custom."

### List view

`/care-plans` shows:
- **Active installations** — installed plans with progress (steps due / completed this season)
- **Browse presets** card → `/care-plans/browse`
- **Your custom plans** — user-created templates not yet installed
- **+ Create plan** → `/care-plans/new`

## Server actions & queries

### Actions

- `installPreset(slug, { defaultPlantId?, defaultContractorId? })`
- `installCustomPlan(planId, { defaultPlantId?, defaultContractorId? })`
- `uninstallPlan(installationId)` — cascades, confirmed in UI
- `createCustomPlan(input)`
- `updateCustomPlan(planId, input)` — does not retroactively change generated items
- `deleteCustomPlan(planId)` — refuses if installations exist; user must uninstall first
- `addStepToCustomPlan(planId, input)` / `updateStep(stepId, input)` / `deleteStep(stepId)` / `reorderSteps(planId, orderedIds)`
- `addMaterial(stepId, input)` / `updateMaterial(materialId, input)` / `removeMaterial(materialId)`

### Queries

- `getInstallations(homeId)` — returns installation rows joined with preset metadata (resolved from `CARE_PLAN_PRESETS` if `presetSlug` set) or `care_plans` row
- `getInstallation(installationId)` — installation + generated maintenance items + completion history
- `getCustomPlans(homeId)` — user-authored templates for this home
- `getCustomPlan(planId)` — template + steps + materials
- `getPresetBySlug(slug)` — pure function reading `CARE_PLAN_PRESETS`
- `listPresets({ category?, zone? })` — pure function with filtering

All actions follow existing patterns: `requireAuth()` → validate → DB op → `revalidatePath()`.

## Notable UX decisions

- **Uninstalling cascades.** Deleting an installation deletes all generated `maintenanceItems`. No soft-uninstall in v1.
- **Editing a custom plan template does not retroactively change generated items.** Edits affect future installs only. Plan version drift is too complex for v1.
- **Re-installing the same plan is allowed.** A user can install Scotts 4-Step on both their front lawn and back lawn — each gets its own installation row and its own set of items.
- **Zone mismatch is a warning, not a block.** Users can install any preset on any home.
- **Presets cannot be edited.** To customize, users create a custom plan from scratch in v1. (Phase 2: "Clone preset" button.)

## Open question (resolved with a recommendation)

**How are preset materials surfaced on generated `maintenanceItems`?**

Since presets do not persist `care_plans` or `care_plan_steps` rows, the `care_plan_step_materials` table normally references step IDs that don't exist for preset installs. Two options:

1. **Persist preset steps + materials at install time** — write `care_plans`/`care_plan_steps`/`care_plan_step_materials` rows even for presets, scoped by `homeId`. This duplicates data per home but keeps the read path uniform.
2. **Resolve materials at read time from the preset module** — when displaying a maintenance item generated from a preset, look up `installation.presetSlug` → preset → step (matched by order) → materials.

**Recommendation: option 2** for v1. It avoids per-home data duplication, keeps presets truly stateless, and matches the existing pattern of static catalogs. The trade-off is a small read-path branch in the maintenance item detail view ("if `installationId` is set and the installation is a preset, fetch materials from the static module").

This will be specified concretely in the implementation plan.

## Acceptance criteria

- [ ] Drizzle migration applied: new tables created, columns added to `maintenance_items`, plant care tables dropped
- [ ] `CARE_PLAN_PRESETS` static module shipped with eight launch presets
- [ ] `/care-plans` list view, `/care-plans/browse` catalog, `/care-plans/browse/[slug]` install page
- [ ] `/care-plans/new` custom plan creation page
- [ ] Install flow creates `maintenance_items`, `maintenance_item_plants`, and the installation row correctly
- [ ] Plant detail sheet "Care" section reads from `maintenance_items` via the junction
- [ ] Uninstall cascades cleanly
- [ ] Zone match warning displayed when home zone is outside preset range
- [ ] Sidebar entry added
- [ ] Existing `plantCareSchedules` UI/code removed; nothing references the dropped tables
