# Notifications System

**Date:** 2026-04-26
**Status:** Draft

## Goal

Wire up a complete notifications system: an in-app inbox attached to the topbar bell, Web Push delivery, email delivery (already partially built), and per-user preferences with separate toggles per channel per category. Add Sonner-based toasts for action feedback across the app.

## Non-goals

- Comments / mentions (no source events yet)
- SMS, Slack, or other channels
- Real-time delivery via WebSocket / SSE (polling is sufficient for v1)
- Per-home preference scoping (preferences are per-user, apply across all homes the user belongs to)
- Notification grouping / threading

## Categories

Five event categories ship in v1. Each has three independent channel toggles (in-app / push / email).

| Category | Trigger source | Default channels |
|---|---|---|
| `task_due` | Task crosses due date or becomes overdue (api scheduled job, currently TBD; for v1 the api triggers on write paths and we add a daily sweep cron later) | in-app + push |
| `maintenance_due` | Maintenance item crosses due date | in-app + push |
| `invitation` | Org invite received / accepted | in-app + email |
| `weekly_digest` | Existing Mon 8am cron in notifications worker | in-app + email |
| `member_activity` | Another household member adds/completes a task, maintenance item, project, etc. | in-app |

Push and email are always opt-in per category (defaults above are what a fresh user gets). In-app is on by default for all categories.

## Architecture

```
┌──────────────┐                ┌────────────────────┐
│  apps/web    │  ⇄ /v1/notifs ⇄│   apps/api (Hono)  │
│  (UI + SW)   │                │                    │
└──────┬───────┘                └─────────┬──────────┘
       │                                  │
       │ Push delivery (HTTPS to FCM/APNs)│ RPC: enqueue(notification)
       │       ◀──────────────────────────┤
       │                                  ▼
       │                        ┌────────────────────┐
       │                        │ apps/notifications │
       │                        │ NotificationsSvc   │
       │                        │ (writes D1, sends  │
       │                        │  push + email)     │
       │                        └─────────┬──────────┘
       │                                  │
       │                                  ▼
       │                              D1 (shared)
       └──────── Service Worker ──────────┘
```

The **api** worker owns user-facing CRUD (`/v1/notifications/*`, `/v1/notifications/preferences`, `/v1/notifications/push-subscriptions`).

The **notifications** worker owns *delivery*: a new `enqueue` RPC method that accepts a notification payload, checks the recipient's preferences, writes the in-app row (if enabled), sends Web Push (if enabled), and sends email (if enabled). The api binds to it via the existing `EMAIL_SERVICE` service binding (which we'll rename to `NOTIFICATIONS` since it's no longer email-only — see Migration below).

The web app's service worker (`/sw.js`) receives push events and surfaces system notifications.

## Data model

Three new tables in `packages/db/src/schema/notifications.ts`:

```ts
// One row per delivered in-app notification
notifications {
  id: text PK (uuid)
  userId: text FK user.id cascade
  homeId: text FK homes.id cascade nullable   // null for cross-home (e.g. invitations)
  category: text enum                         // task_due | maintenance_due | invitation | weekly_digest | member_activity
  title: text
  body: text nullable
  link: text nullable                         // in-app deep link, e.g. /tasks/abc123
  metadata: text (json) nullable              // entity refs, etc.
  readAt: integer timestamp nullable
  createdAt: integer timestamp
}

// indexes: (userId, createdAt desc), (userId, readAt) for unread count

// One row per (user, category) — written lazily on first preference change
notification_preferences {
  userId: text FK user.id cascade
  category: text enum
  inApp: integer boolean default 1
  push: integer boolean default 0   // category defaults are applied in code, not in schema
  email: integer boolean default 0
  PRIMARY KEY (userId, category)
}

// One row per browser/device subscription
push_subscriptions {
  id: text PK (uuid)
  userId: text FK user.id cascade
  endpoint: text unique
  p256dh: text                                 // base64url public key
  auth: text                                   // base64url auth secret
  userAgent: text nullable
  createdAt: integer timestamp
  lastSeenAt: integer timestamp
}
```

When reading preferences we fall back to category defaults if no row exists. This keeps the table small and lets us tune defaults without backfills.

## API (apps/api)

New router at `apps/api/src/routes/notifications.ts`:

- `GET /v1/notifications?cursor&limit=20` — list current user's notifications, newest first, cursor-paginated by `createdAt`
- `GET /v1/notifications/unread-count` — `{ count: number }` — cheap query for the bell badge
- `POST /v1/notifications/:id/read` — mark single read
- `POST /v1/notifications/read-all` — mark all current user's notifications read
- `DELETE /v1/notifications/:id` — dismiss single
- `GET /v1/notifications/preferences` — returns full matrix (category × channel) with defaults applied
- `PUT /v1/notifications/preferences` — body: `{ category, channel, enabled }` — upserts a single cell
- `GET /v1/notifications/push/vapid-public-key` — returns the VAPID public key (the web app needs it to subscribe)
- `POST /v1/notifications/push/subscribe` — body: `{ endpoint, p256dh, auth, userAgent? }` — upserts by endpoint
- `DELETE /v1/notifications/push/subscriptions/:id` — remove a device

All routes require auth; `userId` comes from the bearer session. Drizzle queries scoped by `userId`.

## Notifications worker (apps/notifications)

New RPC method on `NotificationsService`:

```ts
async enqueue(input: {
  userId: string;
  homeId?: string | null;
  category: NotificationCategory;
  title: string;
  body?: string;
  link?: string;
  metadata?: Record<string, unknown>;
  // For categories that map to a real email template (invitation, weekly_digest)
  // the api passes pre-rendered email content; otherwise the worker generates a
  // generic email from title/body.
  email?: { subject: string; html: string; text: string };
}): Promise<{ inApp: boolean; push: { sent: number; failed: number }; email: boolean }>
```

The worker:

1. Loads the user's preferences for `category` (with defaults applied).
2. If `inApp` enabled → insert into `notifications` table.
3. If `push` enabled → load all `push_subscriptions` for the user, send Web Push to each via `web-push` npm package. On 404/410 from push endpoint, delete the subscription.
4. If `email` enabled → either send the provided `input.email` payload, or render a generic notification template from title/body, then send via the existing `EMAIL` send_email binding.

Web Push send uses VAPID with keys stored as worker secrets:
- `VAPID_PUBLIC_KEY` (also exposed via api endpoint to web)
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` (mailto:)

The existing `sendOrgInvitation`, `sendMagicLink`, `sendWeeklyDigest` methods stay as-is. `sendOrgInvitation` and the digest internals will additionally call `enqueue` with `category: "invitation"` / `"weekly_digest"` to also produce in-app rows. Magic links are auth flow only — no in-app row.

## Production triggers (where notifications are generated)

For v1, the api triggers `enqueue` from these write paths:

- **Task create / update**: if assigned to someone other than the actor, fire `member_activity` for the assignee.
- **Task complete**: fire `member_activity` for all other household members (cap: skip if more than 10 to avoid blast).
- **Maintenance complete / project create**: same `member_activity` pattern.
- **Org invitation create**: fire `invitation` (already produces email; now also in-app).

`task_due` / `maintenance_due` need a daily cron sweep to find newly-overdue items. **Out of scope for this spec** — we ship the category, the toggle, and the wiring; the cron lands in a follow-up. Honest defaults: leave `push` enabled so when the cron arrives users get the experience they configured.

## Service worker (apps/web)

New `apps/web/public/sw.js`:

```js
self.addEventListener("push", (event) => {
  const payload = event.data?.json() ?? {};
  event.waitUntil(self.registration.showNotification(payload.title, {
    body: payload.body,
    icon: "/icon.svg",
    badge: "/icon.svg",
    data: { link: payload.link, notificationId: payload.notificationId },
    tag: payload.notificationId, // dedupes if same notification re-pushed
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = event.notification.data?.link ?? "/";
  event.waitUntil(clients.openWindow(link));
});
```

Registered from a new client component `<PushBootstrap />` mounted in the authenticated layout. It only registers the SW and asks for permission *after* the user explicitly enables push in settings — no unsolicited prompts.

## Web UI

### Topbar bell ([app-topbar.tsx](apps/web/src/app/(app)/_components/app-topbar.tsx))

Replace the inert button with `<NotificationsBell />`:
- Renders the bell icon with an unread count dot (no number; matches existing minimal aesthetic — a small filled circle in the corner if `count > 0`)
- Click opens a popover (radix `Popover` from `@radix-ui/react-popover`, install via shadcn) showing the latest 10 notifications
- Each row: title, body, relative time, link → click marks read + navigates
- Footer: "Mark all read" button + "Notification settings" link to `/settings/notifications`
- Polls `/v1/notifications/unread-count` every 60s + on focus via TanStack Query

### Settings page

New route `apps/web/src/app/(app)/settings/notifications/page.tsx`:
- Section per category, three switches per row (in-app / push / email)
- A "This device" section listing the current device's push subscription with an enable / disable toggle. Enabling triggers the SW registration + permission prompt + subscribe flow; disabling unsubscribes and deletes the row.
- A "Other devices" list shows the user's other registered subscriptions (truncated user-agent + created date) with a remove button each.

A "Notifications" link is added to the existing settings page.

### Sonner toasts

- `bunx shadcn add sonner` in `apps/web` — installs into `packages/ui`.
- Mount `<Toaster />` once in `apps/web/src/app/(app)/layout.tsx`.
- Replace silent success / error paths in existing mutation hooks (`useCreateTask`, `useUpdateTask`, `useDeleteTask`, and the equivalent for maintenance, inventory, contractors, projects, plants, documents, members/invitations) with `toast.success(...)` / `toast.error(...)`.
- Standard messages: `toast.success("Task added")`, `toast.error("Couldn't save — try again")`. Keep them short, present tense, no emoji.

## Polling cadence

- Bell badge: `useQuery(["notifications", "unread-count"], { refetchInterval: 60_000, refetchOnWindowFocus: true })`
- Popover list: fetched on open, no polling
- Settings page: `staleTime: Infinity` for preferences (mutation invalidates)

## Migrations

1. New migration `0001_notifications.sql` (or whatever the next number is) generated by `bun db:generate` after adding `notifications.ts` to schema.
2. Service binding rename: `EMAIL_SERVICE` → `NOTIFICATIONS` in `apps/api/wrangler.jsonc` and `apps/web/wrangler.jsonc`. Update all callsites. The class name stays `NotificationsService`.
3. New worker secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` set on the notifications worker via `wrangler secret put`. We'll generate them with `npx web-push generate-vapid-keys`. Add to `.dev.vars.example`.

## Error handling

- Web Push send failures: 404/410 → delete subscription. Other errors → log and continue (don't fail the whole enqueue). `enqueue` always returns counts, never throws unless the in-app insert itself fails.
- Permission denied for push in browser: settings page shows the actual browser permission state and a "blocked in browser settings" hint when `Notification.permission === "denied"`.
- Toast on every mutation: don't toast on optimistic success that later fails — toast in `onSettled` based on actual result.

## Testing

No automated tests in this repo. Manual checklist:
- [ ] Bell shows unread dot after creating a task assigned to another user
- [ ] Popover lists the notification, clicking marks read and navigates
- [ ] Mark-all-read clears the dot
- [ ] Settings page reflects defaults and persists toggles
- [ ] Enabling push prompts permission, registers SW, persists subscription
- [ ] Triggering an `enqueue` from the api delivers a system notification when window is unfocused
- [ ] Disabling email for `weekly_digest` suppresses the digest email on next cron run
- [ ] Deleting a device from settings stops push to that device
- [ ] Toasts appear on successful task/maintenance/inventory create/update/delete

## File-level plan

**New:**
- `packages/db/src/schema/notifications.ts`
- `packages/db/migrations/<next>_notifications.sql`
- `apps/api/src/routes/notifications.ts`
- `apps/notifications/src/enqueue.ts` (preference resolution + dispatch)
- `apps/notifications/src/push.ts` (Web Push send + subscription cleanup)
- `apps/notifications/src/templates/generic-notification.tsx` in `packages/email`
- `apps/web/public/sw.js`
- `apps/web/src/components/notifications/notifications-bell.tsx`
- `apps/web/src/components/notifications/notifications-popover.tsx`
- `apps/web/src/components/notifications/push-bootstrap.tsx`
- `apps/web/src/app/(app)/settings/notifications/page.tsx`
- `apps/web/src/app/(app)/settings/notifications/_components/preferences-form.tsx`
- `apps/web/src/app/(app)/settings/notifications/_components/devices-section.tsx`
- `apps/web/src/lib/hooks/notifications.ts`
- `apps/web/src/lib/push.ts` (subscription helpers)
- `packages/ui/src/components/sonner.tsx` (via shadcn)
- `packages/ui/src/components/popover.tsx` (via shadcn)
- `packages/ui/src/components/switch.tsx` (via shadcn, if not present)

**Modified:**
- `apps/web/src/app/(app)/_components/app-topbar.tsx` — swap inert button for bell
- `apps/web/src/app/(app)/layout.tsx` — mount `<Toaster />` and `<PushBootstrap />`
- `apps/web/src/app/(app)/settings/page.tsx` — add link to notification settings
- `apps/api/src/index.ts` — register notifications router
- `apps/api/src/types.ts` — rename binding `EMAIL_SERVICE` → `NOTIFICATIONS`
- `apps/api/wrangler.jsonc` — binding rename
- `apps/web/src/env.d.ts` + `apps/web/wrangler.jsonc` — binding rename
- `apps/notifications/src/index.ts` — add `enqueue` RPC, wire `sendOrgInvitation` + digest to also enqueue
- `apps/notifications/wrangler.jsonc` — VAPID secrets in `.dev.vars.example`
- All existing mutation hooks in `apps/web/src/lib/hooks/` — toast on success/error
- `packages/db/src/schema/index.ts` — export notifications schema

## Open question

The binding rename (`EMAIL_SERVICE` → `NOTIFICATIONS`) touches every callsite and is not strictly necessary — we could leave the binding name and just add new methods. Tradeoff: rename now and pay the small refactor cost, or live with a misleading name forever. **Decision: rename now**, since the worker is no longer email-only.
