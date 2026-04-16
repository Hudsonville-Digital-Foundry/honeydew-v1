# Warranty Expiry Tracking — Design Spec

**Goal:** Track multiple warranties per inventory item (manufacturer, extended, service plans) with expiry dates, provider info, and linked documents. Surface expiring warranties on the dashboard and in the weekly email digest.

---

## Data Model

### New table: `warranties`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | UUID |
| `inventoryItemId` | text FK → inventoryItems.id | cascade delete |
| `homeId` | text FK → homes.id | cascade delete — sync collection pattern |
| `name` | text NOT NULL | "Manufacturer warranty", "Best Buy Protection Plan" |
| `provider` | text | nullable — "Samsung", "Best Buy", "Home Depot" |
| `expiresAt` | timestamp NOT NULL | when the warranty expires |
| `documentId` | text FK → documents.id | nullable, SET NULL — link to the warranty document |
| `notes` | text | nullable — service number, claim URL, policy terms |
| `createdAt` | timestamp NOT NULL | auto |
| `updatedAt` | timestamp NOT NULL | auto |

### Modified: `inventoryItems`

Drop the `warrantyExpiresAt` column. This is a pre-production app with no live data — clean removal via table recreation in the migration.

### Modified: core types

- Remove `warrantyExpiresAt` from `InventoryItem` interface
- Add `Warranty` interface

---

## Core Types

### New type: `Warranty`

```typescript
export interface Warranty {
  id: string;
  inventoryItemId: string;
  homeId: string;
  name: string;
  provider: string | null;
  expiresAt: Date;
  documentId: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}
```

### Modified: `InventoryItem`

Remove: `warrantyExpiresAt: Date | null`

---

## Sync

### New sync collection: `warranties`

Standard pattern: Drizzle schema → sync collection → DbProvider → `useWarranties()` hook. Table name: `"warranties"`. Supports insert, update, delete.

### Modified: inventory sync collection

Remove `warrantyExpiresAt` from serialize/deserialize.

---

## Migration

Single Drizzle migration covering:
1. `CREATE TABLE warranties` with all columns + FKs
2. Table recreation for `inventory_items` dropping the `warranty_expires_at` column (Drizzle handles SQLite column drops via table recreation)

---

## UI

### Inventory detail page: Warranties section

Replace the single "Warranty expires" EditableField in the Dates & value section with a full "Warranties" section (after Dates & value, before Maintenance schedules).

**Content:**
- List of warranties for this item, each showing:
  - Name (font-normal) + provider (text-xs text-aether-text-muted) on the left
  - Expiry label on the right: "Expires in {n}d" (normal) / "Expires in {n}d" with `text-aether-overdue` if ≤30d / "Expired {n}d ago" (`text-aether-overdue`)
  - Linked document name if `documentId` is set (small link, tappable)
  - Notes shown below if set (text-xs, truncated)
  - Delete button (Trash2, hover destructive)

**Add warranty form:** "Add a warranty" whisper button reveals inline form:
- Name (required, ghost input, placeholder "e.g. Manufacturer warranty")
- Provider (optional, ghost input, placeholder "e.g. Samsung")
- Expires (required, date input)
- Document (optional, select from documents with category "warranty" linked to this home)
- Notes (optional, ghost textarea)
- "Add" anchor pill-sm + "Cancel" whisper

**Empty state:** "No warranties tracked. Add a manufacturer warranty, service plan, or extended coverage."

### Inventory add-item sheet

Remove the warranty expiry date field from the "More details" expandable section (it was there from the original inventory spec).

### Dashboard: Warranty watch section

New section on the dashboard between open tasks and recent activity. Only renders if there are warranties to show.

**Query:** All warranties where `expiresAt` is within 90 days from now OR expired within the last 30 days. Join with inventory items for the item name.

**Each row:**
- ShieldCheck icon (text-aether-overdue if ≤30d or expired, text-aether-text-muted otherwise)
- Inventory item name + warranty name (e.g. "Dishwasher — Manufacturer warranty")
- Expiry label

**Section:** icon `ShieldCheck`, title "Warranty watch", "See all →" links to `/inventory`.

### Inventory list row: warranty indicator

On the inventory row component, if any warranty for this item is expiring within 90 days or already expired, show a small `ShieldCheck` icon next to the condition badge. Use `text-aether-overdue` if ≤30d/expired, `text-aether-due-soon` if 31-90d.

### Weekly digest: Warranties section

Add to the notifications Worker's `digest.ts`:
- Query warranties expiring within 90 days or expired within 30 days for each home
- Join with inventory items for item name
- Add a "Warranties" section to the email template (between existing content and stats)
- Format: "{item name} {warranty name} — expires in {n} days" or "expired {n} days ago"

Add to `HomeDigest` type:
```typescript
expiringWarranties: { itemName: string; warrantyName: string; daysUntil: number }[];
```

Skip the section if empty.

---

## Voice

- Section header: "Warranties"
- Empty state: "No warranties tracked. Add a manufacturer warranty, service plan, or extended coverage."
- Add button: "Add a warranty"
- Dashboard section: "Warranty watch"
- Expiry labels:
  - Future, >90d: show date ("Mar 2029")
  - Future, 31-90d: "Expires in {n}d"
  - Future, ≤30d: "Expires in {n}d" (overdue color)
  - Expired: "Expired {n}d ago" (overdue color)
- Digest: "Your dishwasher manufacturer warranty expires in 28 days."

---

## Out of scope

- Warranty claim flow (file a claim, track status)
- Auto-detection of warranty documents (match by name/content)
- Warranty cost tracking (what you paid for extended coverage)
- Push notifications for warranty expiry (email digest only for now)
