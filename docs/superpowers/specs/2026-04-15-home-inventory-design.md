# Home Inventory — Design Spec

**Goal:** Add home inventory tracking (appliances, systems, fixtures) as the backbone of the living home encyclopedia. Each inventory item is an encyclopedia entry for a physical thing in the home — it connects to documents, contractors, and maintenance schedules, and will eventually transfer to a new owner via the Home Handoff.

**Filter:** Every decision was evaluated against "Would this be valuable to the next owner?"

---

## Data Model

### New table: `inventoryItems`

| Column | Type | Required | Notes |
|---|---|---|---|
| `id` | text PK | yes | `crypto.randomUUID()` |
| `homeId` | text FK → homes.id | yes | cascade delete |
| `name` | text | yes | "Kitchen refrigerator", "Water heater" |
| `category` | text enum | no | hvac, plumbing, electrical, roofing, appliance, fixture, structural, exterior, safety, other |
| `location` | text | no | freetext room/area — "Kitchen", "Upstairs bathroom", "Garage" |
| `manufacturer` | text | no | "Samsung", "Carrier" |
| `modelNumber` | text | no | for googling parts, warranty claims |
| `serialNumber` | text | no | for insurance and warranty |
| `installDate` | integer (timestamp) | no | when put in the home |
| `purchasePrice` | integer | no | stored in cents — for insurance/depreciation |
| `warrantyExpiresAt` | integer (timestamp) | no | basis for future warranty expiry alerts |
| `condition` | text enum | no | new, good, fair, poor, needs_replacement |
| `color` | text | no | "Stainless steel", "White" |
| `dimensions` | text | no | freetext — "36W x 70H x 29D inches" |
| `notes` | text | no | freetext |
| `createdAt` | integer (timestamp) | yes | auto |
| `updatedAt` | integer (timestamp) | yes | auto |

Only `name` is required to create an item. Everything else is optional — the form should feel light. Users fill in details over time as they find model numbers, dig up receipts, etc.

### Modified table: `maintenanceItems`

Add column:
- `inventoryItemId` — text, nullable, FK → `inventoryItems.id` with `ON DELETE SET NULL`

SET NULL (not cascade) because deleting an inventory item shouldn't destroy its maintenance schedules. The schedules continue as standalone items.

### Modified enums (entity linking)

- `documentLinks.entityType` enum adds `"inventory_item"`
- `contractorLinks.entityType` enum adds `"inventory_item"`

No new linking tables needed — the existing `documentLinks` and `contractorLinks` tables handle inventory items via the `entityType` + `entityId` pattern.

---

## Core Types

### New enum: `INVENTORY_CATEGORIES`

```typescript
export const INVENTORY_CATEGORIES = [
  "hvac", "plumbing", "electrical", "roofing",
  "appliance", "fixture", "structural", "exterior",
  "safety", "other",
] as const;
export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];
```

### New enum: `INVENTORY_CONDITIONS`

```typescript
export const INVENTORY_CONDITIONS = [
  "new", "good", "fair", "poor", "needs_replacement",
] as const;
export type InventoryCondition = (typeof INVENTORY_CONDITIONS)[number];
```

### New type: `InventoryItem`

```typescript
export interface InventoryItem {
  id: string;
  homeId: string;
  name: string;
  category: InventoryCategory | null;
  location: string | null;
  manufacturer: string | null;
  modelNumber: string | null;
  serialNumber: string | null;
  installDate: Date | null;
  purchasePrice: number | null;
  warrantyExpiresAt: Date | null;
  condition: InventoryCondition | null;
  color: string | null;
  dimensions: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}
```

### Modified type: `MaintenanceItem`

Add: `inventoryItemId: string | null`

### Modified enums for entity linking

`DocumentLink.entityType` and `ContractorLink.entityType` expand to include `"inventory_item"`.

---

## Sync

### New sync collection: `inventoryItems`

Follows the established pattern exactly:
- Drizzle schema in `packages/db/src/schema/inventory.ts`
- Sync collection in `apps/web/src/lib/db/collections/inventory.ts`
- `createInventoryCollection()` with serialize/deserialize (dates as unix ms, price as integer cents)
- Registered in `DbProvider` as `inventoryItems`
- `useInventoryItems()` hook in `hooks.ts`
- Synced table name: `"inventory_items"`
- Supports insert, update, delete

### Modified sync collection: `maintenanceItems`

Serializer/deserializer adds `inventoryItemId` field (string or null, no date conversion needed).

---

## UI

### Navigation

- Add "Inventory" to sidebar nav items between Maintenance and Plants
- Icon: `Package` from Lucide (a box — represents a physical thing)
- Mobile bottom nav: replace "Plants" with "Inventory" (inventory is more core to the encyclopedia than plants), move Plants to accessible via the sidebar/settings or a "More" future pattern

### Inventory list page: `/inventory`

Follows the tasks/maintenance page pattern:
- H1: "Inventory" — `text-3xl font-light text-aether-text tracking-[-0.02em]`
- Subtitle: "{n} items in the home"
- Add button: `Button variant="anchor" size="pill-sm"` — "Add an item"
- Items grouped by `location`. Group header is the location name (text-sm font-normal). Items with no location grouped under "Ungrouped"
- Each group renders as a `rounded-2xl bg-card px-5 whisper-lift` card
- Empty state: "Nothing tracked yet. The water heater, the furnace, the fridge — start with whatever's most important."

### Inventory item row (within group card)

- Left: category icon (Lucide icon mapped to category enum — see mapping below)
- Center top: `name` (font-normal text-aether-text)
- Center bottom: manufacturer + model number in muted text, separated by " · "
- Right: condition badge as a small pill if set (`bg-aether-mint-soft` for new/good, `bg-aether-stone-high` for fair, `bg-aether-overdue-bg` for poor/needs_replacement)
- Row spacing: `py-4 first:pt-5 last:pb-5` (no dividers, consistent with rest of app)
- Click navigates to `/inventory/[id]` (not a sheet)

**Category → icon mapping:**

| Category | Lucide Icon |
|---|---|
| hvac | `Wind` |
| plumbing | `Droplets` |
| electrical | `Zap` |
| roofing | `Home` |
| appliance | `Refrigerator` |
| fixture | `Lamp` |
| structural | `Columns3` |
| exterior | `Trees` |
| safety | `ShieldCheck` |
| other | `Package` |

### Inventory detail page: `/inventory/[id]`

Full page (not a sheet — too many fields for a narrow slide-over). Accessed by clicking a row or navigating directly.

**Layout:**
- Back link: "← Inventory" at top
- H1: editable name via `EditableField` — `text-3xl font-light tracking-[-0.02em]`
- Below name: category pill + condition pill (editable inline)
- Two-column grid for detail fields (collapses to single column on mobile)

**Sections:**

1. **Identity** — location, manufacturer, model number, serial number, color, dimensions. All as `EditableField` rows. Two columns on desktop.

2. **Dates & value** — install date (date picker), warranty expiry (date picker with contextual "Expires in {n} days" / "Expired" label), purchase price (formatted as currency). Single column.

3. **Maintenance schedules** — list of maintenance items where `inventoryItemId` matches this item. Each shows title + interval + next due date. Empty state: "No maintenance scheduled for this item." Link to create a new maintenance item pre-linked to this inventory item.

4. **Documents** — existing `AttachCombobox` pattern for `entityType: "inventory_item"`. Shows linked documents with open/unlink actions. Empty state: "Nothing attached yet."

5. **Contractors** — same attach-combobox pattern. Empty state: "Nobody linked yet."

6. **Notes** — editable textarea via `EditableField`.

7. **Danger zone** — delete button at bottom. Muted text, hover-destructive. Confirms before deleting.

### Add inventory item sheet

Triggered by the "Add an item" button on the list page. Uses a Sheet (quick capture):

**Required fields:**
- Name (ghost input, placeholder "e.g. Kitchen refrigerator")

**Quick fields (visible by default):**
- Category (pill selector — wrapping flex row of 10 pills, like task priority)
- Location (ghost input, placeholder "e.g. Kitchen")
- Manufacturer (ghost input)
- Model number (ghost input)

**Expandable "More details" section:**
- Serial number, install date, purchase price, warranty expiry, condition, color, dimensions, notes

This keeps the initial form light (name + 4 optional fields) while allowing full detail entry for users who have everything in front of them.

Submit: "Add it" (anchor pill). Cancel: "Cancel" (whisper pill).

After submit: navigate to the new item's detail page at `/inventory/[id]`.

### Maintenance detail sheet integration

When viewing a maintenance item detail sheet:
- If `inventoryItemId` is set: show a linked-item row at the top of the sheet, below the title. Shows inventory item name + manufacturer, tappable → navigates to `/inventory/[id]`.
- If `inventoryItemId` is null: no change.

### Add maintenance item sheet integration

Add an optional "Linked to" field:
- Combobox that searches existing inventory items by name
- Sets `inventoryItemId` on the new maintenance item
- Placeholder: "Link to an appliance (optional)"

---

## Voice (per VOICE.md)

- Page title: "Inventory"
- Empty state: "Nothing tracked yet. The water heater, the furnace, the fridge — start with whatever's most important."
- Add button: "Add an item"
- Submit: "Add it"
- Empty maintenance: "No maintenance scheduled for this item."
- Empty documents: "Nothing attached yet."
- Empty contractors: "Nobody linked yet."
- Delete confirmation: "Remove this item? Maintenance schedules linked to it will continue on their own."

---

## Migration

A single Drizzle migration covering:
1. `CREATE TABLE inventory_items` with all columns
2. `ALTER TABLE maintenance_items ADD COLUMN inventory_item_id text REFERENCES inventory_items(id) ON DELETE SET NULL`
3. Update of `documentLinks` and `contractorLinks` entity type enums (note: SQLite text enums are app-enforced, not DB-enforced, so no actual ALTER needed for the linking tables — just update the Drizzle schema enum arrays and TypeScript types)

---

## Out of scope (future phases)

- Photo attachments on inventory items (needs R2 integration for item photos — Phase 2)
- Room/zone as a structured entity (currently freetext `location` — structured rooms in Phase 2)
- Warranty expiry notifications (needs the notification system from Phase 1 item 3)
- QR code generation for Home Handoff labels
- Barcode/product scanning (Centriq-style)
- Bulk import from spreadsheet
