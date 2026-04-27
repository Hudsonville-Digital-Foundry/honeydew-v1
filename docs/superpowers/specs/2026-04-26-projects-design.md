# Projects Design

**Date:** 2026-04-26
**Status:** Approved, ready for implementation plan

## Summary

A `projects` entity for tracking renovation / improvement / planning work in a home. Each project has an ordered list of custom phases, a hybrid expense ledger (line items roll up into phase totals; a manual scalar overrides when no line items exist), and polymorphic links to existing tasks, contractors, and documents — optionally tagged to a phase. Two surfaces: a dedicated `/projects` list + `/projects/[id]` detail route, and the existing dashboard `<ProjectsCard>` wired to live data. Adds `project` as a searchable type in the global search index.

## Goals

- One coherent place to plan, track, and look back on multi-step work in the home (kitchen reno, deck reseal, basement finish).
- Phase-level budget and spend tracking with receipts (documents) attached to expenses.
- First-class linking into tasks, contractors, and documents — both at the project level and per-phase.
- The dashboard placeholder card becomes real and glanceable.

## Non-goals (v1)

- Recurring or subscription expenses
- Photo galleries per project / phase
- Gantt / calendar timeline (we use a stepper)
- Cost forecasting or variance alerts
- Multi-currency
- Project templates ("kitchen reno", "bathroom") — phases are free-text
- Sharing outside the household
- Project archiving / soft-delete (delete is hard delete)

## Data model

```ts
// projects
{
  id: string,
  homeId: string,                       // FK → homes.id (cascade delete)
  name: string,
  description: string | null,
  status: "planning" | "in_progress" | "on_hold" | "done" | "cancelled",
  startDate: Date | null,
  targetDate: Date | null,
  completedAt: Date | null,             // set when status flips to "done"
  notes: string | null,
  createdAt: Date,
  updatedAt: Date,
}

// project_phases  (ordered list per project)
{
  id: string,
  projectId: string,                    // FK → projects.id (cascade delete)
  name: string,                         // free text
  position: number,                     // ordering, supports fractional indices for reorder
  status: "pending" | "in_progress" | "done",
  budgetCents: number | null,           // allocated; null = unbudgeted
  spentOverrideCents: number | null,    // hybrid: shown when no expenses exist for this phase
  startedAt: Date | null,
  completedAt: Date | null,
  createdAt: Date,
  updatedAt: Date,
}

// project_expenses
{
  id: string,
  projectId: string,                    // FK → projects.id (cascade delete)
  phaseId: string | null,               // FK → project_phases.id (set null on phase delete)
  amountCents: number,
  occurredAt: Date,                     // separate from createdAt so users can backfill
  description: string,
  contractorId: string | null,          // FK → contractors.id (set null)
  documentId: string | null,            // FK → documents.id (set null) — receipt
  createdAt: Date,
}

// project_links  (polymorphic, mirrors document_links)
{
  id: string,
  projectId: string,                    // FK → projects.id (cascade delete)
  phaseId: string | null,               // optional phase tagging (set null on phase delete)
  entityType: "task" | "contractor" | "document",
  entityId: string,                     // soft FK; cleanup on entity delete is best-effort
  createdAt: Date,
  // unique(projectId, entityType, entityId)
}
```

### Derived values (computed, not stored)

- Project `budgetCents` = sum of phase `budgetCents` (treat null as 0).
- Phase `spentCents` = sum of expense `amountCents` for that phase, OR `spentOverrideCents` if no expenses exist.
- Project `spentCents` = sum of phase `spentCents`.
- Project's "current phase" = first phase with `status: "in_progress"`, or first non-`done` phase.

## API surface

New Hono router at `apps/api/src/routes/projects.ts`, mounted under `/v1/homes/:homeId/projects`. All routes home-scoped via existing `requireAuth` middleware. Validation via `@hono/zod-openapi` (existing pattern). Returns existing `ApiError` shape on error.

```
GET    /v1/homes/:homeId/projects                     → Project[] with phase summary + counts
POST   /v1/homes/:homeId/projects                     → Project (create with optional initial phases)
GET    /v1/homes/:homeId/projects/:id                 → Project with phases, expenses, links (full)
PATCH  /v1/homes/:homeId/projects/:id                 → Project (name, status, dates, notes)
DELETE /v1/homes/:homeId/projects/:id                 → 204

POST   /v1/homes/:homeId/projects/:id/phases          → Phase (append at end)
PATCH  /v1/homes/:homeId/projects/:id/phases/:phaseId → Phase (name, budget, status, dates)
DELETE /v1/homes/:homeId/projects/:id/phases/:phaseId → 204
POST   /v1/homes/:homeId/projects/:id/phases/reorder  → updated positions (body: phaseIds[])

POST   /v1/homes/:homeId/projects/:id/expenses        → Expense
PATCH  /v1/homes/:homeId/projects/:id/expenses/:eId   → Expense
DELETE /v1/homes/:homeId/projects/:id/expenses/:eId   → 204

POST   /v1/homes/:homeId/projects/:id/links           → Link (body: entityType, entityId, phaseId?)
DELETE /v1/homes/:homeId/projects/:id/links/:linkId   → 204
```

The `GET /:id` endpoint returns a denormalized "full" shape (phases with summed spent, expenses, link summaries) so the detail page makes one request. The list endpoint returns lightweight summaries (phase count, current-phase name, computed budget+spent rollup) — no expense detail.

Reordering phases is a single endpoint accepting the new ordered id array; the server rewrites positions atomically.

Status transition to `"done"` sets `completedAt = now()`. Transition away from `"done"` clears it.

## Web surface

### `/projects` list page

`<PageHeader>` with title, description, `<ScopedSearch type="project">`, `<AddProjectSheet>` trigger. Rows show:
- Name (font-serif), description excerpt
- Status pill
- Target date (relative)
- Mini phase stepper (compact, no labels)
- Budget bar (spent / total)
- Link counts ("11 tasks · 8 docs · 3 contractors")

Empty state and `<RowListSkeleton>` for loading. Click → `/projects/[id]`.

### `/projects/[id]` detail page

`<PageHeader>` with editable title, status dropdown, start/target dates, eyebrow link back to `/projects`.

Body:
- **Phase timeline** — full-width stepper. Click a phase to expand its panel.
- **Per-phase panel** (active phase open by default):
  - Budget bar: spent vs allocated, with absolute amounts.
  - Expense ledger: rows of (date, description, amount, contractor pill, doc pill). "+ Add expense" trigger.
  - Contractor pills: linked contractors for this phase. Add/remove via picker.
  - Document list: linked docs for this phase. Add/remove via picker.
  - Task list: linked tasks for this phase, with their done state. Add/remove via picker.
- **Project notes** field at the bottom (autosave on blur).

### Dashboard `<ProjectsCard>`

Replace the static placeholder with live data:
- Pull top 2 active projects (`status === "in_progress"`).
- Render the same visual treatment (header chrome stays).
- Drop the "Coming soon" tag.
- "+ New project →" link routes to `/projects` with the Add sheet open.

### Sheets

- `<AddProjectSheet>` — name (required), description, optional initial phases (textarea, one per line, comma-trim).
- `<EditPhaseSheet>` — name, budget, status, dates, delete.
- `<AddExpenseSheet>` / `<EditExpenseSheet>` — amount, occurred date (default today), description, optional contractor picker, optional document picker.
- `<LinkEntitySheet>` — tabbed picker: tasks / contractors / documents, multi-select, optional phase tag.

### Hooks

`apps/web/src/lib/hooks/projects.ts` exports:
- Query keys: `projectsKey(homeId)`, `projectKey(homeId, id)`.
- `useProjects(homeId)`, `useProject(homeId, id)`.
- Mutations: `useCreateProject`, `useUpdateProject`, `useDeleteProject`.
- Phase mutations: `useCreatePhase`, `useUpdatePhase`, `useDeletePhase`, `useReorderPhases`.
- Expense mutations: `useCreateExpense`, `useUpdateExpense`, `useDeleteExpense`.
- Link mutations: `useCreateLink`, `useDeleteLink`.

All follow the existing pattern in [inventory.ts](../../../apps/web/src/lib/hooks/inventory.ts).

## Search integration

- Add `"project"` to `SearchableType` union in `apps/web/src/lib/search/types.ts`.
- Add `TYPE_LABEL.project = "Projects"`, `TYPE_ICON.project = "architecture"`.
- Add `KEY_TO_TYPE.projects = "project"` in the SearchProvider.
- Add `prefetch.ts` entry: `/v1/homes/${homeId}/projects`.
- New adapter `apps/web/src/lib/search/adapters/projects.ts`:
  - title: `name`
  - subtitle: status label + target date (e.g. "In progress · target Jun 1")
  - body: `description ?? ""` + concatenated phase names
  - href: `/projects/${id}`
  - icon: `"architecture"`
- Add `"Go to projects"` and `"Add a project"` to `ACTION_COMMANDS`.

## Risks and open questions

- **Phase reorder conflicts**: two simultaneous reorders can clobber each other. Acceptable for a household app — atomic last-write-wins.
- **Cascade behavior**: deleting a project cascades phases, expenses, and links. Deleting a contractor or document nullifies the FK on `project_expenses`; the expense is preserved. Document and contractor entries in `project_links` are best-effort cleaned up on entity delete (the polymorphic shape doesn't enforce this at the DB level).
- **Document double-link**: a document can be linked via `document_links` (existing) and via `project_links` (new). They don't sync. Acceptable in v1.
- **Search index `body` size**: concatenated phase names could grow long for projects with many phases. MiniSearch handles long bodies fine; flag if it ever becomes a perf concern.
- **`spentOverrideCents` vs expenses**: when expenses exist, `spentOverrideCents` is ignored (not zeroed). If the user later deletes all expenses for a phase, the override re-emerges. UI should make this clear in the EditPhaseSheet.

## Dependencies

- No new packages.
- Schema additions: 4 tables (`projects`, `project_phases`, `project_expenses`, `project_links`).
- Migration: one new Drizzle migration.
