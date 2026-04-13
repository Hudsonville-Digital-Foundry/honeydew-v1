# Contractors Design

## Goal

Build the M3 contractor rolodex: a simple list of service providers scoped to a home, with inline-editable contact cards and bidirectional entity linking (contractor ↔ task, contractor ↔ maintenance, contractor ↔ document).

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

Only `name` is required. All other fields are optional.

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
- `(home_id, entity_type, entity_id)` — entity-side queries (find contractors for a task/maintenance item)

Unique constraint on `(contractor_id, entity_type, entity_id)` — prevents duplicate links.

`entity_id` has no FK — same polymorphic pattern as `document_links`. Cascade on `contractor_id` and `home_id` handles cleanup automatically.

### Document ↔ contractor linking

Reuses the existing `document_links` table. The `entity_type = 'contractor'` value is already in the enum. No schema changes needed — the document detail sheet just needs to be updated to resolve contractor names and include contractors in its attach combobox.

---

## API Routes

All routes verify home membership before any read or write.

### Contractors CRUD

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/contractors?homeId=xxx` | List all contractors for a home |
| `POST` | `/api/contractors` | Create `{ name, company?, phone?, email?, specialty?, notes?, lastServiceDate? }` |
| `PATCH` | `/api/contractors/[id]` | Update one or more fields (field-by-field inline saves) |
| `DELETE` | `/api/contractors/[id]` | Delete contractor and cascade links |

### Contractor links

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/contractor-links?contractorId=xxx` | All task/maintenance links for a contractor |
| `GET` | `/api/contractor-links?homeId=xxx&entityType=task&entityId=yyy` | Contractors linked to a specific entity |
| `POST` | `/api/contractor-links` | Create link `{ contractorId, entityType, entityId }` — derives `homeId` from contractor record |
| `DELETE` | `/api/contractor-links/[id]` | Remove a link |

---

## UI Components

### File map

**Created:**
- `packages/db/src/schema/contractors.ts` — Drizzle schema
- `packages/db/migrations/0004_add_contractors.sql` — SQL migration
- `packages/db/migrations/0005_add_contractor_links.sql` — SQL migration
- `apps/web/src/app/api/contractors/route.ts` — GET + POST
- `apps/web/src/app/api/contractors/[id]/route.ts` — PATCH + DELETE
- `apps/web/src/app/api/contractor-links/route.ts` — GET (by contractorId or entity) + POST
- `apps/web/src/app/api/contractor-links/[id]/route.ts` — DELETE
- `apps/web/src/components/editable-field.tsx` — shared inline-edit component
- `apps/web/src/app/(app)/contractors/_components/contractor-row.tsx`
- `apps/web/src/app/(app)/contractors/_components/add-contractor-sheet.tsx`
- `apps/web/src/app/(app)/contractors/_components/contractor-detail-sheet.tsx`

**Modified:**
- `packages/db/src/schema/index.ts` — export new schemas
- `apps/web/src/app/(app)/contractors/page.tsx` — implement page (currently placeholder)
- `apps/web/src/app/(app)/tasks/_components/task-detail-sheet.tsx` — add Contractors section
- `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx` — add Contractors section
- `apps/web/src/app/(app)/documents/_components/document-detail-sheet.tsx` — add contractor to attach combobox

---

### Contractors list page (`contractors/page.tsx`)

Same structure as the documents page:
- Header: "Contractors" title + "Add contractor" button
- Loading skeleton (3 placeholder rows)
- Empty state with icon and prompt
- Plain scrollable list using `ContractorRow`
- `selectedContractor: ContractorRecord | null` state
- Renders `ContractorDetailSheet` when a contractor is selected

TanStack Query key: `["contractors", homeId]`

### ContractorRow

```typescript
type ContractorRecord = {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  specialty: string | null;
  notes: string | null;
  lastServiceDate: string | Date | null;
  createdAt: string | Date;
  updatedAt: string | Date;
};
```

- Left: name (bold), specialty + company as subtext
- Right: last service date (short format) if set
- Delete button on hover, `e.stopPropagation()`
- `role="button"`, `tabIndex={0}`, `cursor-pointer`, `onKeyDown` Enter handler
- Calls `onDeleted()` after successful `DELETE /api/contractors/[id]`

### AddContractorSheet

Form fields: name (required), company, phone, email, specialty. Notes and last service date are omitted — easier to fill via the detail sheet after creation.

On submit: `POST /api/contractors`, invalidates `["contractors", homeId]`, closes sheet.

### ContractorDetailSheet

**Inline editing via `EditableField`:**
- name, company, phone, email, specialty — single-line text
- notes — textarea
- last service date — date input

Each field saves independently on blur or Enter via `PATCH /api/contractors/[id] { fieldName: value }`. Escape reverts to previous value. Invalidates `["contractors", homeId]` on success.

**Derived "Last linked service"** (read-only):
- Fetches contractor's linked maintenance items via `GET /api/contractor-links?contractorId=xxx`
- Resolves maintenance items from `useMaintenanceItems()` TanStack DB hook
- Displays the most recent `lastCompletedAt` across linked items, or "—" if none

**Linked entity sections** (below a Separator):
- **Tasks** — fetches `GET /api/contractor-links?contractorId=xxx` (filtered to `entity_type=task`), resolves names from `useTasks()`, `AttachCombobox` for linking
- **Maintenance** — same, filtered to `entity_type=maintenance_item`, resolves from `useMaintenanceItems()`
- **Documents** — fetches `GET /api/document-links?homeId=xxx&entityType=contractor&entityId=cid`, resolves doc names from `["documents", homeId]` cache, `AttachCombobox` for linking (creates via `POST /api/document-links`)

Query key: `["contractor-links", "contractor", contractorId]` for the contractor's own links.

**Delete button** at the bottom: confirm dialog → `DELETE /api/contractors/[id]` → `onDeleted()` → sheet closes, page refetches.

---

### `EditableField` component (`src/components/editable-field.tsx`)

```typescript
type Props = {
  value: string | null;
  onSave: (value: string) => Promise<void>;
  placeholder?: string;
  type?: "text" | "textarea" | "date";
  className?: string;
};
```

Behavior:
- **Idle**: renders value as text, or placeholder in muted style if empty. Click anywhere on the field enters edit mode.
- **Editing**: renders `<input>` or `<textarea>` with the current value. Auto-focuses on enter.
- **Blur or Enter**: calls `onSave(newValue)`. Shows brief saving state (opacity reduction). Reverts to idle.
- **Escape**: reverts to previous value without saving, returns to idle.
- **Save error**: shows inline error message, stays in editing mode.

Uses `useRef + useEffect` for auto-focus (not `autoFocus` — Biome a11y lint).

---

### Additions to existing sheets

**`TaskDetailSheet`** — add "Contractors" section below Documents:
- Fetch: `GET /api/contractor-links?homeId=${homeId}&entityType=task&entityId=${task.id}`
- Query key: `["contractor-links", "entity", "task", task.id]`
- Resolve names from `["contractors", homeId]` TanStack Query cache (fetched if not already loaded)
- `AttachCombobox` creates via `POST /api/contractor-links`, invalidates `["contractor-links"]`

**`MaintenanceDetailSheet`** — same pattern with `entityType=maintenance_item`.

**`DocumentDetailSheet`** — add contractors to the attach combobox:
- Fetch contractors via `["contractors", homeId]` cache (same shared key)
- Add `contractor::${id}` composite IDs to combobox items alongside existing `task::${id}` and `maintenance_item::${id}`
- Existing link fetching already returns contractor-type links — update the name resolution to handle `contractor` entity type

---

## Data Flow

1. User clicks a contractor row → `ContractorDetailSheet` opens
2. Sheet mounts → fetches `GET /api/contractor-links?contractorId=xxx` (one request)
3. Entity names resolved from already-loaded TanStack DB / Query caches
4. User edits a field → blur → `PATCH /api/contractors/[id]` → field returns to idle, `["contractors", homeId]` invalidated
5. User opens attach combobox → options from already-loaded caches (no extra request)
6. User selects → `POST /api/contractor-links` → `["contractor-links"]` prefix invalidated
7. User clicks X on a link → `DELETE /api/contractor-links/[id]` → same invalidation

---

## Authorization

All contractor operations require the requesting user to be a member of the home the contractor belongs to. Verified via `home_members` in each route. The `PATCH` route accepts partial updates — only fields present in the request body are updated.
