# Repairs Module — Design Spec

**Date:** 2026-04-28
**Status:** Draft, ready for implementation planning
**Related:** Pre-rollout launch plan (memory: project_pre_rollout_plan.md)

## Problem

Honeydew's marketing positions the product around tracking repairs — *"Log every repair, file every warranty, record every contractor"* and the inventory linking story showing "Pilot relight — Marshall's Feb '26, Annual flush Oct '25, Installation May '22". But the app has no repairs surface. The closest existing concept is **Projects** (multi-phase undertakings with budgets and expenses), which itself is currently orphaned from the sidebar and only reachable via a dashboard card.

This is a real, lived gap: the user's roof was damaged the night before this spec was written, and the response involves contractor quotes, temporary tarping, and a scheduled full repair — a multi-step incident that doesn't fit Tasks (one-off chore), doesn't fit Maintenance (recurring schedule), and doesn't have a natural home in the app today.

## Goals

- Give repairs a first-class surface (route, nav, dashboard presence, inventory linking)
- Cover both lightweight ("fixed the leaky faucet on Saturday") and heavyweight ("roof damage → quotes → tarp → full repair") repair flows in one model
- Reuse existing Projects infrastructure (schema, API, links) instead of duplicating
- Fix the orphaned Projects nav as part of the same surfacing work

## Non-goals

- Photo attachments specific to repairs (use document links for MVP)
- Multi-user "reported by" attribution (gated on #90, deferred)
- AI-assisted categorization or severity scoring
- Automatic linking from maintenance overdue → repair (manual for MVP)

## Approach: shared table, distinct surfaces

Repairs and Projects share ~90% of fields (name, description, status, dates, notes, expenses, contractor links, document links). Two tables would mean two CRUD APIs, two hook sets, two link tables, and twice the change surface for every future improvement. Instead:

**Add a `type` enum to `projects` and split the UI surface, not the data model.**

The `type` field carries three user-facing categories:

- **`repair`** — fixing what broke (leaky faucet, broken doorknob, roof damage, dishwasher leak)
- **`renovation`** — bigger planned work, multi-step, new build or remodel (kitchen reno, deck install, finish basement)
- **`other`** — anything else (inspections, replacements that aren't clearly repairs, one-off improvements)

Inspections were considered as a fourth category and rolled into `other` for MVP — easy to split later as a non-breaking enum extension if data shows a clear cluster.

## Data model

### Migration: add `type` to `projects`

```sql
ALTER TABLE projects ADD COLUMN type TEXT NOT NULL DEFAULT 'renovation';
```

- Default `'renovation'` matches the existing empty-state framing ("Kitchen reno, deck reseal, basement finish") and is the safest backfill for any existing rows
- New entries default to `'repair'`, `'renovation'`, or `'other'` based on which surface the user is creating from

### Schema change: `projects.status` enum

Current: `planning | in_progress | on_hold | done | cancelled`

New: **`reported | planning | in_progress | on_hold | done | cancelled`**

`reported` is the new initial state — something happened or was noted, but no work has started. A user can capture an incident or idea without committing to a plan. All types may use any status.

**Defaults on creation:**
- `type='repair'` → `status='reported'`
- `type='renovation'` → `status='planning'`
- `type='other'` → `status='reported'`

Drizzle's `text(..., { enum: [...] })` is enforced at the TypeScript layer; the schema change is additive and does not require a backfill of existing rows.

### Untouched

- `project_phases`, `project_expenses`, `project_links` tables remain unchanged
- A repair is just a project with zero phases (phases are already optional)
- All existing API endpoints continue to work

## API

### List endpoint

`GET /v1/homes/:homeId/projects` accepts a new query param:

- `?type=repair` — only repairs
- `?type=renovation` — only renovations
- `?type=other` — only "other"
- (no filter) — all types

### Create endpoint

`POST /v1/homes/:homeId/projects` accepts an optional `type` field in the body. Defaults to `'renovation'` when omitted (preserves existing behavior for any existing callers). Defaults `status` based on `type` per the rules above when status is also omitted.

### Other endpoints

`GET/PATCH/DELETE /v1/homes/:homeId/projects/:projectId` — unchanged. Returned summaries include the `type` field for client-side filtering and labeling.

## UI surfaces

### Sidebar nav

Add two new entries to the secondary nav block in `app-sidebar.tsx`:

- **Projects** — fixes the existing orphaned route, mandatory pre-launch
- **Repairs** — new

Suggested icons (Material Symbols): `build` for Repairs, `engineering` for Projects.

### `/repairs` route (new)

Mirrors `/projects` structure (header, search, list of rows) but filters to `type='repair'` and uses repair-flavored copy:

- PageHeader title: "Repairs"
- Empty-state: "Nothing broken right now. Log a repair when something needs attention."
- Add CTA: "Log a repair" — opens a lightweight sheet (no phases UI, but full status options)

### `/projects` route (existing)

Stays largely as-is. Filter chip group at the top to narrow by `renovation` / `other` / all. Empty-state copy untouched.

### Repair sheet (new component)

A simpler alternate of `AddProjectSheet` for the repair-creation path:

- Fields: name, description, optional inventory item link, optional room link, optional contractor link, status (defaults `reported`), occurredAt (default today), optional cost
- No phases UI — phases can be added later from the detail page if a repair grows into a multi-step job (the roof case)
- Submits to the same `POST /v1/homes/:homeId/projects` endpoint with `type='repair'`

**Detail page routing:** repairs and projects share the same detail page at `/projects/:id`. The list views differ (`/repairs` vs `/projects`) but clicking through to a single record always lands at `/projects/:id`. This means a small "fixed the faucet" repair and the roof multi-week repair grow into their full form on the same surface without a UX cliff. The detail page reads `type` from the record and adjusts page header copy ("Repair details" vs "Project details") and breadcrumb ("← Repairs" vs "← Projects") accordingly.

### Dashboard `ProjectsCard`

Becomes a tabbed card:

- Tabs: **Projects** | **Repairs**
- Default tab: Projects (preserves existing first-impression)
- Each tab shows the most recent N items of its type with a "View all →" link to the matching route

### Inventory item detail

Add a new "Repair history" section to the existing inventory item detail page. Lists repairs linked to that item via `project_links` where `entityType='document'` doesn't quite cover it — we'll need to add a way to link a project to an inventory item.

**Sub-decision:** the `project_links.entityType` enum currently is `'task' | 'contractor' | 'document'`. We need to extend it to include `'inventory_item'` so a repair can be tied to the dishwasher that broke. This is a non-breaking enum extension.

## Voice / copy

Repairs surface follows the warm voice anchored in the brand cleanup pass (#79 Care Plans rewrite, #84 binder anchor):

- Sentence-case headings ("Repairs", not "REPAIRS")
- "Log a repair" — homeowner verb, not "Create incident"
- Status labels: Reported / Planning / In progress / On hold / Fixed / Cancelled (note "Fixed" rather than "Done" reads better for repairs but introduces label-by-type — TBD whether to do this or keep "Done" universal)

Recommendation: keep "Done" universal in MVP. Per-type label maps are a copy nicety to add later.

## Implementation order

1. **Schema migration** — add `type` column, extend `status` enum, extend `project_links.entityType` enum
2. **API** — query param, create-time defaults, type field in responses
3. **`useProjects` hook** — accept type filter; add `useRepairs(homeId)` thin wrapper
4. **Sidebar nav** — add Projects + Repairs entries
5. **`/repairs` route** — new page, repair-flavored copy, list view
6. **Log-a-repair sheet** — lightweight component
7. **Dashboard tab toggle** — convert ProjectsCard to tabbed
8. **Inventory item detail** — Repair history section + `inventory_item` link type

Each step is independently testable. The schema migration is the only one that requires careful sequencing (other steps depend on it).

## Risks / open questions

- **Status label by type:** "Done" reads as cold for a fixed faucet; "Fixed" reads weirdly for a renovation that's complete. Punted to post-MVP — pick one universal label now ("Done") and revisit after dogfooding.
- **`/repairs` vs `/projects` discoverability:** users might miss that they can convert a small repair into a full project (by adding phases). Empty phase section on the detail page should have a clear "Add a phase" affordance — the existing detail page already supports this.
- **`project_links.entityType` extension:** other code paths read this enum. Extending it requires auditing consumers and updating type narrowing. Manageable but worth a careful pass during implementation.

## Out of scope (post-launch backlog)

- Photo attachments dedicated to a repair (use document links for now)
- Multi-user reporting attribution
- Repair severity / urgency scoring
- Auto-suggest a repair when maintenance items go significantly overdue
- Inspection as its own category split out from `other`
