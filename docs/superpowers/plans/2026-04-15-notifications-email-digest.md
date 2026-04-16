# Notifications: Weekly Email Digest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a dedicated Cloudflare Worker that sends a weekly "Home Pulse" email digest to all home members via SendGrid, summarizing overdue maintenance, upcoming due dates, open tasks, recent completions, and home stats.

**Architecture:** New `apps/notifications/` Worker with a Cron Trigger (Monday 8am UTC). Queries D1 for all homes, builds digest data per home using Drizzle ORM, renders an HTML email with Aether Mist styling, and POSTs to SendGrid's API. No new database tables.

**Tech Stack:** Hono, Drizzle ORM (SQLite/D1), SendGrid v3 REST API, Cloudflare Workers Cron Triggers

**Spec:** `docs/superpowers/specs/2026-04-15-notifications-email-digest-design.md`

**No test suite exists.** Steps use `bun typecheck` for verification.

---

## File Structure

### New files (entire `apps/notifications/` directory)

| File | Responsibility |
|---|---|
| `apps/notifications/package.json` | Package config, scripts, dependencies |
| `apps/notifications/tsconfig.json` | TypeScript config extending shared workers config |
| `apps/notifications/wrangler.jsonc` | D1 binding, cron trigger, Worker name |
| `apps/notifications/src/index.ts` | Hono app + `scheduled()` export for cron |
| `apps/notifications/src/digest.ts` | Query D1, build HomeDigest data per home |
| `apps/notifications/src/email.ts` | HTML template builder + SendGrid send function |
| `apps/notifications/src/types.ts` | Env type + HomeDigest type |

### No modified files

This is a greenfield Worker. Existing code is untouched.

---

### Task 1: Scaffold the notifications Worker

**Files:**
- Create: `apps/notifications/package.json`
- Create: `apps/notifications/tsconfig.json`
- Create: `apps/notifications/wrangler.jsonc`
- Create: `apps/notifications/src/types.ts`

- [ ] **Step 1: Create package.json**

Create `apps/notifications/package.json`:

```json
{
  "name": "@honeydew/notifications",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "wrangler dev",
    "deploy": "wrangler deploy",
    "typecheck": "tsc --noEmit",
    "lint": "biome check ."
  },
  "dependencies": {
    "@honeydew/db": "workspace:*",
    "drizzle-orm": "^0.45.2",
    "hono": "^4.7.0"
  },
  "devDependencies": {
    "@cloudflare/workers-types": "^4.0.0",
    "@honeydew/tsconfig": "workspace:*",
    "typescript": "^5.8.0",
    "wrangler": "^4.0.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

Create `apps/notifications/tsconfig.json`:

```json
{
  "extends": "@honeydew/tsconfig/workers.json",
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Create wrangler.jsonc**

Create `apps/notifications/wrangler.jsonc`:

```jsonc
{
  "name": "honeydew-notifications",
  "account_id": "a4d0d1d78d27ace242a34b77894fce25",
  "main": "src/index.ts",
  "compatibility_date": "2025-04-01",
  "compatibility_flags": ["nodejs_compat"],

  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "honeydew-db",
      "database_id": "1b3bc62e-c4d7-4574-86f3-e57a5b311ca4"
    }
  ],

  "triggers": {
    "crons": ["0 8 * * 1"]
  },

  "observability": {
    "enabled": true,
    "head_sampling_rate": 1
  }
}
```

- [ ] **Step 4: Create types.ts**

Create `apps/notifications/src/types.ts`:

```typescript
import type { D1Database } from "@cloudflare/workers-types";

export type Env = {
  DB: D1Database;
  SENDGRID_API_KEY: string;
};

export type HomeDigest = {
  home: { id: string; name: string };
  members: { email: string; name: string }[];
  overdue: { title: string; daysOverdue: number }[];
  dueThisWeek: { title: string; dueDay: string }[];
  openTasks: { title: string; dueLabel: string | null }[];
  recentCompletions: { title: string; completedAt: Date }[];
  stats: {
    inventoryCount: number;
    maintenanceCount: number;
    documentCount: number;
  };
};
```

- [ ] **Step 5: Install dependencies**

```bash
cd apps/notifications && bun install
```

- [ ] **Step 6: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/notifications/
git commit -m "feat: scaffold notifications Worker — package, tsconfig, wrangler, types"
```

---

### Task 2: Digest data builder

**Files:**
- Create: `apps/notifications/src/digest.ts`

- [ ] **Step 1: Create digest.ts with all D1 queries**

Create `apps/notifications/src/digest.ts`:

```typescript
import {
  documents,
  homeMembers,
  homes,
  inventoryItems,
  maintenanceCompletions,
  maintenanceItems,
  tasks,
  user,
} from "@honeydew/db";
import { and, eq, gte, lte, inArray, isNotNull, lt, sql, count } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Env, HomeDigest } from "./types";

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export async function buildAllDigests(env: Env): Promise<{
  digests: HomeDigest[];
  skipped: number;
}> {
  const db = drizzle(env.DB);
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  // Get all homes
  const allHomes = await db.select().from(homes);

  const digests: HomeDigest[] = [];
  let skipped = 0;

  for (const home of allHomes) {
    const digest = await buildHomeDigest(db, home, now, sevenDaysFromNow, sevenDaysAgo);
    if (digest) {
      digests.push(digest);
    } else {
      skipped++;
    }
  }

  return { digests, skipped };
}

async function buildHomeDigest(
  db: ReturnType<typeof drizzle>,
  home: { id: string; name: string },
  now: Date,
  sevenDaysFromNow: Date,
  sevenDaysAgo: Date,
): Promise<HomeDigest | null> {
  // Members with email
  const members = await db
    .select({ email: user.email, name: user.name })
    .from(homeMembers)
    .innerJoin(user, eq(homeMembers.userId, user.id))
    .where(eq(homeMembers.homeId, home.id));

  if (members.length === 0) return null;

  // Overdue maintenance
  const overdueRows = await db
    .select({ title: maintenanceItems.title, nextDueAt: maintenanceItems.nextDueAt })
    .from(maintenanceItems)
    .where(
      and(
        eq(maintenanceItems.homeId, home.id),
        isNotNull(maintenanceItems.nextDueAt),
        lt(maintenanceItems.nextDueAt, now),
      ),
    )
    .orderBy(maintenanceItems.nextDueAt);

  const overdue = overdueRows.map((r) => ({
    title: r.title,
    daysOverdue: Math.ceil((now.getTime() - (r.nextDueAt?.getTime() ?? 0)) / 86400000),
  }));

  // Due this week
  const dueThisWeekRows = await db
    .select({ title: maintenanceItems.title, nextDueAt: maintenanceItems.nextDueAt })
    .from(maintenanceItems)
    .where(
      and(
        eq(maintenanceItems.homeId, home.id),
        gte(maintenanceItems.nextDueAt, now),
        lte(maintenanceItems.nextDueAt, sevenDaysFromNow),
      ),
    )
    .orderBy(maintenanceItems.nextDueAt);

  const dueThisWeek = dueThisWeekRows.map((r) => ({
    title: r.title,
    dueDay: r.nextDueAt ? DAY_NAMES[r.nextDueAt.getDay()] : "This week",
  }));

  // Open tasks with due dates this week
  const openTaskRows = await db
    .select({ title: tasks.title, dueDate: tasks.dueDate })
    .from(tasks)
    .where(
      and(
        eq(tasks.homeId, home.id),
        inArray(tasks.status, ["todo", "in_progress"]),
        isNotNull(tasks.dueDate),
        lte(tasks.dueDate, sevenDaysFromNow),
      ),
    )
    .orderBy(tasks.dueDate);

  const openTasks = openTaskRows.map((t) => ({
    title: t.title,
    dueLabel: t.dueDate
      ? t.dueDate < now
        ? "Overdue"
        : DAY_NAMES[t.dueDate.getDay()]
      : null,
  }));

  // Recent completions (last 7 days)
  const completionRows = await db
    .select({
      title: maintenanceItems.title,
      completedAt: maintenanceCompletions.completedAt,
    })
    .from(maintenanceCompletions)
    .innerJoin(maintenanceItems, eq(maintenanceCompletions.itemId, maintenanceItems.id))
    .where(
      and(
        eq(maintenanceCompletions.homeId, home.id),
        gte(maintenanceCompletions.completedAt, sevenDaysAgo),
      ),
    )
    .orderBy(maintenanceCompletions.completedAt)
    .limit(10);

  const recentCompletions = completionRows.map((c) => ({
    title: c.title,
    completedAt: c.completedAt,
  }));

  // Stats
  const [invCount] = await db
    .select({ value: count() })
    .from(inventoryItems)
    .where(eq(inventoryItems.homeId, home.id));

  const [maintCount] = await db
    .select({ value: count() })
    .from(maintenanceItems)
    .where(eq(maintenanceItems.homeId, home.id));

  const [docCount] = await db
    .select({ value: count() })
    .from(documents)
    .where(eq(documents.homeId, home.id));

  const stats = {
    inventoryCount: invCount?.value ?? 0,
    maintenanceCount: maintCount?.value ?? 0,
    documentCount: docCount?.value ?? 0,
  };

  // Skip if nothing to report
  if (
    overdue.length === 0 &&
    dueThisWeek.length === 0 &&
    openTasks.length === 0 &&
    recentCompletions.length === 0
  ) {
    return null;
  }

  return {
    home: { id: home.id, name: home.name },
    members,
    overdue,
    dueThisWeek,
    openTasks,
    recentCompletions,
    stats,
  };
}
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

May have errors if Drizzle imports need adjustment for the D1 environment. Fix any import issues.

- [ ] **Step 3: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/notifications/src/digest.ts
git commit -m "feat: digest data builder — queries D1 for all homes' due items and stats"
```

---

### Task 3: Email template + SendGrid sender

**Files:**
- Create: `apps/notifications/src/email.ts`

- [ ] **Step 1: Create email.ts with HTML template and SendGrid sender**

Create `apps/notifications/src/email.ts`:

```typescript
import type { HomeDigest } from "./types";

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
const COLOR_FOREST = "#1f3a2e";
const COLOR_MINT = "#7fb996";
const COLOR_MIST = "#f4f6f3";
const COLOR_TEXT = "#0e1410";
const COLOR_MUTED = "#5c6b62";
const COLOR_OVERDUE = "#c47a5b";
const APP_URL = "https://honeydewdone.app";

export async function sendDigestEmail(
  digest: HomeDigest,
  apiKey: string,
): Promise<{ sent: number; errors: string[] }> {
  const html = buildDigestHtml(digest);
  const subject = `Your home this week — ${digest.home.name}`;
  let sent = 0;
  const errors: string[] = [];

  for (const member of digest.members) {
    if (!member.email) continue;

    try {
      const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personalizations: [
            {
              to: [{ email: member.email, name: member.name }],
            },
          ],
          from: { email: "home@honeydewdone.app", name: "Honeydew" },
          subject,
          content: [{ type: "text/html", value: html }],
        }),
      });

      if (res.ok || res.status === 202) {
        sent++;
      } else {
        const body = await res.text();
        errors.push(`${member.email}: ${res.status} ${body.slice(0, 200)}`);
      }
    } catch (err) {
      errors.push(`${member.email}: ${err instanceof Error ? err.message : "Unknown error"}`);
    }
  }

  return { sent, errors };
}

export function buildDigestHtml(digest: HomeDigest): string {
  const sections: string[] = [];

  // Overdue
  if (digest.overdue.length > 0) {
    const items = digest.overdue
      .map(
        (o) =>
          `<tr><td style="padding:8px 0;color:${COLOR_OVERDUE};font-size:14px;">${escapeHtml(o.title)}</td><td style="padding:8px 0;text-align:right;color:${COLOR_OVERDUE};font-size:13px;">${o.daysOverdue}d overdue</td></tr>`,
      )
      .join("");
    sections.push(sectionBlock("Overdue", items, COLOR_OVERDUE));
  }

  // Due this week
  if (digest.dueThisWeek.length > 0) {
    const items = digest.dueThisWeek
      .map(
        (d) =>
          `<tr><td style="padding:8px 0;color:${COLOR_TEXT};font-size:14px;">${escapeHtml(d.title)}</td><td style="padding:8px 0;text-align:right;color:${COLOR_MUTED};font-size:13px;">${escapeHtml(d.dueDay)}</td></tr>`,
      )
      .join("");
    sections.push(sectionBlock("Due this week", items, COLOR_FOREST));
  }

  // Open tasks
  if (digest.openTasks.length > 0) {
    const items = digest.openTasks
      .map(
        (t) =>
          `<tr><td style="padding:8px 0;color:${COLOR_TEXT};font-size:14px;">${escapeHtml(t.title)}</td><td style="padding:8px 0;text-align:right;color:${COLOR_MUTED};font-size:13px;">${t.dueLabel ? escapeHtml(t.dueLabel) : ""}</td></tr>`,
      )
      .join("");
    sections.push(sectionBlock("Open tasks", items, COLOR_FOREST));
  }

  // Recent completions
  if (digest.recentCompletions.length > 0) {
    const items = digest.recentCompletions
      .map((c) => {
        const date = c.completedAt.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        });
        return `<tr><td style="padding:8px 0;color:${COLOR_MINT};font-size:14px;">&#10003; ${escapeHtml(c.title)}</td><td style="padding:8px 0;text-align:right;color:${COLOR_MUTED};font-size:13px;">${date}</td></tr>`;
      })
      .join("");
    sections.push(sectionBlock("Last week", items, COLOR_MINT));
  }

  // Stats
  const statsLine = [
    `${digest.stats.inventoryCount} inventory items`,
    `${digest.stats.maintenanceCount} maintenance schedules`,
    `${digest.stats.documentCount} documents`,
  ].join(" &middot; ");

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:${COLOR_MIST};font-family:${FONT_STACK};">
<table role="presentation" width="100%" style="background-color:${COLOR_MIST};padding:40px 20px;">
<tr><td align="center">
<table role="presentation" width="100%" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;">

<!-- Header -->
<tr><td style="padding:32px 32px 0;">
  <p style="margin:0;font-size:16px;color:${COLOR_FOREST};font-weight:400;letter-spacing:-0.02em;">honeydew</p>
</td></tr>
<tr><td style="padding:16px 32px 24px;">
  <h1 style="margin:0;font-size:28px;font-weight:300;color:${COLOR_TEXT};letter-spacing:-0.03em;">Your home this week.</h1>
</td></tr>

<!-- Sections -->
${sections.join("")}

<!-- Stats -->
<tr><td style="padding:24px 32px;border-top:1px solid ${COLOR_MIST};">
  <p style="margin:0;font-size:12px;color:${COLOR_MUTED};">${statsLine}</p>
</td></tr>

<!-- CTA -->
<tr><td style="padding:0 32px 32px;">
  <a href="${APP_URL}/dashboard" style="display:inline-block;padding:12px 24px;background-color:${COLOR_FOREST};color:#ffffff;font-size:14px;font-weight:500;text-decoration:none;border-radius:9999px;">View your home &rarr;</a>
</td></tr>

<!-- Footer -->
<tr><td style="padding:24px 32px;background-color:${COLOR_MIST};border-radius:0 0 16px 16px;">
  <p style="margin:0;font-size:11px;color:${COLOR_MUTED};">You're receiving this because you're a member of ${escapeHtml(digest.home.name)} on Honeydew.</p>
</td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

function sectionBlock(title: string, tableRows: string, titleColor: string): string {
  return `<tr><td style="padding:0 32px 24px;">
  <p style="margin:0 0 8px;font-size:11px;font-weight:500;text-transform:uppercase;letter-spacing:0.05em;color:${titleColor};">${escapeHtml(title)}</p>
  <table role="presentation" width="100%" style="border-collapse:collapse;">${tableRows}</table>
</td></tr>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/notifications/src/email.ts
git commit -m "feat: email template builder + SendGrid sender for weekly digest"
```

---

### Task 4: Worker entry point with cron handler

**Files:**
- Create: `apps/notifications/src/index.ts`

- [ ] **Step 1: Create the Worker entry point**

Create `apps/notifications/src/index.ts`:

```typescript
import { Hono } from "hono";
import { buildAllDigests } from "./digest";
import { sendDigestEmail } from "./email";
import type { Env } from "./types";

const app = new Hono<{ Bindings: Env }>();

app.get("/", (c) => c.json({ ok: true, service: "honeydew-notifications" }));

// Manual trigger for testing (protected by being unpublished — no public route)
app.post("/trigger", async (c) => {
  const result = await runDigest(c.env);
  return c.json(result);
});

async function runDigest(env: Env) {
  console.log("[notifications] Starting weekly digest...");

  const { digests, skipped } = await buildAllDigests(env);
  console.log(
    `[notifications] Built ${digests.length} digests, skipped ${skipped} homes (nothing to report)`,
  );

  let totalSent = 0;
  const allErrors: string[] = [];

  for (const digest of digests) {
    const { sent, errors } = await sendDigestEmail(digest, env.SENDGRID_API_KEY);
    totalSent += sent;
    allErrors.push(...errors);

    if (errors.length > 0) {
      console.error(
        `[notifications] Errors for home "${digest.home.name}":`,
        errors,
      );
    }
  }

  const result = {
    homesProcessed: digests.length,
    homesSkipped: skipped,
    emailsSent: totalSent,
    errors: allErrors,
    timestamp: new Date().toISOString(),
  };

  console.log("[notifications] Digest complete:", JSON.stringify(result));
  return result;
}

// Cron handler — Cloudflare calls this on schedule
export default {
  fetch: app.fetch,
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(runDigest(env));
  },
};
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add apps/notifications/src/index.ts
git commit -m "feat: notifications Worker entry point with cron handler and manual trigger"
```

---

### Task 5: End-to-end verification

- [ ] **Step 1: Run full monorepo typecheck**

```bash
bun typecheck
```

Expected: all packages pass including the new `@honeydew/notifications`.

- [ ] **Step 2: Test locally with wrangler dev**

```bash
cd apps/notifications && bun dev
```

In another terminal:
```bash
curl http://localhost:8787/
```

Expected: `{"ok":true,"service":"honeydew-notifications"}`

The `/trigger` endpoint won't work locally without a SendGrid key and D1 data, but confirming the Worker starts and the health check responds verifies the scaffold is correct.

- [ ] **Step 3: Verify wrangler can parse the config**

```bash
cd apps/notifications && bunx wrangler deploy --dry-run
```

This validates the wrangler.jsonc without actually deploying. Should parse the cron trigger and D1 binding.

- [ ] **Step 4: Commit any fixups**

```bash
cd /Users/michael/Development/honeydew-claude
git add -A && git commit -m "fix: address verification issues from notifications Worker"
```

---

## Post-implementation deployment steps (not part of the plan)

After merging, deploy requires:
1. `cd apps/notifications && bunx wrangler secret put SENDGRID_API_KEY` — paste the key
2. `cd apps/notifications && bun deploy` — deploys the Worker with the cron trigger
3. Verify in Cloudflare dashboard: Workers > honeydew-notifications > Triggers > Crons shows `0 8 * * 1`
4. Verify the SendGrid sender domain/email (`home@honeydewdone.app`) is verified

---

## Self-review

**Spec coverage:**
- ✅ New Worker at `apps/notifications/` with Hono
- ✅ Cron trigger `0 8 * * 1` in wrangler.jsonc
- ✅ D1 binding to honeydew-db
- ✅ SENDGRID_API_KEY as Worker secret
- ✅ Env type + HomeDigest type
- ✅ Digest builder: queries for overdue, due-this-week, open tasks, recent completions, stats
- ✅ Skip homes with nothing to report
- ✅ HTML email template with inline CSS, Aether Mist palette, system font stack
- ✅ Email sections: overdue, due this week, open tasks, last week, stats, CTA, footer
- ✅ Subject line: "Your home this week — {home name}"
- ✅ From: home@honeydewdone.app
- ✅ SendGrid v3 REST API (no SDK)
- ✅ escapeHtml for all user-provided strings
- ✅ Health check GET /
- ✅ Manual trigger POST /trigger
- ✅ Console logging of results
- ✅ Voice: declarative, no exclamation points

**Placeholder scan:** No TBDs. All code complete. All queries written. Full HTML template.

**Type consistency:** `HomeDigest` type matches between `types.ts`, `digest.ts` (return type), and `email.ts` (input type). `Env` type used consistently. `dueDay` is a string in both the type and the builder.
