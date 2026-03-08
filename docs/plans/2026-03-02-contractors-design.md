# Contractors Feature Design

## Summary

CRUD for contractors (home-scoped service providers) with a table list, search, inline-editing detail sheet, and multi-select linking from task and maintenance detail sheets.

## Approach

Follow the existing tasks/maintenance pattern: server actions + queries in `src/features/contractors/`, client components in `src/app/(app)/contractors/_components/`, URL-driven detail sheet selection.

## Data Layer

**Schema**: Existing `src/db/schema/contractors.ts` — no changes. Fields: id, homeId, name, company, phone, email, specialty, notes, lastServiceDate, createdAt.

**Linking tables**: Existing `taskContractors` and `maintenanceContractors` in `src/db/schema/links.ts`.

**Queries** (`src/features/contractors/queries.ts`):
- `getContractors(search?)` — all contractors for home, filtered by name/company/specialty. Ordered by name.
- `getContractor(id)` — single contractor, home-scoped.
- `getContractorsForTask(taskId)` — linked contractors for a task.
- `getContractorsForMaintenance(maintenanceItemId)` — linked contractors for a maintenance item.

**Actions** (`src/features/contractors/actions.ts`):
- `createContractor(data)` — create, home-scoped, guests blocked.
- `updateContractor(id, data)` — update fields, verify homeId, guests blocked.
- `deleteContractor(id)` — delete with cascade, guests blocked.
- `linkContractorToTask(contractorId, taskId)` / `unlinkContractorFromTask`
- `linkContractorToMaintenance(contractorId, maintenanceItemId)` / `unlinkContractorFromMaintenance`

All actions call `requireAuth()`, check role, filter by homeId, revalidate paths.

## Contractors Page

**Page** (`src/app/(app)/contractors/page.tsx`): Server component. Calls `getContractors(search)`. Header with title + "Add Contractor" button. Renders client components.

**ContractorTable**: Columns — Name, Company, Specialty, Phone, Last Service. Clickable rows set `?id=<uuid>`. Empty state message.

**SearchBar**: Debounced input updating `?search=` URL param. Server-side filtering across name, company, specialty.

## Contractor Detail Sheet

Opens when `?id=` is in URL (`?id=new` for create mode).

Inline editable fields: name, company, phone, email, specialty, notes. Each field saves on blur via `updateContractor`. Delete with AlertDialog confirmation.

## Linking Integration

**Task detail sheet** (modify existing): Add "Contractors" section with multi-select combobox. Selected shown as badges with remove button. Link/unlink via server actions.

**Maintenance detail sheet** (modify existing): Same pattern — combobox + badges for contractor selection.

## File Structure

```
src/features/contractors/
  actions.ts
  queries.ts

src/app/(app)/contractors/
  page.tsx
  _components/
    contractor-table.tsx
    contractor-detail-sheet.tsx
    search-bar.tsx
```

Modified files:
- `src/app/(app)/tasks/_components/task-detail-sheet.tsx` — add contractor linking
- `src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx` — add contractor linking
- `src/app/(app)/tasks/page.tsx` — pass contractors data
- `src/app/(app)/maintenance/page.tsx` — pass contractors data
