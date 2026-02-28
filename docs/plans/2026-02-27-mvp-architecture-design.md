# Honeydew MVP Architecture Design

## Overview

Honeydew is a SaaS platform that turns a home into an organized, transferable record. The home — not the user account — is the persistent object everything attaches to.

**MVP scope:** Task management, maintenance schedule, document vault, contractor rolodex. Projects, sharing/subscription tier, and mobile companion are post-MVP.

---

## Tech Stack

| Concern | Decision |
|---|---|
| Framework | Next.js 16, Server Actions, App Router |
| Database | Neon Postgres + Drizzle ORM |
| Auth | Better Auth (email+password, magic link, passkeys) |
| File storage | Cloudflare R2 (presigned URLs) |
| Email / reminders | Resend + daily cron |
| Code structure | Feature-folder (`src/features/<domain>/`) |
| Multi-tenancy | `home_members` table, all queries scoped by `homeId` |

---

## Directory & Routing Structure

```
src/
  app/
    (marketing)/         ← public landing, pricing, about (own layout: public nav/footer)
    (auth)/              ← login, register, verify-email (bare layout)
      login/
      register/
    (app)/               ← authenticated shell (sidebar layout, requires session)
      dashboard/
      tasks/
        [taskId]/
      maintenance/
        [itemId]/
      documents/
        [documentId]/
      contractors/
        [contractorId]/
      settings/
  features/
    tasks/
      actions.ts
      components/
      types.ts
    maintenance/
    documents/
    contractors/
    home/
  db/
    index.ts             ← Drizzle client (Neon connection)
    schema/
      users.ts
      homes.ts
      tasks.ts
      maintenance.ts
      documents.ts
      contractors.ts
      links.ts
    migrations/
  lib/
    auth.ts              ← Better Auth config
    r2.ts                ← Cloudflare R2 client
    utils.ts
  components/
    ui/                  ← shadcn/radix-mira components
```

---

## Data Model

### Core tables

```sql
homes
  id, name, address, created_at

home_members
  home_id, user_id, role (owner | member | guest)

tasks
  id, home_id, assignee_id (nullable → users.id)
  title, description
  status (todo | in_progress | waiting | done)
  priority (none | low | medium | high)
  due_date, created_at, updated_at

task_tags
  id, home_id, name, color

task_tag_map
  task_id, tag_id

maintenance_items
  id, home_id, assignee_id (nullable → users.id)
  title, description
  interval_type (days | months | seasonal)
  interval_value, season (spring | summer | fall | winter)
  last_completed_at, next_due_at

documents
  id, home_id, title, file_url, file_size, mime_type
  category (warranty | manual | receipt | permit | other)
  created_at

contractors
  id, home_id, name, company, phone, email
  specialty, notes, last_service_date
```

### Entity linking (junction tables)

```sql
task_documents           task_id, document_id
task_contractors         task_id, contractor_id
maintenance_documents    maintenance_item_id, document_id
maintenance_contractors  maintenance_item_id, contractor_id
contractor_documents     contractor_id, document_id
```

---

## Auth & Session Approach

Better Auth manages the `users` table and session cookies. A `requireAuth()` helper in `src/lib/auth.ts` returns `{ user, homeId }` and throws a redirect if no valid session exists. Every server action calls this first.

On first login, if no `home_members` row exists for the user, middleware redirects to an onboarding flow that creates the home and inserts the first `home_members` row with `role: "owner"`.

All DB queries are scoped by `homeId` — no cross-home data leakage is possible.

---

## File Uploads (R2)

1. Client requests a presigned upload URL via server action
2. Browser uploads file directly to R2 using the presigned URL
3. Server action saves the resulting `file_url` + metadata to `documents`

R2 credentials never leave the server. Large files never route through Next.js.

---

## Server Actions Pattern

All mutations are server actions in `src/features/<domain>/actions.ts`, validated with Zod before any DB write. No separate API layer for MVP.

API routes are reserved for:
- Better Auth's auth endpoints
- Future webhook receivers (Stripe, etc.)

---

## Reminders

Email only for MVP via Resend. A daily cron (Vercel Cron) queries:

```sql
SELECT * FROM maintenance_items
WHERE next_due_at <= now() + interval '3 days'
AND home_id = ...
```

Sends reminder to the assignee if set, otherwise the home owner. `next_due_at` is computed and stored on create/complete — no runtime date math in the cron.
