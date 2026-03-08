# Document Storage Feature Design

## Goal

Build a complete document storage feature that lets homeowners upload, organize, and link documents (warranties, manuals, receipts, permits) to tasks, maintenance items, and contractors — with tier-based storage limits.

## Architecture

Documents are home-scoped and stored in Cloudflare R2 via presigned URLs. The existing `documents` schema table and linking tables (`taskDocuments`, `maintenanceDocuments`, `contractorDocuments`) provide the data model. We add an `uploadStatus` column to support a two-step upload flow (request → confirm) for data integrity.

The UI follows the established table + detail sheet pattern used by tasks.

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Layout | Table + detail sheet | Consistent with tasks page, information-dense |
| Upload method | Presigned URL (direct to R2) | No server bandwidth cost, already supported by R2 client |
| Upload flow | Two-step (request + confirm) | Prevents orphaned records; pending docs excluded from queries |
| Storage limits | Hardcode Free tier (100 MB) | No billing system yet; upgrade path clear when Stripe added |
| File restrictions | 10 MB per file, common doc types | PDFs, images, Word, Excel, text files |
| Linking | Included in this feature | Linking tables exist; comboboxes in detail sheet |

## Data Model

### Existing `documents` table (schema already defined)

| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK, auto-generated |
| homeId | uuid | FK → homes.id, cascade delete |
| title | text | User-editable |
| fileUrl | text | R2 object key (e.g. `{homeId}/{documentId}/{filename}`), resolved to a presigned URL via helpers like `getDownloadUrl` |
| fileSize | integer | Bytes |
| mimeType | text | e.g., application/pdf |
| category | enum | warranty, manual, receipt, permit, other |
| createdAt | timestamp | Auto |

### Schema addition

- `uploadStatus` column: `text('upload_status', { enum: ['pending', 'complete'] }).notNull().default('complete')`

### R2 key pattern

`{homeId}/{documentId}/{filename}` — derived from known fields, no extra column needed.

### Existing linking tables

- `taskDocuments` (taskId, documentId)
- `maintenanceDocuments` (maintenanceItemId, documentId)
- `contractorDocuments` (contractorId, documentId)

## Upload Flow

1. User clicks "Upload", selects file, sets title/category
2. Client validates: file type whitelist + 10 MB max per file
3. Client calls `requestUpload` server action (filename, fileSize, mimeType, category, title)
4. Server: checks auth, checks quota (`SUM(file_size) + newSize <= 100 MB`), creates `pending` document record, returns presigned PUT URL + document ID
5. Client uploads directly to R2 via presigned URL
6. Client calls `confirmUpload(documentId)` on success
7. Server sets `uploadStatus: 'complete'`, revalidates path

If upload fails, pending record remains for future cleanup.

## Server Actions & Queries

### Queries (`src/features/documents/queries.ts`)

- `getDocuments(filters?)` — list for current home, only `uploadStatus: 'complete'`, filter by category/search
- `getDocument(id)` — single doc with linked tasks/maintenance/contractors
- `getStorageUsage()` — `SUM(file_size)` for current home

### Actions (`src/features/documents/actions.ts`)

- `requestUpload(filename, fileSize, mimeType, category?, title?)` — quota check, create pending record, return presigned URL
- `confirmUpload(documentId)` — mark complete
- `updateDocument(id, { title?, category? })` — update metadata
- `deleteDocument(id)` — delete from R2 + DB
- `linkDocument(documentId, { taskId?, maintenanceItemId?, contractorId? })` — add link
- `unlinkDocument(documentId, { taskId?, maintenanceItemId?, contractorId? })` — remove link
- `getDownloadUrl(id)` — return presigned download URL

## UI Components

### Documents Page (`/documents`)

- Header: title + "Upload" button
- Filter bar: category filter (all + 5 categories) + search input
- Table columns: Title, Category (badge), Size (formatted), Uploaded (relative date)
- Row click → detail sheet
- Empty state

### Document Detail Sheet

- Title (inline editable)
- Category (editable select)
- File info: size, type, date (read-only)
- Download button (presigned URL, new tab)
- Linked items: three sections (tasks, maintenance, contractors) with combobox to add, X to remove
- Delete with confirmation dialog

### Upload Dialog

- Modal triggered by "Upload" button
- Drag-and-drop zone + file picker fallback
- Selected file preview (name, size, type)
- Title field (defaults to filename without extension)
- Category selector (defaults to "other")
- Upload progress indicator
- Storage usage bar (current / 100 MB)

## File Type Whitelist

| Category | MIME Types |
|----------|-----------|
| PDF | application/pdf |
| Images | image/jpeg, image/png, image/webp |
| Word | application/msword, application/vnd.openxmlformats-officedocument.wordprocessingml.document |
| Excel | application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet |
| Text | text/plain |

## Authorization

| Action | Owner | Member | Guest |
|--------|-------|--------|-------|
| View/list documents | Yes | Yes | Yes |
| Download | Yes | Yes | Yes |
| Upload | Yes | Yes | No |
| Edit metadata | Yes | Yes | No |
| Delete | Yes | Yes | No |
| Link/unlink | Yes | Yes | No |

## Storage Limits

- **Free tier (all users for now):** 100 MB total per home
- **Pro tier (future):** 10 GB total per home
- Per-file limit: 10 MB
- Quota checked server-side in `requestUpload`; usage displayed in upload dialog

## Error Handling

- Quota exceeded → show usage, suggest deleting old documents
- Upload failure → pending record stays, user can retry
- Invalid file type → client-side rejection before upload
- File too large → client-side rejection
- Guest role → upload/edit/delete buttons hidden, view + download only
