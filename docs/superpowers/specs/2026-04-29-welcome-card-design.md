# Dashboard welcome card with setup checklist

Closes #52, partial #86.

## Problem

A new user lands on the dashboard with no overall sense of where to start. Each card has its own empty state but there is no thread that says "here is how to get rolling." Multi-user is a stated brand pillar but invite-member discovery is buried in Settings (the wizard already handles invite at signup, but a user who skipped or signs up solo has no nudge later).

## Non-goals

- Multi-step wizard before reaching the dashboard (the existing 3-step wizard is enough).
- Forced flow / progress dots / blocking tour overlay.
- Adding a plant step to the signup wizard (use the dashboard checklist instead).
- Maintenance completion toast variants (post-launch).

## Schema

New table `user_home_state` (per-user, per-home).

```ts
// packages/db/src/schema/user-home-state.ts
export const userHomeState = sqliteTable(
  "user_home_state",
  {
    userId: text("user_id").notNull(),
    homeId: text("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    welcomeDismissedAt: integer("welcome_dismissed_at", { mode: "timestamp" }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.userId, t.homeId] }) }),
);
```

Cascade delete on home so deleting a home cleans up state. No FK on userId — Better Auth's `user` table is owned by the auth-codegen file; we have done this for other tables that reference userId.

## API

One read endpoint (single round trip for the welcome card render) and one write endpoint:

- `GET /v1/homes/:homeId/me/onboarding` →
  ```json
  {
    "welcomeDismissedAt": "2026-04-29T18:00:00.000Z" | null,
    "counts": {
      "rooms": 0,
      "tasks": 0,
      "members": 1,
      "documents": 0,
      "carePlanInstalls": 0
    }
  }
  ```
- `POST /v1/homes/:homeId/me/dismiss-welcome` → `{ welcomeDismissedAt }` (sets it to now via upsert; idempotent).

Both go through `homeMiddleware` so membership is enforced.

`members` count is derived from Better Auth's `member` table for the home's organization (this is the same table the settings page reads).

## Frontend

`<WelcomeCard homeId={homeId} />` rendered above `<TopStrip>` on `/dashboard`. Uses TanStack Query hook (`useOnboarding(homeId)`) keyed on the new endpoint.

**Show condition:** `welcomeDismissedAt === null` AND not all five items checked. (No "home created < 7 days" gate — if the user has not done any of the 5 things, they still need help.)

**Five checklist items** (each renders as a row with checkbox icon, label, and link):

| # | Label | Link | Checked when |
|---|---|---|---|
| 1 | Add a room | `/settings#rooms` | `counts.rooms > 0` |
| 2 | Create your first task | `/tasks` | `counts.tasks > 0` |
| 3 | Invite a household member | `/settings#members` | `counts.members > 1` |
| 4 | Upload a document | `/documents` | `counts.documents > 0` |
| 5 | Browse Care Plans | `/care-plans` | `counts.carePlanInstalls > 0` |

**Dismiss control:** small "x" button top-right of the card. Calls the dismiss endpoint, optimistically removes the card.

**Care Plans zero-state explainer** (separate small change, from #86): on `/care-plans` when no plans installed, render one-line copy above the plan grid: *"Curated programs for your home. We generate the schedule so you don't have to."* No tracking, no dismiss — pure copy.

## Anchor links

Settings page needs `id="rooms"` and `id="members"` anchors on the relevant section wrappers so the checklist links scroll to the right spot. (Quick add — these are already separate components.)

## Files

- `packages/db/src/schema/user-home-state.ts` (new)
- `packages/db/src/schema/index.ts` (export)
- `packages/db/migrations/<next>.sql` (regenerated via `bun db:generate`)
- `apps/api/src/routes/me.ts` (add the two endpoints, or new `home-onboarding.ts` route file — leaning toward me.ts since both endpoints are user-scoped)
- `apps/web/src/lib/hooks/onboarding.ts` (new, `useOnboarding`, `useDismissWelcome`)
- `apps/web/src/app/(app)/dashboard/_components/welcome-card.tsx` (new)
- `apps/web/src/app/(app)/dashboard/page.tsx` (mount the card)
- `apps/web/src/app/(app)/settings/_components/rooms-section.tsx` and `members-section.tsx` (add `id="rooms"` / `id="members"` anchors)
- `apps/web/src/app/(app)/care-plans/page.tsx` (zero-state copy)

## Testing

No automated tests in the project yet. Manual verification:
- New user (no rooms/tasks/etc.): card visible, all items unchecked.
- After adding a room: item 1 checked, card still visible.
- After 5 items checked: card hidden.
- After clicking dismiss: card hidden, refresh confirms persisted.
- Multi-home user: dismiss on home A does not hide on home B.

## Rollout

Single PR direct to main (consistent with how the rest of the pre-launch polish has been shipping).
