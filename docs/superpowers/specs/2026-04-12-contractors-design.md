# Contractors Design

## Goal

Build the M3 contractor rolodex: a simple list of service providers scoped to a home, with inline-editable contact cards and bidirectional entity linking (contractor ↔ task, contractor ↔ maintenance, contractor ↔ document).

All data is offline-first. Contractor CRUD, document links, and contractor links are all TanStack DB collections synced via the Durable Object — not REST API calls. Documents themselves stay REST (file upload/download requires R2 and is inherently online).

This plan also fixes a gap from M2: `document_links` was built as REST and is refactored into a TanStack DB collection here.

---

## Data Model

### New table: `contractors`

```sql
contractors (
  id                text PRIMARY KEY,
  home_id           text NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
  name              text NOT NULL,
  company           text,
  phone             text,
  email             text,
  specialty         text,
  notes             text,
  last_service_date integer,   -- Unix ms timestamp, manually set
  created_at        integer NOT NULL,
  updated_at        integer NOT NULL
)
```

Only `name` is required.

### New table: `contractor_links`

```sql
contractor_links (
  id            text PRIMARY KEY,
  contractor_id text NOT NULL REFERENCES contractors(id) ON DELETE CASCADE,
  entity_type   text NOT NULL,  -- 'task' | 'maintenance_item'
  entity_id     text NOT NULL,
  home_id       text NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
  created_at    integer NOT NULL
)
```

Indexes:
- `(contractor_id)` — contractor-side queries
- `(home_id, entity_type, entity_id)` — entity-side queries

Unique constraint on `(contractor_id, entity_type, entity_id)`.

### Existing `document_links` table — no schema changes

The table is correct. Only the client-side access pattern changes: REST API calls are replaced by a TanStack DB collection. The `entity_type = 'contractor'` stub is already present and activates automatically once the contractors collection exists.

---

## Local DB Layer

All three new collections follow the same pattern as `tasks` and `maintenance_items`:
`serialize`/`deserialize` functions + `createCollection` with `onInsert`/`onUpdate`/`onDelete` push handlers.

### New types in `packages/core/src/types.ts`

```typescript
export interface Contractor {
  id: string;
  homeId: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  specialty: string | null;
  notes: string | null;
  lastServiceDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentLink {
  id: string;
  documentId: string;
  entityType: "task" | "maintenance_item" | "contractor";
  entityId: string;
  homeId: string;
  createdAt: Date;
}

export interface ContractorLink {
  id: string;
  contractorId: string;
  entityType: "task" | "maintenance_item";
  entityId: string;
  homeId: string;
  createdAt: Date;
}
```

### New collection files

**`apps/web/src/lib/db/collections/contractors.ts`**
- Table name: `"contractors"`
- Serialize: all fields including `toTs(lastServiceDate)`, `toTs(updatedAt)`
- Deserialize: `fromTs` for dates

**`apps/web/src/lib/db/collections/document-links.ts`**
- Table name: `"document_links"`
- No `updatedAt` — links are insert/delete only, no updates
- `onDelete` pushes delete mutation; no `onUpdate` handler needed

**`apps/web/src/lib/db/collections/contractor-links.ts`**
- Table name: `"contractor_links"`
- Same insert/delete-only pattern as document-links

### Updates to `apps/web/src/lib/db/provider.tsx`

Add to `DbCollections`:
```typescript
contractors: ContractorsCollection;
documentLinks: DocumentLinksCollection;
contractorLinks: ContractorLinksCollection;
```

Instantiate all three in `DbProvider` alongside tasks and maintenance.

### New hooks in `apps/web/src/lib/db/hooks.ts`

```typescript
export function useContractors(): { data: Contractor[]; collection: ContractorsCollection }
export function useDocumentLinks(): { data: DocumentLink[]; collection: DocumentLinksCollection }
export function useContractorLinks(): { data: ContractorLink[]; collection: ContractorLinksCollection }
```

Same `useState` + `subscribeChanges` pattern as `useTasks`.

---

## API Routes

The `/api/document-links` REST routes are **deleted** — reads and writes now go through the collection.

No REST routes for `contractor_links` either — collection only.

Contractors have no REST routes — collection only.

No new API routes in this feature. (Documents REST routes from M2 are untouched.)

---

## Removing the old REST routes

These files are **deleted** as part of this plan:
- `apps/web/src/app/api/document-links/route.ts`
- `apps/web/src/app/api/document-links/[id]/route.ts`

All UI components that called these endpoints are updated to use the collection.

---

## UI Components

### File map

**Created:**
- `packages/db/src/schema/contractors.ts`
- `packages/db/migrations/0004_add_contractors.sql`
- `packages/db/migrations/0005_add_contractor_links.sql`
- `apps/web/src/lib/db/collections/contractors.ts`
- `apps/web/src/lib/db/collections/document-links.ts`
- `apps/web/src/lib/db/collections/contractor-links.ts`
- `apps/web/src/components/editable-field.tsx`
- `apps/web/src/app/(app)/contractors/_components/contractor-row.tsx`
- `apps/web/src/app/(app)/contractors/_components/add-contractor-sheet.tsx`
- `apps/web/src/app/(app)/contractors/_components/contractor-detail-sheet.tsx`

**Modified:**
- `packages/core/src/types.ts` — add `Contractor`, `DocumentLink`, `ContractorLink`
- `packages/db/src/schema/index.ts` — export new schemas
- `apps/web/src/lib/db/hooks.ts` — add `useContractors`, `useDocumentLinks`, `useContractorLinks`
- `apps/web/src/lib/db/provider.tsx` — wire three new collections
- `apps/web/src/app/(app)/contractors/page.tsx` — implement (currently placeholder)
- `apps/web/src/app/(app)/documents/_components/document-detail-sheet.tsx` — switch from `useQuery` to `useDocumentLinks()`, add contractor attach support
- `apps/web/src/app/(app)/tasks/_components/task-detail-sheet.tsx` — switch from `useQuery` to `useDocumentLinks()`, add Contractors section using `useContractorLinks()`
- `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx` — same as task sheet

**Deleted:**
- `apps/web/src/app/api/document-links/route.ts`
- `apps/web/src/app/api/document-links/[id]/route.ts`

---

### Contractors list page (`contractors/page.tsx`)

Same structure as the documents page:
- Header: "Contractors" title + "Add contractor" button
- Loading skeleton (3 placeholder rows)
- Empty state with icon + prompt
- Plain scrollable list using `ContractorRow`
- `selectedContractor: Contractor | null` state → opens `ContractorDetailSheet`

Data: `const { data: contractors } = useContractors()`

### ContractorRow

- Left: name (bold), specialty + company as subtext
- Right: last service date (short format) if set
- Delete button on hover, `e.stopPropagation()`
- `role="button"`, `tabIndex={0}`, `cursor-pointer`, `onKeyDown` Enter handler
- Delete: `collection.delete(id)`, calls `onDeleted()` after `isPersisted`

### AddContractorSheet

Fields: name (required), company, phone, email, specialty. Notes and last service date added via the detail sheet.

Submit: `collection.insert(draft => { draft.id = crypto.randomUUID(); ... })`, closes sheet.

### ContractorDetailSheet

**Inline editing via `EditableField`:**
- name, company, phone, email, specialty — `type="text"`
- notes — `type="textarea"`
- last service date — `type="date"`

Each `onSave` calls `collection.update(contractor.id, draft => { draft[field] = value; draft.updatedAt = new Date(); })`.

**Derived "Last linked service"** (read-only):
- `const contractorLinks = useContractorLinks().data.filter(l => l.contractorId === contractor.id && l.entityType === "maintenance_item")`
- `const { data: maintenanceItems } = useMaintenanceItems()`
- Display most recent `lastCompletedAt` from matching items, or "—"

**Linked entity sections** (below Separator):

*Tasks:*
- `contractorLinks.filter(l => l.entityType === "task")`
- Names resolved from `useTasks().data`
- Attach: `contractorLinksCollection.insert(draft => { draft.contractorId = contractor.id; draft.entityType = "task"; draft.entityId = selectedTaskId; ... })`
- Unlink: `contractorLinksCollection.delete(linkId)`

*Maintenance:*
- Same, `entityType === "maintenance_item"`, names from `useMaintenanceItems().data`

*Documents:*
- `useDocumentLinks().data.filter(l => l.entityType === "contractor" && l.entityId === contractor.id)`
- Names resolved from `["documents", homeId]` TanStack Query cache (documents stay REST)
- Attach: `documentLinksCollection.insert(...)`, Unlink: `documentLinksCollection.delete(...)`

**Delete:** `contractorsCollection.delete(contractor.id)` → `onDeleted()` → sheet closes.

---

### `EditableField` (`apps/web/src/components/editable-field.tsx`)

```typescript
type Props = {
  value: string | null;
  onSave: (value: string) => void;   // sync — collection mutations are synchronous + optimistic
  placeholder?: string;
  type?: "text" | "textarea" | "date";
  className?: string;
};
```

- **Idle**: text value, or muted placeholder if empty. Click → edit mode.
- **Editing**: `<input>` or `<textarea>`, auto-focused via `useRef + useEffect`.
- **Blur or Enter**: calls `onSave(newValue)`, returns to idle.
- **Escape**: reverts, returns to idle.

No async/error state — collection mutations are optimistic and sync happens in the background.

---

### Updated detail sheets

All three existing detail sheets are simplified significantly. The `useQuery` calls for links and the `fetch` mutation calls are replaced by collection hooks.

**Pattern for document links in each sheet:**

```typescript
// Before (REST):
const { data: links } = useQuery(["document-links", ...], async () => fetch(...))
await fetch("/api/document-links", { method: "POST", body: ... })
queryClient.invalidateQueries({ queryKey: ["document-links"] })

// After (collection):
const { data: allLinks, collection: documentLinksCollection } = useDocumentLinks()
const links = allLinks.filter(l => l.entityType === "task" && l.entityId === task.id)
documentLinksCollection.insert(draft => { draft.id = crypto.randomUUID(); ... })
documentLinksCollection.delete(linkId)
```

No `linking` loading state, no `error` state, no `queryClient` needed for link operations.

**`DocumentDetailSheet`** — filter: `l.documentId === doc.id`. Add contractor resolution: for `entityType === "contractor"` links, resolve names from `useContractors().data`. Add `contractor::${id}` items to the attach combobox.

**`TaskDetailSheet`** — filter document links: `l.entityType === "task" && l.entityId === task.id`. Add Contractors section: filter contractor links + `useTasks` names + `AttachCombobox`.

**`MaintenanceDetailSheet`** — same as task sheet, `entityType === "maintenance_item"`.

---

## Data Flow

**Reading links (all sheets):**
1. Sheet opens — data already in local collection (no fetch)
2. Filter collection in memory for the relevant entity
3. Resolve names from other in-memory collections

**Writing links:**
1. User selects from combobox → `collection.insert(draft => ...)` → UI updates immediately (optimistic)
2. Sync engine receives mutation in background, writes to D1
3. No invalidation needed — collection state is reactive

**Contractor field edits:**
1. User edits field, blurs → `collection.update(id, draft => ...)` → immediate UI update
2. Sync in background

---

## Authorization

Link creation verifies the user belongs to the relevant home via the sync engine's home-scoped Durable Object — the same authorization that guards all collection mutations. No per-route auth checks needed since the REST routes are removed.
