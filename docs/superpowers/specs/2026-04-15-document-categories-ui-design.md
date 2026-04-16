# Document Categories UI — Design Spec

**Goal:** Surface the existing `category` column on documents with filtering, display, and editing UI. Clean up the documents page to match Aether Mist while touching the files.

---

## Data Model

Already shipped. The `documents` table has a `category` column (text enum: warranty, manual, lease, insurance, receipt, inspection, permit, other). The `DOCUMENT_CATEGORIES` enum and `DocumentCategory` type exist in `@honeydew/core`.

## API Changes

### Modified: `GET /api/documents?homeId=xxx`

Already returns all columns including `category`. No change needed.

### Modified: `POST /api/documents`

Accept optional `category` field in the multipart form data. If provided, store it on the document record.

### New: `PATCH /api/documents/[id]`

Update a document's category. Body: `{ category: string | null }`. Requires auth + home membership. Returns updated document.

## Type Changes

The `DocumentRecord` type used in the UI files (`page.tsx`, `document-row.tsx`, `document-detail-sheet.tsx`) needs `category: string | null` added.

## UI Changes

### Filter bar on documents page

Row of pill buttons above the document list: "All" + one per category. Tapping filters the list. Active filter gets `bg-aether-mint-soft text-aether-forest-deep`, inactive gets `bg-aether-stone-high text-aether-text hover:bg-aether-stone`. "All" is the default. Horizontal scroll on mobile if pills overflow.

### Category badge on document row

Small pill to the right of the file metadata line showing the category label if set. Uses the same `bg-aether-stone-high text-aether-text-muted` styling as the plant type badge.

### Category selector in detail sheet

Below the file info section, a row of category pills (same pill-selector pattern as inventory categories). Tapping calls `PATCH /api/documents/[id]` to persist. Shows current category as selected.

### Category on upload

Optional select in the upload zone form data. When present, passed through to `POST /api/documents`.

### Aether Mist cleanup (while touching files)

- Documents list card: `border rounded-lg` → `rounded-2xl whisper-lift` (no border)
- Remove `<Separator />` between document rows → use `py-4 first:pt-5 last:pb-5` spacing
- Empty state: remove border, use Aether styling
- Loading skeleton: remove border, match Aether card styling
- `font-medium` on document name → `font-normal`
- Detail sheet header label styling → Aether text-xs font-medium tracking

## Voice

- Category labels: capitalize first letter ("Warranty", "Manual", "Lease", etc.)
- Empty filtered state: "No {category} documents." (e.g. "No warranty documents.")
- Upload category placeholder: "Category (optional)"

## Out of scope

- Bulk categorization (select multiple → assign category)
- Auto-categorization based on filename/content
- Category-based document grouping (like inventory groups by location)
