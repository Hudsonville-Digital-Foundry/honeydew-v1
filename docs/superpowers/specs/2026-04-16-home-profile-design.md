# Home Profile — Design Spec

**Goal:** Add structural details to the home record — type, year built, square footage, bedrooms/bathrooms, heating/cooling/roof types, lot size, climate zone. These fields are the "cover page" of the encyclopedia and the foundation for future features (seasonal guides, Home Handoff).

---

## Data Model

### Modified table: `homes`

Add 10 nullable columns:

| Column | Type | Notes |
|---|---|---|
| `homeType` | text enum | house, condo, apartment, townhouse, mobile, other |
| `yearBuilt` | integer | e.g. 1987 |
| `squareFootage` | integer | livable sqft |
| `bedrooms` | integer | |
| `bathrooms` | real | 2.5 is valid (half-bath) |
| `lotSize` | real | acres, nullable — irrelevant for condos/apartments |
| `heatingType` | text enum | forced_air, radiant, baseboard, heat_pump, boiler, wood, none, other |
| `coolingType` | text enum | central_ac, window_unit, mini_split, evaporative, none, other |
| `roofType` | text enum | asphalt_shingle, metal, tile, flat, slate, wood_shake, other |
| `climateZone` | text | freetext — "6a", "Southeast", etc. |

All nullable. No required fields — users fill in what they know progressively.

No new tables.

---

## Core Types

### New enums in `packages/core/src/enums.ts`

```typescript
export const HOME_TYPES = ["house", "condo", "apartment", "townhouse", "mobile", "other"] as const;
export type HomeType = (typeof HOME_TYPES)[number];

export const HEATING_TYPES = ["forced_air", "radiant", "baseboard", "heat_pump", "boiler", "wood", "none", "other"] as const;
export type HeatingType = (typeof HEATING_TYPES)[number];

export const COOLING_TYPES = ["central_ac", "window_unit", "mini_split", "evaporative", "none", "other"] as const;
export type CoolingType = (typeof COOLING_TYPES)[number];

export const ROOF_TYPES = ["asphalt_shingle", "metal", "tile", "flat", "slate", "wood_shake", "other"] as const;
export type RoofType = (typeof ROOF_TYPES)[number];
```

### Modified type: `Home`

Add all 10 fields as nullable to the existing `Home` interface:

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

---

## Migration

Single Drizzle migration: 10 `ALTER TABLE homes ADD COLUMN` statements. All nullable, no defaults needed.

---

## UI

### Settings page: new "About this home" section

Added to `apps/web/src/app/(app)/settings/_components/home-settings.tsx` below the existing Identity section (name + address).

**Layout:** Two-column grid on desktop, single column on mobile. Groups:

**Row 1:** Home type (pill selector — 6 options) spanning full width

**Row 2 (two-column):**
- Year built (EditableField, number)
- Square footage (EditableField, number)

**Row 3 (two-column):**
- Bedrooms (EditableField, number)
- Bathrooms (EditableField, number — allows decimals)

**Row 4:** Lot size (EditableField, number — "Acres") — single column

**Row 5:** Heating type (pill selector — 8 options) spanning full width

**Row 6:** Cooling type (pill selector — 7 options) spanning full width

**Row 7:** Roof type (pill selector — 7 options) spanning full width

**Row 8:** Climate zone (EditableField, text — placeholder "e.g. 6a or Southeast")

Each pill selector uses the same Aether Mist pattern as inventory categories: `rounded-full px-3 py-1.5 text-xs`, selected = `bg-aether-mint-soft text-aether-forest-deep`, unselected = `bg-aether-stone-high text-aether-text hover:bg-aether-stone`.

Card styling: `rounded-2xl bg-card px-5 whisper-lift`, rows with `py-4` spacing.

### Server action update

The existing `updateHome` action in `settings/actions.ts` already does `db.update(homes).set(updates).where(eq(homes.id, homeId))`. It accepts a partial object — the new fields just need to be included in the type. No new server action needed.

The `HomeSettings` component currently calls `updateHome(home.id, { [field]: value })` per field. The same pattern works for the new fields. Enum fields call the action with the enum value directly.

---

## Voice

- Section header: "About this home"
- Enum labels: capitalize + replace underscores
  - `forced_air` → "Forced air"
  - `asphalt_shingle` → "Asphalt shingle"
  - `central_ac` → "Central AC"
  - `mini_split` → "Mini split"
  - `heat_pump` → "Heat pump"
  - `wood_shake` → "Wood shake"
- Climate zone placeholder: "e.g. 6a or Southeast"
- Lot size placeholder: "Acres"
- Year built placeholder: "e.g. 1987"

---

## No sync changes

The `homes` table is server-managed, not synced via Durable Objects. Updates go through the server action, page revalidates via `router.refresh()`. Same pattern as name/address today.

---

## Out of scope

- Exterior photo (needs R2 upload UX)
- Structured climate zone lookup / USDA zone database
- Foundation type, garage details, HOA info (too granular)
- Read-only "cover page" view (Phase 3 — Home Handoff preview)
