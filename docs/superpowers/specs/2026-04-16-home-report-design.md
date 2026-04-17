# Home Report — Design Spec

**Goal:** Generate a shareable, read-only view of the home's complete encyclopedia — profile, rooms, inventory with warranties, maintenance history, contractors, documents, and fixture plants. The foundation for the Home Handoff transfer protocol.

**Context:** The Home Handoff is a transfer of ownership — like a domain transfer, not a document export. The Home Report is the read-only "what" that gets reviewed before, during, and after a transfer. It's also useful standalone: share with contractors, inspectors, family members, or buyer's agents.

---

## Data Model

### New table: `homeReportLinks`

| Column | Type | Notes |
|---|---|---|
| `id` | text PK | UUID |
| `homeId` | text FK → homes.id | cascade delete |
| `createdByUserId` | text NOT NULL | who generated the link |
| `token` | text NOT NULL, unique | 32-byte hex token (same generation pattern as home invites) |
| `expiresAt` | timestamp NOT NULL | default 30 days from creation |
| `revokedAt` | timestamp | nullable — set when owner revokes |
| `createdAt` | timestamp NOT NULL | auto |

### Modified table: `plants`

Add `isFixture` column: `boolean, default false`. Fixtures (built-in planters, raised garden beds, mature trees) appear in the report. Portable plants (potted herbs, hanging baskets) do not.

---

## Core Types

### New type: `HomeReportLink`

```typescript
export interface HomeReportLink {
  id: string;
  homeId: string;
  createdByUserId: string;
  token: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}
```

### Modified type: `Plant`

Add: `isFixture: boolean`

---

## API Routes

### Report link management (auth required)

**`POST /api/report-links`** — create a new report link
- Body: `{ homeId }`
- Requires auth, owner role
- Generates 32-byte hex token, 30-day expiry
- Returns the link object with the full URL

**`GET /api/report-links?homeId=xxx`** — list active links
- Returns non-revoked, non-expired links for the home
- Requires auth + membership

**`PATCH /api/report-links/[id]`** — revoke a link
- Sets `revokedAt` to now
- Requires auth, owner role

### Report data (public, no auth)

**`GET /api/report/[token]`** — return home data for the report page
- Public endpoint, no auth required
- Looks up token in `homeReportLinks`
- Returns 404 if not found, 410 if expired or revoked
- Queries D1 for all report data (see Report Content below)
- Returns JSON

---

## Report Content

### Included

| Section | Data | Source |
|---|---|---|
| **Home profile** | Type, year, sqft, beds/baths, heating/cooling/roof, climate zone, address | `homes` table |
| **Rooms** | Name, floor | `rooms` table |
| **Inventory** | Name, manufacturer, model, serial, condition, install date, color, dimensions — grouped by room | `inventoryItems` joined with `rooms` |
| **Warranties** | Name, provider, expiry date | `warranties` joined with `inventoryItems` |
| **Maintenance schedules** | Title, interval, next due date, linked inventory item name | `maintenanceItems` joined with `inventoryItems` |
| **Maintenance history** | Title, date completed, contractor name, notes | `maintenanceCompletions` joined with `maintenanceItems` and `contractors` — **no costs** |
| **Contractors** | Name, company, phone, email, specialty | `contractors` table |
| **Documents** | Name, category, upload date | `documents` table — **metadata only, no file download** |
| **Fixture plants** | Name, species, type, location/room | `plants` where `isFixture = true` |

### Excluded

- **Document files** — security risk (leases, insurance)
- **Member names/emails** — privacy
- **Tasks/chores** — about the inhabitants, not the home
- **Portable plants** — personal property, doesn't transfer
- **Maintenance completion costs** — reserved for the transfer protocol (Spec B)

---

## Public Report Page: `/report/[token]`

A server-rendered Next.js page. No auth required. No DbProvider needed — this is a server component that reads from D1 directly (or calls the report API internally).

### Layout

Aether Mist styling. Max-width 800px, centered. `@media print` CSS for clean PDF output.

**Sections in order:**

1. **Header** — "honeydew" wordmark + HomePulse. Home name, address below.

2. **Home profile** — two-column grid of key facts: type, year built, sqft, beds/baths, lot size, heating, cooling, roof, climate zone. Only shows fields that have values.

3. **Rooms & inventory** — each room as a section header, its inventory items listed below. Each item shows name, manufacturer · model, condition badge, install date, warranties (inline: name + expiry). Items with no room listed under "Other".

4. **Maintenance** — schedules listed with title, interval label, next due date, linked inventory item if any. Below: chronological completion history (date, title, contractor name, notes — no costs).

5. **Contractors** — list with name, company, phone, email, specialty, last service date.

6. **Documents** — list with name, category badge, upload date. No download links.

7. **Plants** — fixture plants only. Name, species, type, room.

8. **Footer** — "This report was generated by Honeydew — the quiet operating system for your home." + generation date + "Report expires {date}."

### Print styling

`@media print` rules:
- Hide the header nav (just the wordmark)
- Remove shadows and glass effects
- Force white background
- Page breaks before major sections
- Reduce font sizes slightly for paper

### Voice

- Page title: `{home name} — Home Report`
- Header: plain, no marketing
- Empty sections: omitted entirely (don't show "No contractors" — just skip the section)
- Footer: "This report was generated by Honeydew — the quiet operating system for your home."

---

## Settings UI: Report Links section

New section in settings page — below Rooms section (or after it, before Members).

**Component:** `ReportLinksSection` (client component)

**Layout:**
- Section header: "Home report" (text-xs font-medium tracking)
- Card with existing active links (non-revoked, non-expired)
- Each link row: "Created {date}" + "Expires in {n}d" + copy-link icon button + revoke button (Trash2, hover destructive)
- "Generate a shareable link" anchor pill button at the bottom
- Empty state: "No active report links. Generate one to share a read-only view of your home."

**Behavior:**
- Generate: POST /api/report-links → new link appears in list, auto-copies URL to clipboard
- Copy: copies the report URL to clipboard, brief "Copied" toast or visual feedback
- Revoke: PATCH /api/report-links/[id] → link removed from list

**Data:** Server-rendered — the settings page already loads data server-side. Load report links alongside members/invites in the settings page's `Promise.all`.

---

## Plant isFixture UI

Small addition to the plant add sheet and detail sheet:

- Add a toggle/checkbox: "This plant is a permanent fixture" with help text "Built-in planters, raised beds, and mature trees — things that stay with the home."
- Defaults to false
- In the plant detail sheet, show as an editable toggle

---

## Migration

Single Drizzle migration:
1. `CREATE TABLE home_report_links` with all columns + unique index on token
2. `ALTER TABLE plants ADD COLUMN is_fixture integer DEFAULT 0` (SQLite boolean)

---

## No sync for report links

Report links are server-managed (like home invites). CRUD via API routes, loaded server-side in settings. Not synced via Durable Objects — they're administrative records, not collaborative data.

Plant `isFixture` IS synced — it's a field on the plants sync collection, same as other plant fields.

---

## Out of scope

- Transfer protocol (Spec B — initiation, review, confirmation, middleman)
- PDF generation (browser print-to-PDF covers this)
- Document file access in the report
- Cost data in the report (transfer only)
- Report customization (choose which sections to include)
- Report analytics (who viewed, when)
