# Notifications: Weekly Email Digest — Design Spec

**Goal:** Build the "home reminding you what it needs" — a weekly email digest sent to all home members summarizing overdue items, upcoming maintenance, open tasks, and recent activity. Powered by a dedicated Cloudflare Worker with a Cron Trigger and SendGrid.

**Scope:** Weekly digest email only. No web push, no in-app notifications, no notification preferences. Those are future iterations that build on the cron infrastructure shipped here.

---

## Architecture

### New Worker: `apps/notifications/`

A dedicated Cloudflare Worker with a Cron Trigger. Runs weekly, queries D1 for all homes and their due items, builds a digest per home, sends via SendGrid to all members.

**Why a separate Worker:** The sync engine handles real-time sync and should stay focused. Notifications are a batch background job with different concerns (email templates, rate limiting, SendGrid API). Clean separation, independently deployable.

### Flow

1. Cron fires every Monday at 08:00 UTC
2. Worker queries D1:
   - All homes
   - For each home: members (with email from user table), overdue maintenance, due-this-week maintenance, open tasks with due dates this week, last week's completions, inventory item count, document count
3. For each home with at least one item worth reporting: build the digest email HTML, send to all members via SendGrid
4. Skip homes where there's nothing to report (no overdue, nothing due, no recent activity)
5. Log results (homes processed, emails sent, errors)

### Bindings

```jsonc
{
  "name": "honeydew-notifications",
  "main": "src/index.ts",
  "compatibility_date": "2025-04-01",
  "compatibility_flags": ["nodejs_compat"],
  "d1_databases": [{
    "binding": "DB",
    "database_name": "honeydew-db",
    "database_id": "1b3bc62e-c4d7-4574-86f3-e57a5b311ca4"
  }],
  "triggers": {
    "crons": ["0 8 * * 1"]
  }
}
```

- `DB` — same D1 database as web app and sync engine
- `SENDGRID_API_KEY` — Worker secret via `wrangler secret put`
- No R2, no Durable Objects

### Cron Schedule

`0 8 * * 1` — every Monday at 08:00 UTC. Hardcoded for now. Configurable schedule and timezone is a future enhancement.

---

## Worker Structure

```
apps/notifications/
  src/
    index.ts          — Hono app with scheduled() handler + health check GET /
    digest.ts         — query D1, build digest data per home
    email.ts          — SendGrid API call + HTML email template builder
  wrangler.jsonc
  package.json
  tsconfig.json
```

### `index.ts`

Hono app with:
- `GET /` — health check returning `{ ok: true, service: "honeydew-notifications" }`
- `export default { scheduled: async (event, env, ctx) => { ... } }` — the cron handler that calls `processAllHomes(env)`

### `digest.ts`

Exports `processAllHomes(env)` which:
1. Queries all homes from D1
2. For each home, calls `buildHomeDigest(db, homeId)` which returns:

```typescript
type HomeDigest = {
  home: { id: string; name: string };
  members: { email: string; name: string }[];
  overdue: { title: string; daysOverdue: number }[];
  dueThisWeek: { title: string; dueDate: Date }[];
  openTasks: { title: string; dueDate: Date | null }[];
  recentCompletions: { title: string; completedAt: Date }[];
  stats: { inventoryCount: number; maintenanceCount: number; documentCount: number };
};
```

3. Skips homes where `overdue`, `dueThisWeek`, `openTasks`, and `recentCompletions` are all empty
4. For each non-empty digest, calls `sendDigestEmail(digest, sendgridApiKey)`
5. Returns `{ processed: number; sent: number; skipped: number; errors: string[] }`

### `email.ts`

Exports:
- `sendDigestEmail(digest: HomeDigest, apiKey: string): Promise<void>` — sends one email per member via SendGrid
- `buildDigestHtml(digest: HomeDigest): string` — builds the HTML email string

**SendGrid integration:** Direct HTTP POST to `https://api.sendgrid.com/v3/mail/send`. No SDK. JSON body with `personalizations` array (one per recipient), `from`, `subject`, `content` (HTML).

---

## Email Design

**From:** `home@honeydewdone.app` (must be verified in SendGrid)

**Subject:** `Your home this week — {home name}`

**Template sections:**

1. **Header** — "honeydew" wordmark in plain text (Deep Forest color). Below: "Your home this week."
2. **Overdue** (if any) — red-tinted section. Each item: title + "N days overdue"
3. **Due this week** (if any) — items with day-of-week labels ("Thursday", "Saturday")
4. **Open tasks** (if any with due dates this week) — task title + due date
5. **Last week** (if any completions) — checkmark + title + date
6. **Home stats** — single line: "{n} inventory items · {n} maintenance schedules · {n} documents"
7. **Footer** — "View your home →" link to `https://honeydewdone.app/dashboard`. Small muted text: "You're receiving this because you're a member of {home name} on Honeydew."

**Styling:** HTML email with all CSS inline (email clients strip `<style>` tags). Aether Mist palette mapped to inline hex colors. Font stack: `-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif` (Inter won't load in email clients). Max-width 600px, centered.

**Voice (per VOICE.md):** Declarative, not urgent. "The HVAC filter is 3 days overdue." Not "URGENT: Change your filter now!" No exclamation points, no emoji.

**Skip conditions:**
- Home has nothing to report: don't send
- Member has no email: skip that member (shouldn't happen with Better Auth)

---

## Database Queries

All queries use Drizzle ORM against D1, consistent with the rest of the monorepo. The Worker imports schema from `@honeydew/db`.

### Overdue maintenance

```sql
SELECT title, next_due_at FROM maintenance_items
WHERE home_id = ? AND next_due_at IS NOT NULL AND next_due_at < ?
ORDER BY next_due_at ASC
```

### Due this week

```sql
SELECT title, next_due_at FROM maintenance_items
WHERE home_id = ? AND next_due_at >= ? AND next_due_at <= ?
ORDER BY next_due_at ASC
```

### Open tasks with due dates this week

```sql
SELECT title, due_date FROM tasks
WHERE home_id = ? AND status IN ('todo', 'in_progress')
  AND due_date IS NOT NULL AND due_date <= ?
ORDER BY due_date ASC
```

### Recent completions (last 7 days)

```sql
SELECT mc.completed_at, mi.title
FROM maintenance_completions mc
JOIN maintenance_items mi ON mc.item_id = mi.id
WHERE mc.home_id = ? AND mc.completed_at >= ?
ORDER BY mc.completed_at DESC
LIMIT 10
```

### Home stats

```sql
SELECT
  (SELECT COUNT(*) FROM inventory_items WHERE home_id = ?) as inventory_count,
  (SELECT COUNT(*) FROM maintenance_items WHERE home_id = ?) as maintenance_count,
  (SELECT COUNT(*) FROM documents WHERE home_id = ?) as document_count
```

### Members

```sql
SELECT u.email, u.name FROM home_members hm
JOIN user u ON hm.user_id = u.id
WHERE hm.home_id = ?
```

---

## Turborepo Integration

- Add `apps/notifications` to the root `package.json` workspaces (Bun workspaces)
- `package.json` dependencies: `hono`, `drizzle-orm`, `@honeydew/db`
- `tsconfig.json` extends from `@honeydew/tsconfig`
- Add deploy script: `"deploy": "wrangler deploy"`
- Turborepo tasks: `build`, `deploy`, `typecheck`

---

## No New Database Tables

The cron reads existing data only. No notification log, no preferences table, no sent-tracking. If an email fails, it's logged and retried next week. Notification preferences (opt-out, frequency, quiet hours) are a future enhancement — for beta, everyone gets the digest.

---

## Out of Scope

- Web push notifications (future — needs VAPID keys, Service Worker, permission UX)
- In-app notification badges / bell icon
- Notification preferences / opt-out
- Urgent real-time alerts (overdue item → immediate email)
- Custom schedule per user / per home
- Warranty expiry alerts (uses same cron infrastructure but is a separate feature)
- Email verification / bounce handling
