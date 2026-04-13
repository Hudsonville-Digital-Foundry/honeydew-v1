# Entity Linking Design

## Goal

Allow documents to be linked to tasks, maintenance items, and contractors (stub). Links are bidirectional — you can attach a document from the entity's detail sheet or attach an entity from the document's detail sheet.

## Data Model

### New table: `document_links`

```sql
document_links (
  id          text PRIMARY KEY,
  document_id text NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  entity_type text NOT NULL,  -- 'task' | 'maintenance_item' | 'contractor'
  entity_id   text NOT NULL,
  home_id     text NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
  created_at  integer NOT NULL  -- Unix ms timestamp
)
```

Indexes:
- `(home_id, entity_type, entity_id)` — entity-side queries
- `(document_id)` — document-side queries

`home_id` is denormalized onto the link row to allow single-table queries from either direction without joining through documents.

`entity_id` has no FK — it references whichever entity type is named. Orphan cleanup happens in each entity's delete handler (delete the document link before or alongside deleting the entity). Cascade on `document_id` and `home_id` handles those sides automatically.

## API Routes

All routes verify home membership before any read or write.

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/document-links` | Create a link `{ documentId, entityType, entityId }` |
| `DELETE` | `/api/document-links/[id]` | Remove a link |
| `GET` | `/api/document-links?documentId=xxx` | All links for a document (document detail sheet) |
| `GET` | `/api/document-links?homeId=xxx&entityType=task&entityId=yyy` | Links for a specific entity (entity detail sheets) |

## UI Components

### New detail sheets

All three sheets are opened by clicking a row. Existing action buttons (complete, delete, etc.) call `e.stopPropagation()` to avoid triggering the sheet.

**`apps/web/src/app/(app)/documents/_components/document-detail-sheet.tsx`**
- File name, type, size, date
- "Open" and "Delete" buttons
- "Linked to" section: fetches links via `GET /api/document-links?documentId=xxx`, resolves entity names from local TanStack DB collections (already in memory)
- Attach combobox: searches tasks and maintenance items by title, calls `POST /api/document-links` on select, invalidates links query

**`apps/web/src/app/(app)/tasks/_components/task-detail-sheet.tsx`**
- Title, description (read-only), status badge, priority, due date
- "Documents" section: fetches `GET /api/document-links?homeId=xxx&entityType=task&entityId=yyy`, resolves doc names from TanStack Query documents cache
- Attach combobox: searches documents by name

**`apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx`**
- Title, interval, last completed, next due (read-only)
- "Documents" section: same pattern as task detail sheet

### Shared component

**`apps/web/src/components/attach-combobox.tsx`**

```typescript
type Props = {
  items: { id: string; label: string }[];
  onSelect: (id: string) => void;
  placeholder?: string;
  disabled?: boolean;
};
```

Purely presentational — each sheet owns its data fetching and mutation logic. The combobox renders a search input + filtered list of items.

## Data Flow

1. User clicks a row → detail sheet opens
2. Sheet mounts → `useQuery` fetches its links (one request)
3. User opens attach combobox → options come from already-loaded data (no extra network call)
4. User selects an option → `POST /api/document-links`, sheet's link query is invalidated
5. User clicks X on an existing link → `DELETE /api/document-links/[id]`, same invalidation

## Contractor Stub

`entity_type` includes `'contractor'` in the DB schema and API validation. No contractor detail sheet is built now. When contractors ship, they follow the same pattern.

## Authorization

All link operations require the user to be a member of the home the document and entity belong to. This is verified by checking `home_members` in each API route.

## Schema & Migration

- New Drizzle schema file: `packages/db/src/schema/document-links.ts`
- Export added to `packages/db/src/schema/index.ts`
- Migration: `packages/db/migrations/0002_add_document_links.sql`
- Applied locally via `bunx wrangler d1 execute honeydew-db --local --file=...`
