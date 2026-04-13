# Dashboard Design

## Overview

Replace the stub dashboard with an actionable home screen that shows what needs attention across tasks and maintenance.

## Layout (top to bottom)

### 1. Greeting bar

- Time-of-day aware greeting: "Good morning/afternoon/evening, {firstName}"
- Home name as subtitle
- Server component using `requireAuth()` + home name from DB

### 2. Summary cards (2x2 grid desktop, stacked mobile)

| Card | Metric | Link |
|------|--------|------|
| Open tasks | Count of tasks where status !== "done" | `/tasks` |
| Overdue tasks | Count where `dueDate < today` and status !== "done" | `/tasks` (filtered) |
| Upcoming maintenance | Count where `nextDueAt` within next 14 days | `/maintenance` |
| Overdue maintenance | Count where `nextDueAt < today` | `/maintenance` |

Each card is a clickable link to the relevant feature page.

### 3. Two-column attention lists (side by side desktop, stacked mobile)

**Left: "Tasks due soon"**
- 5 most urgent tasks (overdue first, then ascending `dueDate`)
- Shows: title, due date, priority badge, assignee avatar
- "View all" link to `/tasks`

**Right: "Maintenance coming up"**
- 5 most urgent maintenance items (overdue first, then ascending `nextDueAt`)
- Shows: title, next due date, assignee
- "View all" link to `/maintenance`

## Data fetching

- New `src/features/dashboard/queries.ts` with `getDashboardData()`
- Single query file returning all counts + both item lists
- Server component, no client-side state needed

## Empty states

- If no tasks/maintenance exist, show a friendly prompt with link to create first item
