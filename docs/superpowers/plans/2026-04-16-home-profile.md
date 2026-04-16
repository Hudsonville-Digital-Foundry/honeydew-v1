# Home Profile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add structural details (type, year built, sqft, bedrooms, bathrooms, lot size, heating/cooling/roof types, climate zone) to the home record and expose them as an editable section in settings.

**Architecture:** Add 4 new enums to core, 10 nullable columns to the `homes` Drizzle schema, generate a migration, widen the `updateHome` server action's type signature, and build an "About this home" section in the settings page using EditableField + pill selectors.

**Tech Stack:** Drizzle ORM (SQLite/D1), Next.js server actions, Aether Mist design tokens

**Spec:** `docs/superpowers/specs/2026-04-16-home-profile-design.md`

**No test suite exists.** Steps use `bun typecheck` for verification.

---

## File Structure

### Modified files

| File | Changes |
|---|---|
| `packages/core/src/enums.ts` | Add HOME_TYPES, HEATING_TYPES, COOLING_TYPES, ROOF_TYPES |
| `packages/core/src/types.ts` | Add 10 fields to Home interface |
| `packages/db/src/schema/homes.ts` | Add 10 columns to homes table |
| `packages/db/migrations/0004_*.sql` | Generated migration |
| `apps/web/src/app/(app)/settings/actions.ts` | Widen updateHome data type |
| `apps/web/src/app/(app)/settings/_components/home-settings.tsx` | Add "About this home" section |

---

### Task 1: Core enums + types

**Files:**
- Modify: `packages/core/src/enums.ts`
- Modify: `packages/core/src/types.ts`

- [ ] **Step 1: Add 4 home profile enums**

In `packages/core/src/enums.ts`, add at the end:

```typescript
// Home types
export const HOME_TYPES = ["house", "condo", "apartment", "townhouse", "mobile", "other"] as const;
export type HomeType = (typeof HOME_TYPES)[number];

// Heating types
export const HEATING_TYPES = ["forced_air", "radiant", "baseboard", "heat_pump", "boiler", "wood", "none", "other"] as const;
export type HeatingType = (typeof HEATING_TYPES)[number];

// Cooling types
export const COOLING_TYPES = ["central_ac", "window_unit", "mini_split", "evaporative", "none", "other"] as const;
export type CoolingType = (typeof COOLING_TYPES)[number];

// Roof types
export const ROOF_TYPES = ["asphalt_shingle", "metal", "tile", "flat", "slate", "wood_shake", "other"] as const;
export type RoofType = (typeof ROOF_TYPES)[number];
```

- [ ] **Step 2: Update Home interface**

In `packages/core/src/types.ts`, add the new type imports and fields. Update the import to include the 4 new types:

```typescript
import type { CoolingType, HeatingType, HomeType, RoofType } from "./enums";
```

(Add these to the existing import statement alongside the other type imports.)

Update the `Home` interface to include the new fields after `address`:

```typescript
export interface Home {
  id: string;
  name: string;
  address: string | null;
  homeType: HomeType | null;
  yearBuilt: number | null;
  squareFootage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  lotSize: number | null;
  heatingType: HeatingType | null;
  coolingType: CoolingType | null;
  roofType: RoofType | null;
  climateZone: string | null;
  createdAt: Date;
  updatedAt: Date;
}
```

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

Expected: errors in files that use Home type (settings components, layout). Fixed in later tasks.

- [ ] **Step 4: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add packages/core/src/enums.ts packages/core/src/types.ts
git commit -m "feat(core): add home profile enums + expand Home type with structural fields"
```

---

### Task 2: Drizzle schema + migration

**Files:**
- Modify: `packages/db/src/schema/homes.ts`
- Generate: `packages/db/migrations/0004_*.sql`

- [ ] **Step 1: Add 10 columns to homes table**

In `packages/db/src/schema/homes.ts`, add these columns to the `homes` table definition after `address`:

```typescript
homeType: text("home_type", {
  enum: ["house", "condo", "apartment", "townhouse", "mobile", "other"],
}),
yearBuilt: integer("year_built"),
squareFootage: integer("square_footage"),
bedrooms: integer("bedrooms"),
bathrooms: real("bathrooms"),
lotSize: real("lot_size"),
heatingType: text("heating_type", {
  enum: ["forced_air", "radiant", "baseboard", "heat_pump", "boiler", "wood", "none", "other"],
}),
coolingType: text("cooling_type", {
  enum: ["central_ac", "window_unit", "mini_split", "evaporative", "none", "other"],
}),
roofType: text("roof_type", {
  enum: ["asphalt_shingle", "metal", "tile", "flat", "slate", "wood_shake", "other"],
}),
climateZone: text("climate_zone"),
```

You'll need to import `real` from `drizzle-orm/sqlite-core` — add it to the existing import:

```typescript
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
```

- [ ] **Step 2: Generate migration**

```bash
cd packages/db && bun db:generate
```

Should produce 10 ALTER TABLE ADD COLUMN statements.

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add packages/db/src/schema/homes.ts packages/db/migrations/
git commit -m "feat(db): add 10 home profile columns to homes table + migration"
```

---

### Task 3: Widen server action + update settings UI

**Files:**
- Modify: `apps/web/src/app/(app)/settings/actions.ts`
- Modify: `apps/web/src/app/(app)/settings/_components/home-settings.tsx`

- [ ] **Step 1: Widen updateHome action's data type**

In `apps/web/src/app/(app)/settings/actions.ts`, change the `data` parameter type from:

```typescript
data: { name?: string; address?: string | null }
```

to:

```typescript
data: Record<string, string | number | null | undefined>
```

This lets any home field be passed without maintaining a union of all 12+ fields. The server action already does `db.update(homes).set({ ...data, updatedAt: new Date() })` which Drizzle type-checks against the schema.

- [ ] **Step 2: Rewrite HomeSettings with "About this home" section**

In `apps/web/src/app/(app)/settings/_components/home-settings.tsx`, replace the entire file:

```typescript
"use client";

import {
  COOLING_TYPES,
  HEATING_TYPES,
  HOME_TYPES,
  ROOF_TYPES,
} from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { useRouter } from "next/navigation";
import { EditableField } from "@/components/editable-field";
import { updateHome } from "../actions";

type Home = {
  id: string;
  name: string;
  address: string | null;
  homeType: string | null;
  yearBuilt: number | null;
  squareFootage: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  lotSize: number | null;
  heatingType: string | null;
  coolingType: string | null;
  roofType: string | null;
  climateZone: string | null;
};

const ENUM_LABELS: Record<string, string> = {
  house: "House",
  condo: "Condo",
  apartment: "Apartment",
  townhouse: "Townhouse",
  mobile: "Mobile",
  other: "Other",
  forced_air: "Forced air",
  radiant: "Radiant",
  baseboard: "Baseboard",
  heat_pump: "Heat pump",
  boiler: "Boiler",
  wood: "Wood",
  none: "None",
  central_ac: "Central AC",
  window_unit: "Window unit",
  mini_split: "Mini split",
  evaporative: "Evaporative",
  asphalt_shingle: "Asphalt shingle",
  metal: "Metal",
  tile: "Tile",
  flat: "Flat",
  slate: "Slate",
  wood_shake: "Wood shake",
};

export function HomeSettings({ home }: { home: Home }) {
  const router = useRouter();

  function save(field: string, value: string | number | null) {
    updateHome(home.id, { [field]: value }).then(() => router.refresh());
  }

  function saveText(field: string) {
    return (value: string) => save(field, value || null);
  }

  function saveNumber(field: string) {
    return (value: string) => {
      const num = value ? Number.parseFloat(value) : null;
      save(field, num != null && !Number.isNaN(num) ? num : null);
    };
  }

  function saveEnum(field: string, value: string | null) {
    save(field, value);
  }

  return (
    <div className="space-y-10">
      {/* Identity */}
      <section>
        <h2 className="mb-4 text-xs font-medium text-aether-text-muted tracking-[0.02em]">
          Identity
        </h2>
        <div className="rounded-2xl bg-card px-5 whisper-lift">
          <Row label="Name">
            <EditableField
              value={home.name}
              onSave={saveText("name")}
              placeholder="What do you call this home?"
            />
          </Row>
          <Row label="Address" last>
            <EditableField
              value={home.address}
              onSave={saveText("address")}
              placeholder="Where it lives."
            />
          </Row>
        </div>
      </section>

      {/* About this home */}
      <section>
        <h2 className="mb-4 text-xs font-medium text-aether-text-muted tracking-[0.02em]">
          About this home
        </h2>
        <div className="rounded-2xl bg-card px-5 whisper-lift">
          {/* Home type pills */}
          <div className="py-4 first:pt-5">
            <span className="mb-3 block text-sm font-normal text-aether-text-muted">Type</span>
            <PillSelector
              options={HOME_TYPES}
              value={home.homeType}
              onSelect={(v) => saveEnum("homeType", v)}
            />
          </div>

          {/* Two-column numeric */}
          <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
            <Row label="Year built">
              <EditableField
                value={home.yearBuilt?.toString() ?? null}
                onSave={saveNumber("yearBuilt")}
                placeholder="e.g. 1987"
              />
            </Row>
            <Row label="Sqft">
              <EditableField
                value={home.squareFootage?.toString() ?? null}
                onSave={saveNumber("squareFootage")}
                placeholder="Livable square feet"
              />
            </Row>
          </div>

          <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
            <Row label="Bedrooms">
              <EditableField
                value={home.bedrooms?.toString() ?? null}
                onSave={saveNumber("bedrooms")}
                placeholder="0"
              />
            </Row>
            <Row label="Bathrooms">
              <EditableField
                value={home.bathrooms?.toString() ?? null}
                onSave={saveNumber("bathrooms")}
                placeholder="e.g. 2.5"
              />
            </Row>
          </div>

          <Row label="Lot size">
            <EditableField
              value={home.lotSize?.toString() ?? null}
              onSave={saveNumber("lotSize")}
              placeholder="Acres"
            />
          </Row>

          {/* System pills */}
          <div className="py-4">
            <span className="mb-3 block text-sm font-normal text-aether-text-muted">Heating</span>
            <PillSelector
              options={HEATING_TYPES}
              value={home.heatingType}
              onSelect={(v) => saveEnum("heatingType", v)}
            />
          </div>

          <div className="py-4">
            <span className="mb-3 block text-sm font-normal text-aether-text-muted">Cooling</span>
            <PillSelector
              options={COOLING_TYPES}
              value={home.coolingType}
              onSelect={(v) => saveEnum("coolingType", v)}
            />
          </div>

          <div className="py-4">
            <span className="mb-3 block text-sm font-normal text-aether-text-muted">Roof</span>
            <PillSelector
              options={ROOF_TYPES}
              value={home.roofType}
              onSelect={(v) => saveEnum("roofType", v)}
            />
          </div>

          <Row label="Climate zone" last>
            <EditableField
              value={home.climateZone}
              onSave={saveText("climateZone")}
              placeholder="e.g. 6a or Southeast"
            />
          </Row>
        </div>
      </section>
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function Row({
  label,
  last,
  children,
}: {
  label: string;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex items-center gap-4 py-4", !last ? "" : "last:pb-5")}>
      <span className="w-24 shrink-0 text-sm font-normal text-aether-text-muted">{label}</span>
      {children}
    </div>
  );
}

function PillSelector({
  options,
  value,
  onSelect,
}: {
  options: readonly string[];
  value: string | null;
  onSelect: (value: string | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onSelect(value === opt ? null : opt)}
          className={cn(
            "rounded-full px-3 py-1.5 text-xs transition-colors",
            value === opt
              ? "bg-aether-mint-soft text-aether-forest-deep"
              : "bg-aether-stone-high text-aether-text hover:bg-aether-stone",
          )}
        >
          {ENUM_LABELS[opt] ?? opt}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/settings/
git commit -m "feat: home profile UI — About this home section in settings with pill selectors"
```

---

### Task 4: End-to-end verification

- [ ] **Step 1: Run full typecheck**

```bash
bun typecheck
```

- [ ] **Step 2: Run production build**

```bash
cd apps/web && bun run build
```

- [ ] **Step 3: Smoke test**

Boot dev, sign in, navigate to Settings:
1. Identity section still shows name + address (unchanged)
2. "About this home" section visible below with all fields
3. Select "House" as home type — pill highlights, page refreshes
4. Enter "1987" as year built — saves on blur
5. Enter "2.5" for bathrooms — saves correctly
6. Select "Forced air" heating, "Central AC" cooling, "Asphalt shingle" roof
7. Enter "6a" for climate zone
8. Refresh the page — all values persist

- [ ] **Step 4: Commit fixups**

```bash
git add -A && git commit -m "fix: address smoke test issues from home profile"
```

---

## Self-review

**Spec coverage:**
- ✅ 4 enums (HOME_TYPES, HEATING_TYPES, COOLING_TYPES, ROOF_TYPES)
- ✅ 10 fields on Home interface
- ✅ 10 columns on homes table
- ✅ Migration generated
- ✅ Server action widened
- ✅ "About this home" section in settings with EditableField + pill selectors
- ✅ Two-column grid for numeric fields
- ✅ All enum labels specified (capitalize + replace underscores)
- ✅ Voice: placeholders match spec

**Placeholder scan:** No TBDs. All code complete. Full component rewrite with every field.

**Type consistency:** `Home` type in component matches the `Home` interface in core. Enum arrays imported from `@honeydew/core` match the schema enums. `saveNumber` parses floats (handles bathrooms 2.5). `saveEnum` passes strings directly.
