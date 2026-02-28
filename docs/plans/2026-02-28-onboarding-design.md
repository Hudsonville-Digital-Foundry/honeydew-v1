# Onboarding Design

## Overview

A 3-step wizard at `/onboarding` that a new user completes after registering. Creates their home, seeds a default maintenance schedule, and optionally invites household members. Built as a single client component with `step: 1 | 2 | 3` state — no URL-per-step routing needed for 3 steps.

The `requireAuth()` helper already redirects users without a `home_members` row to `/onboarding`, so the gate is already in place.

---

## Flow

### Step 1 — Name your home
- Fields: Home name (required), Address (optional, single text field)
- CTA: "Continue →"
- Validates locally, advances to step 2 (no server call yet)

### Step 2 — Maintenance schedule preview
- Heading: "Here's what we'll set up for you"
- Read-only list of ~10 default maintenance items (title + interval)
- Back link to step 1
- CTA: "Continue →"

### Step 3 — Invite household members
- One or more email input fields
- "Add another" link appends a new field
- "Skip for now" link + CTA: "Finish setup"
- On submit: single server action handles all DB writes and emails, then redirects to `/dashboard`

---

## Invite Acceptance Flow

**`/invite/[token]` page**
- Validates token (not expired, not already accepted)
- If logged in → calls `acceptInvite({ token })` → redirects to `/dashboard`
- If not logged in → redirects to `/register?invite=[token]`

**Register page update**
- If `?invite` query param is present after successful sign-up, call `acceptInvite` before redirecting

---

## Data Model

### New table: `invites`

```sql
invites
  id          uuid, PK, default random
  home_id     uuid → homes.id (cascade delete)
  email       text
  token       text, unique
  role        text enum (owner | member | guest), default 'member'
  expires_at  timestamp (7 days from creation)
  accepted_at timestamp (nullable)
  created_at  timestamp, default now
```

### Default maintenance schedule

Hardcoded array in `src/features/home/default-maintenance.ts`. ~10 items covering common recurring tasks (HVAC filter, gutters, smoke detectors, dryer vent, water heater flush, etc.). Seeded server-side in the onboarding action.

---

## Server Actions (`src/features/home/actions.ts`)

### `completeOnboarding({ name, address, inviteEmails })`

1. Call `auth.api.getSession()` to get `userId` (not `requireAuth()` — user has no home yet)
2. Insert `homes` row
3. Insert `home_members` row with `role: "owner"`
4. Bulk-insert default `maintenance_items` seeded from the hardcoded array
5. For each invite email: insert `invites` row (random UUID token, 7-day expiry) + send email via Resend
6. All DB writes in a single Drizzle transaction
7. Redirect to `/dashboard`

### `acceptInvite({ token })`

1. Call `auth.api.getSession()` directly (user may not have a home yet — can't use `requireAuth()`)
2. Look up invite by token — reject if not found, expired, or already accepted
3. Insert `home_members` row (invited user's `userId`, invite's `homeId`, invite's `role`)
4. Set `accepted_at = now()` on the invite row
5. Redirect to `/dashboard`

---

## Files Affected

- `src/db/schema/invites.ts` — new schema file
- `src/db/schema/index.ts` — export invites
- `src/db/migrations/` — new migration
- `src/features/home/default-maintenance.ts` — hardcoded default items
- `src/features/home/actions.ts` — `completeOnboarding`, `acceptInvite`
- `src/app/(auth)/onboarding/page.tsx` — 3-step wizard client component
- `src/app/(auth)/onboarding/` — move under `(auth)` layout (centered card)
- `src/app/invite/[token]/page.tsx` — invite acceptance page
- `src/app/(auth)/register/page.tsx` — handle `?invite` query param
