# Tasks Feature Design

## Overview

A flat list task manager at `/tasks` with inline quick-add, filter chips, and a slide-in detail sheet. "Think GitHub issues but for your house." Core CRUD with tags, status lifecycle, priority, assignees, and due dates. Entity linking (documents, contractors) is stubbed in the UI for a fast follow.

---

## Architecture

**Approach:** Single `/tasks` page with URL search params for all state. `?id=abc` opens the detail sheet. `?status=todo&priority=high` drives filters. No sub-routes or parallel routes.

**File structure:**
- `src/features/tasks/actions.ts` — mutations
- `src/features/tasks/queries.ts` — reads
- `src/app/(app)/tasks/page.tsx` — server component (data fetching + filter parsing)
- `src/app/(app)/tasks/` — client components for list, filters, quick-add, detail sheet

---

## Data Model

Uses existing schema — no changes needed.

- **`tasks`** — id, homeId, assigneeId, title, description, status (todo|in_progress|waiting|done), priority (none|low|medium|high), dueDate, createdAt, updatedAt
- **`taskTags`** — id, homeId, name, color (default #6b7280)
- **`taskTagMap`** — taskId + tagId (many-to-many)
- **`taskDocuments`**, **`taskContractors`** — stubbed in schema, UI shows "coming soon"

---

## Page Layout

```
+-----------------------------------------------------+
| Tasks                                    [+ New Task]|
+-----------------------------------------------------+
| [Status v] [Priority v] [Assignee v] [Tags v]       |
|                                                      |
| +- Quick-add input --------------------------------+ |
| | What needs to be done?                     Enter | |
| +--------------------------------------------------+ |
|                                                      |
| [ ] Fix leaky kitchen faucet    High  @Partner  3/15 |
| [ ] Get quotes for fence repair Med   --        --   |
| [ ] Replace smoke detector batt Low   @Me       4/1  |
| [ ] Call electrician about outlet None --        --   |
|                                                      |
| --- Show completed (4) ---                           |
+------------------------------------------------------+
```

**Components:**
- **Page header** — title + "New Task" button (useful on mobile where quick-add may be less accessible)
- **Filter bar** — dropdown/popover chips for status, priority, assignee, tags. Values sync to URL search params.
- **Quick-add input** — text input at top of list. Enter creates a task with status: "todo", priority: "none". Focus stays in input for rapid entry.
- **Task row** — checkbox (toggles done), title, priority badge, assignee avatar/name, due date. Click row opens detail sheet.
- **"Show completed" toggle** — collapsed by default, expands to show done tasks below active list.
- **Detail Sheet** — shadcn Sheet, slides from right when ?id=abc is set.

---

## Detail Sheet

Opened via URL param `?id=<taskId>`. Sheet slides in from the right.

**Contents (top to bottom):**
- **Title** — inline-editable, large text. Click to edit, blur to save.
- **Status** — dropdown: To Do, In Progress, Waiting, Done
- **Priority** — dropdown: None, Low, Medium, High (with color indicators)
- **Assignee** — dropdown of home members. "Unassigned" option.
- **Due date** — date picker (popover calendar)
- **Tags** — tag chips with "Add tag" input. Type to search existing or create new. Click X to remove.
- **Description** — textarea, auto-saves on blur
- **Linked documents** — stubbed: "No documents linked. Coming soon."
- **Linked contractors** — stubbed: "No contractors linked. Coming soon."
- **Footer** — "Delete task" destructive button with confirmation dialog. Created/updated timestamps in muted text.

All edits save immediately via server actions. Optimistic UI where practical.

---

## Server Actions & Queries

### Actions (`src/features/tasks/actions.ts`)

- **`createTask(title: string)`** — creates with defaults (todo, no priority, no assignee). Returns new task.
- **`updateTask(id, fields)`** — partial update of title, description, status, priority, assigneeId, dueDate. Sets updatedAt.
- **`deleteTask(id)`** — hard delete.
- **`createTag(name: string)`** — auto-assigns color from preset palette. Returns existing tag if name matches (case-insensitive).
- **`addTagToTask(taskId, tagId)`** / **`removeTagFromTask(taskId, tagId)`** — manage many-to-many.

### Queries (`src/features/tasks/queries.ts`)

- **`getTasks(filters)`** — optional status, priority, assigneeId, tagId filters. Returns tasks with joined tags. Ordered by priority (high first), then createdAt (newest first). Scoped to homeId.
- **`getTask(id)`** — single task with tags for detail sheet.
- **`getTags()`** — all tags for the home.
- **`getHomeMembers()`** — for assignee picker.

All operations call `requireAuth()` and scope to `homeId`.

---

## Tags

Type-to-create approach. When assigning tags in the detail sheet:
- Type in the tag input to search existing tags (case-insensitive)
- If no match, option to create a new tag with that name
- Colors auto-assigned from a preset palette (rotate through ~8 colors)
- No dedicated tag management UI

---

## Error Handling & Edge Cases

- **Empty state** — "No tasks yet. Add one above to get started."
- **Quick-add validation** — title required, trim whitespace, reject empty
- **Concurrent edits** — last-write-wins (fine for household of 2-3)
- **Permissions** — owner and member can CRUD any task. Guest can view only (enforced via role check in actions).
- **Delete confirmation** — AlertDialog: "Delete this task? This can't be undone."
- **Revalidation** — `revalidatePath("/tasks")` after mutations
- **Done tasks** — hidden by default, revealed via "Show completed" toggle
