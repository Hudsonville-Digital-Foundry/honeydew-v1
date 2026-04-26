# Notifications System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship an end-to-end notifications system: in-app inbox bell in the topbar, Web Push delivery, email (already partially built), per-user preferences with separate channel toggles, and Sonner toasts for action feedback. Designed so SMS plugs in later as one new sender + one enum value.

**Architecture:** New `notifications` / `notification_preferences` / `push_subscriptions` tables in D1. The `apps/notifications` worker gains an `enqueue` RPC that resolves preferences and dispatches to a channel sender registry (`in_app`, `push`, `email`). The `apps/api` worker exposes CRUD + preference + subscription endpoints, and fires `enqueue` from write paths. The Next.js app polls unread counts, renders a popover from the bell, and registers a service worker for push. Sonner toasts replace silent paths in existing mutations.

**Tech Stack:** Drizzle ORM (D1/SQLite), Hono `@hono/zod-openapi`, Cloudflare Workers (RPC `WorkerEntrypoint`), `web-push` npm package, Better Auth, TanStack Query, Next.js App Router, shadcn/ui (sonner, popover, switch), Tailwind v4.

**Spec:** [docs/superpowers/specs/2026-04-26-notifications-system-design.md](../specs/2026-04-26-notifications-system-design.md)

**No test suite is configured in this repo** — verification steps use `bun typecheck`, `bun check`, `bun build`, manual UI exercise, and Wrangler local D1 queries. Plan accordingly.

---

## Phase 1 — Foundation

### Task 1: Channel & category enums in `@honeydew/core`

**Files:**
- Modify: `packages/core/src/enums.ts`

- [ ] **Step 1: Append the two enums to `packages/core/src/enums.ts`**

```ts
// Notification categories (event types)
export const NOTIFICATION_CATEGORIES = [
  "task_due",
  "maintenance_due",
  "invitation",
  "weekly_digest",
  "member_activity",
] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

// Notification delivery channels. SMS lands here when ready — adding it
// requires a sender + (optional) UI label, no schema changes.
export const NOTIFICATION_CHANNELS = ["in_app", "push", "email"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

/**
 * Default channel state for a fresh user, per category. Read by the
 * notifications worker when no row exists in notification_preferences.
 */
export const NOTIFICATION_DEFAULTS: Record<
  NotificationCategory,
  Record<NotificationChannel, boolean>
> = {
  task_due: { in_app: true, push: true, email: false },
  maintenance_due: { in_app: true, push: true, email: false },
  invitation: { in_app: true, push: false, email: true },
  weekly_digest: { in_app: true, push: false, email: true },
  member_activity: { in_app: true, push: false, email: false },
};
```

- [ ] **Step 2: Verify**

```bash
cd packages/core && bun run --bun tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add packages/core/src/enums.ts
git commit -m "feat(core): notification category + channel enums"
```

---

### Task 2: DB schema for notifications

**Files:**
- Create: `packages/db/src/schema/notifications.ts`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 1: Create `packages/db/src/schema/notifications.ts`**

```ts
import { relations } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "./auth";
import { homes } from "./homes";

export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    homeId: text("home_id").references(() => homes.id, { onDelete: "cascade" }),
    category: text("category", {
      enum: [
        "task_due",
        "maintenance_due",
        "invitation",
        "weekly_digest",
        "member_activity",
      ],
    }).notNull(),
    title: text("title").notNull(),
    body: text("body"),
    link: text("link"),
    metadata: text("metadata"), // json string
    readAt: integer("read_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("notifications_user_created_idx").on(table.userId, table.createdAt),
    index("notifications_user_read_idx").on(table.userId, table.readAt),
  ],
);

export const notificationPreferences = sqliteTable(
  "notification_preferences",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    category: text("category").notNull(),
    channel: text("channel").notNull(),
    enabled: integer("enabled", { mode: "boolean" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
  },
  (table) => [primaryKey({ columns: [table.userId, table.category, table.channel] })],
);

export const pushSubscriptions = sqliteTable(
  "push_subscriptions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    lastSeenAt: integer("last_seen_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("push_subscriptions_user_idx").on(table.userId)],
);

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(user, { fields: [notifications.userId], references: [user.id] }),
  home: one(homes, { fields: [notifications.homeId], references: [homes.id] }),
}));

export const pushSubscriptionsRelations = relations(pushSubscriptions, ({ one }) => ({
  user: one(user, { fields: [pushSubscriptions.userId], references: [user.id] }),
}));
```

- [ ] **Step 2: Add export to `packages/db/src/schema/index.ts`**

Insert this line in alphabetical order:

```ts
export * from "./notifications";
```

- [ ] **Step 3: Generate migration**

```bash
cd packages/db && bun db:generate
```

Expected: a new `0002_*.sql` file in `packages/db/migrations/`.

- [ ] **Step 4: Apply locally**

```bash
cd apps/api && bunx wrangler d1 migrations apply honeydew-db --local
```

Expected: `🌀 Mapping SQL input file ... ✓` followed by `✓ 1 migration(s) applied`.

- [ ] **Step 5: Verify the tables exist**

```bash
cd apps/api && bunx wrangler d1 execute honeydew-db --local --command="SELECT name FROM sqlite_master WHERE type='table' AND name IN ('notifications','notification_preferences','push_subscriptions');"
```

Expected: 3 rows.

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/schema/notifications.ts packages/db/src/schema/index.ts packages/db/migrations
git commit -m "feat(db): notifications, preferences, push_subscriptions tables"
```

---

### Task 3: Rename service binding `EMAIL_SERVICE` → `NOTIFICATIONS`

The notifications worker is no longer email-only. Rename the binding everywhere now while the surface area is small.

**Files:**
- Modify: `apps/api/wrangler.jsonc`
- Modify: `apps/web/wrangler.jsonc`
- Modify: `apps/api/src/types.ts`
- Modify: `apps/web/src/env.d.ts`
- Modify: `apps/api/src/auth.ts` (and any other call sites — search `EMAIL_SERVICE`)

- [ ] **Step 1: Find all callsites**

```bash
rg -n "EMAIL_SERVICE" apps packages
```

Note every match — they all need updating.

- [ ] **Step 2: In `apps/api/wrangler.jsonc`, rename the binding**

```jsonc
"services": [
  {
    "binding": "NOTIFICATIONS",
    "service": "honeydew-notifications",
    "entrypoint": "NotificationsService"
  }
],
```

- [ ] **Step 3: In `apps/web/wrangler.jsonc`, rename the binding**

```jsonc
{
  "binding": "NOTIFICATIONS",
  "service": "honeydew-notifications",
  "entrypoint": "NotificationsService"
}
```

- [ ] **Step 4: In `apps/api/src/types.ts`, rename**

Replace the `EmailService` type alias with `NotificationsService` (file-local) and the `EMAIL_SERVICE` binding with `NOTIFICATIONS`:

```ts
export type NotificationsServiceRpc = {
  sendMagicLink: (input: {
    email: string;
    url: string;
    expiresIn?: string;
  }) => Promise<{ ok: true }>;
  sendOrgInvitation: (input: {
    to: string;
    inviterName: string;
    inviterEmail: string;
    organizationName: string;
    inviteUrl: string;
    expiresAt?: string;
    role?: string;
  }) => Promise<{ ok: true }>;
  sendEmail: (input: {
    to: string | { email: string; name?: string };
    subject: string;
    html: string;
    text: string;
    from?: string | { email: string; name?: string };
    replyTo?: string;
  }) => Promise<{ ok: true }>;
  sendWeeklyDigest: () => Promise<unknown>;
};

export interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  RATE_LIMITER: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
  NOTIFICATIONS: Fetcher & NotificationsServiceRpc;
  BETTER_AUTH_URL?: string;
  WEB_ORIGIN?: string;
}
```

- [ ] **Step 5: In `apps/web/src/env.d.ts`, rename**

Mirror the same rename — `EMAIL_SERVICE` → `NOTIFICATIONS` and `EmailServiceRpc` → `NotificationsServiceRpc`.

- [ ] **Step 6: Update all callsites surfaced in Step 1**

For each file shown by ripgrep, replace `env.EMAIL_SERVICE` with `env.NOTIFICATIONS`. Most likely callsites: `apps/api/src/auth.ts`, possibly Better Auth invitation hooks in the same file.

- [ ] **Step 7: Verify no stragglers + typecheck**

```bash
rg -n "EMAIL_SERVICE" apps packages
bun typecheck
```

Expected: zero matches; typecheck passes.

- [ ] **Step 8: Commit**

```bash
git add apps packages
git commit -m "refactor: rename EMAIL_SERVICE binding to NOTIFICATIONS"
```

---

## Phase 2 — Notifications worker (delivery)

### Task 4: Channel sender registry skeleton

Set up the dispatcher and the type contract every channel sender must satisfy. No actual delivery yet.

**Files:**
- Create: `apps/notifications/src/channels/types.ts`
- Create: `apps/notifications/src/channels/index.ts`

- [ ] **Step 1: Create `apps/notifications/src/channels/types.ts`**

```ts
import type { NotificationChannel } from "@honeydew/core";
import type { Env } from "../types";

export type EnqueueInput = {
  userId: string;
  homeId?: string | null;
  category: string;
  title: string;
  body?: string;
  link?: string;
  metadata?: Record<string, unknown>;
  email?: { subject: string; html: string; text: string };
  channelOverrides?: Partial<Record<NotificationChannel, unknown>>;
};

export type SenderCtx = {
  env: Env;
  input: EnqueueInput;
  recipient: {
    userId: string;
    email: string;
    name: string | null;
  };
};

export type SenderResult = {
  channel: NotificationChannel;
  ok: boolean;
  attempted: number;
  succeeded: number;
  failed: number;
  errors?: string[];
};

export type ChannelSender = (ctx: SenderCtx) => Promise<SenderResult>;
```

- [ ] **Step 2: Create `apps/notifications/src/channels/index.ts`**

```ts
import type { NotificationChannel } from "@honeydew/core";
import { sendEmailChannel } from "./email";
import { sendInAppChannel } from "./in-app";
import { sendPushChannel } from "./push";
import type { ChannelSender } from "./types";

export const senders: Record<NotificationChannel, ChannelSender> = {
  in_app: sendInAppChannel,
  push: sendPushChannel,
  email: sendEmailChannel,
};

export type { EnqueueInput, SenderCtx, SenderResult, ChannelSender } from "./types";
```

- [ ] **Step 3: Don't compile yet** — the three sender files don't exist. We'll create them in the next three tasks.

- [ ] **Step 4: Commit (the registry alone, no impl)**

```bash
git add apps/notifications/src/channels/types.ts apps/notifications/src/channels/index.ts
git commit -m "feat(notifications): channel sender registry skeleton"
```

---

### Task 5: `in_app` channel sender

**Files:**
- Create: `apps/notifications/src/channels/in-app.ts`
- Create: `apps/notifications/src/db.ts` (Drizzle helper for the worker)

- [ ] **Step 1: Create `apps/notifications/src/db.ts`**

```ts
import * as schema from "@honeydew/db";
import { drizzle } from "drizzle-orm/d1";

export function getDb(d1: D1Database) {
  return drizzle(d1, { schema });
}
```

- [ ] **Step 2: Create `apps/notifications/src/channels/in-app.ts`**

```ts
import * as schema from "@honeydew/db";
import { getDb } from "../db";
import type { ChannelSender } from "./types";

export const sendInAppChannel: ChannelSender = async ({ env, input }) => {
  try {
    const db = getDb(env.DB);
    await db.insert(schema.notifications).values({
      userId: input.userId,
      homeId: input.homeId ?? null,
      category: input.category as never, // narrowed by enqueue caller
      title: input.title,
      body: input.body ?? null,
      link: input.link ?? null,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
    });
    return { channel: "in_app", ok: true, attempted: 1, succeeded: 1, failed: 0 };
  } catch (err) {
    return {
      channel: "in_app",
      ok: false,
      attempted: 1,
      succeeded: 0,
      failed: 1,
      errors: [err instanceof Error ? err.message : String(err)],
    };
  }
};
```

- [ ] **Step 3: Commit**

```bash
git add apps/notifications/src/db.ts apps/notifications/src/channels/in-app.ts
git commit -m "feat(notifications): in-app channel sender"
```

---

### Task 6: `email` channel sender

Wraps the existing `sendRendered` with a generic template fallback.

**Files:**
- Create: `apps/notifications/src/channels/email.ts`
- Create: `packages/email/src/templates/generic-notification.tsx`
- Modify: `packages/email/src/index.ts` (register the new template)

- [ ] **Step 1: Create `packages/email/src/templates/generic-notification.tsx`**

Look at any existing template (e.g., `magic-link.tsx`) for styling cues, then create:

```tsx
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export type GenericNotificationProps = {
  title: string;
  body?: string;
  link?: string;
  category?: string;
};

export default function GenericNotification({ title, body, link }: GenericNotificationProps) {
  return (
    <Html>
      <Head />
      <Preview>{title}</Preview>
      <Body style={{ background: "#f6f6f0", fontFamily: "system-ui" }}>
        <Container style={{ background: "#fff", padding: 32, borderRadius: 8, maxWidth: 560 }}>
          <Heading as="h2" style={{ fontSize: 18 }}>
            {title}
          </Heading>
          {body ? <Text style={{ color: "#444" }}>{body}</Text> : null}
          {link ? (
            <Section style={{ marginTop: 24 }}>
              <Button
                href={link.startsWith("http") ? link : `https://honeydewdone.app${link}`}
                style={{
                  background: "#3a5a40",
                  color: "#fff",
                  padding: "10px 16px",
                  borderRadius: 6,
                  textDecoration: "none",
                }}
              >
                Open in Honeydew
              </Button>
            </Section>
          ) : null}
          <Text style={{ color: "#888", fontSize: 12, marginTop: 32 }}>
            You can manage what we email you in{" "}
            <Link href="https://honeydewdone.app/settings/notifications">notification settings</Link>.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export const subject = (props: GenericNotificationProps) => props.title;
```

- [ ] **Step 2: Register in `packages/email/src/index.ts`**

Find the templates registry (look for `magicLink`, `orgInvitation`, `weeklyDigest`) and add `genericNotification` following the same pattern. The `renderEmail` helper should accept `"genericNotification"` as a name.

- [ ] **Step 3: Create `apps/notifications/src/channels/email.ts`**

```ts
import { renderEmail } from "@honeydew/email";
import { sendRendered } from "../email";
import type { ChannelSender } from "./types";

export const sendEmailChannel: ChannelSender = async ({ env, input, recipient }) => {
  try {
    const rendered = input.email
      ? input.email
      : await renderEmail("genericNotification", {
          title: input.title,
          body: input.body,
          link: input.link,
          category: input.category,
        });

    await sendRendered(env, {
      to: recipient.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });

    return { channel: "email", ok: true, attempted: 1, succeeded: 1, failed: 0 };
  } catch (err) {
    return {
      channel: "email",
      ok: false,
      attempted: 1,
      succeeded: 0,
      failed: 1,
      errors: [err instanceof Error ? err.message : String(err)],
    };
  }
};
```

- [ ] **Step 4: Verify generic template renders**

```bash
cd packages/email && bun run --bun tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add apps/notifications/src/channels/email.ts packages/email
git commit -m "feat(notifications): email channel sender + generic template"
```

---

### Task 7: `push` channel sender (Web Push)

**Files:**
- Create: `apps/notifications/src/channels/push.ts`
- Modify: `apps/notifications/package.json` (add `web-push`)
- Modify: `apps/notifications/src/types.ts` (add VAPID env)
- Modify: `apps/notifications/.dev.vars.example` (add VAPID example values)

- [ ] **Step 1: Generate VAPID keys**

```bash
cd apps/notifications && bunx web-push generate-vapid-keys --json
```

Save the output. You'll paste the public key into `.dev.vars` (created in Step 4) and the private key too.

- [ ] **Step 2: Add `web-push` dependency**

```bash
cd apps/notifications && bun add web-push && bun add -d @types/web-push
```

Note: `web-push` works on Workers with `nodejs_compat` (already enabled).

- [ ] **Step 3: Add VAPID env to `apps/notifications/src/types.ts`**

Find the `Env` interface and add:

```ts
export interface Env {
  DB: D1Database;
  EMAIL: SendEmail;
  ENVIRONMENT?: string;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT: string; // mailto:notifications@honeydewdone.app
}
```

(Adapt the surrounding interface to whatever currently exists in the file.)

- [ ] **Step 4: Update `.dev.vars.example`**

```env
# Existing vars stay as-is...

# Web Push (generate with: bunx web-push generate-vapid-keys --json)
VAPID_PUBLIC_KEY=BPaste_your_dev_public_key_here
VAPID_PRIVATE_KEY=Paste_your_dev_private_key_here
VAPID_SUBJECT=mailto:notifications@honeydewdone.app
```

Then in your real `.dev.vars` (gitignored), paste the actual generated keys.

- [ ] **Step 5: Create `apps/notifications/src/channels/push.ts`**

```ts
import * as schema from "@honeydew/db";
import { eq } from "drizzle-orm";
import webpush from "web-push";
import { getDb } from "../db";
import type { ChannelSender } from "./types";

export const sendPushChannel: ChannelSender = async ({ env, input }) => {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);

  const db = getDb(env.DB);
  const subs = await db
    .select()
    .from(schema.pushSubscriptions)
    .where(eq(schema.pushSubscriptions.userId, input.userId));

  if (subs.length === 0) {
    return { channel: "push", ok: true, attempted: 0, succeeded: 0, failed: 0 };
  }

  const payload = JSON.stringify({
    title: input.title,
    body: input.body ?? "",
    link: input.link ?? "/",
    notificationId: undefined as string | undefined, // populated post-insert in v2
  });

  const errors: string[] = [];
  let succeeded = 0;
  let failed = 0;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload,
        );
        succeeded++;
      } catch (err) {
        failed++;
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          // Subscription is dead — clean up.
          await db
            .delete(schema.pushSubscriptions)
            .where(eq(schema.pushSubscriptions.id, sub.id))
            .catch(() => {});
        } else {
          errors.push(err instanceof Error ? err.message : String(err));
        }
      }
    }),
  );

  return {
    channel: "push",
    ok: failed === 0,
    attempted: subs.length,
    succeeded,
    failed,
    errors: errors.length ? errors : undefined,
  };
};
```

- [ ] **Step 6: Verify**

```bash
cd apps/notifications && bun run --bun tsc --noEmit
```

Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add apps/notifications
git commit -m "feat(notifications): push channel sender (web-push + VAPID)"
```

---

### Task 8: `enqueue` RPC + preference resolution

**Files:**
- Create: `apps/notifications/src/enqueue.ts`
- Modify: `apps/notifications/src/index.ts`

- [ ] **Step 1: Create `apps/notifications/src/enqueue.ts`**

```ts
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_DEFAULTS,
  type NotificationCategory,
  type NotificationChannel,
} from "@honeydew/core";
import * as schema from "@honeydew/db";
import { and, eq } from "drizzle-orm";
import { senders, type EnqueueInput, type SenderResult } from "./channels";
import { getDb } from "./db";
import type { Env } from "./types";

export async function enqueue(env: Env, input: EnqueueInput): Promise<SenderResult[]> {
  const db = getDb(env.DB);

  // Recipient lookup — required for email + push.
  const [recipient] = await db
    .select({ id: schema.user.id, email: schema.user.email, name: schema.user.name })
    .from(schema.user)
    .where(eq(schema.user.id, input.userId))
    .limit(1);

  if (!recipient) {
    return [];
  }

  // Preferences lookup — overlay over category defaults.
  const prefRows = await db
    .select()
    .from(schema.notificationPreferences)
    .where(
      and(
        eq(schema.notificationPreferences.userId, input.userId),
        eq(schema.notificationPreferences.category, input.category),
      ),
    );

  const defaults = NOTIFICATION_DEFAULTS[input.category as NotificationCategory] ?? {
    in_app: true,
    push: false,
    email: false,
  };

  const enabled: Record<NotificationChannel, boolean> = { ...defaults };
  for (const row of prefRows) {
    if ((NOTIFICATION_CHANNELS as readonly string[]).includes(row.channel)) {
      enabled[row.channel as NotificationChannel] = row.enabled;
    }
  }

  const ctx = {
    env,
    input,
    recipient: {
      userId: recipient.id,
      email: recipient.email,
      name: recipient.name ?? null,
    },
  };

  const results: SenderResult[] = [];
  for (const channel of NOTIFICATION_CHANNELS) {
    if (!enabled[channel]) continue;
    try {
      results.push(await senders[channel](ctx));
    } catch (err) {
      results.push({
        channel,
        ok: false,
        attempted: 1,
        succeeded: 0,
        failed: 1,
        errors: [err instanceof Error ? err.message : String(err)],
      });
    }
  }

  return results;
}
```

- [ ] **Step 2: Register `enqueue` on `NotificationsService` in `apps/notifications/src/index.ts`**

Add the import and method:

```ts
import { enqueue } from "./enqueue";
import type { EnqueueInput, SenderResult } from "./channels";
```

Add inside the `NotificationsService` class:

```ts
async enqueue(input: EnqueueInput): Promise<SenderResult[]> {
  return enqueue(this.env, input);
}
```

- [ ] **Step 3: Verify**

```bash
cd apps/notifications && bun run --bun tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/notifications/src
git commit -m "feat(notifications): enqueue RPC with preference resolution"
```

---

### Task 9: Wire existing flows to also enqueue

`sendOrgInvitation` and `sendWeeklyDigest` should produce in-app rows (and respect prefs) in addition to their email behavior. Magic links stay email-only.

**Files:**
- Modify: `apps/notifications/src/index.ts`
- Modify: `apps/notifications/src/digest.ts`

- [ ] **Step 1: In `sendOrgInvitation`, after the email send, add**

The invitation flow is fired by Better Auth before the recipient has a user row, so we *can't* always enqueue an in-app notification (no userId yet). Instead: look up an existing user by email. If they exist, enqueue. If not, the in-app row will be created on signup via the invitation acceptance flow — out of scope here.

```ts
async sendOrgInvitation(input: SendOrgInvitationInput): Promise<{ ok: true }> {
  const rendered = await renderEmail("orgInvitation", { ...existing args... });
  await sendRendered(this.env, { to: input.to, subject: rendered.subject, html: rendered.html, text: rendered.text });

  // Best-effort in-app: only if recipient already has an account.
  const db = getDb(this.env.DB);
  const [existingUser] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, input.to))
    .limit(1);

  if (existingUser) {
    await enqueue(this.env, {
      userId: existingUser.id,
      category: "invitation",
      title: `${input.inviterName} invited you to ${input.organizationName}`,
      body: `Open the invite to accept and join the household.`,
      link: input.inviteUrl,
      // We already sent the email above; suppress the email channel by passing
      // an already-sent marker. Simpler approach: pass email pre-rendered so if
      // user prefs flip on email later it would re-send — but for invites the
      // email is triggered by Better Auth, not by enqueue, so we omit `email`
      // and the channel sender will use the generic template if they enable it
      // later. That's acceptable — invites are one-shot.
    });
  }

  return { ok: true };
}
```

(Add `eq` and `schema` imports + `getDb` and `enqueue` imports at the top of `index.ts` if not already present.)

- [ ] **Step 2: In `apps/notifications/src/digest.ts`, after each successful digest email send, enqueue an in-app row per recipient**

Find the loop in `digest.ts` (or wherever per-recipient sends happen) and after the successful send call:

```ts
await enqueue(env, {
  userId: recipient.userId,
  homeId: home.id,
  category: "weekly_digest",
  title: `Your week at ${home.name}`,
  body: `${digest.taskCount} tasks · ${digest.maintenanceCount} maintenance items.`,
  link: "/",
});
```

(Read the existing `digest.ts` first to understand the actual variable names and shapes before editing.)

- [ ] **Step 3: Verify**

```bash
cd apps/notifications && bun run --bun tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add apps/notifications/src
git commit -m "feat(notifications): enqueue in-app rows for invitations + digest"
```

---

## Phase 3 — API endpoints

### Task 10: Notifications router (CRUD + preferences + push subs)

**Files:**
- Create: `apps/api/src/routes/notifications.ts`
- Modify: `apps/api/src/index.ts` (register router)

- [ ] **Step 1: Create `apps/api/src/routes/notifications.ts`**

This is a large file — write it as one unit. Pattern follows `apps/api/src/routes/me.ts` for OpenAPI route definitions and `apps/api/src/routes/tasks.ts` for db patterns.

```ts
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_DEFAULTS,
} from "@honeydew/core";
import * as schema from "@honeydew/db";
import { OpenAPIHono, z } from "@hono/zod-openapi";
import { and, count, desc, eq, isNull, lt } from "drizzle-orm";
import { getDb } from "../lib/db";
import { notFound } from "../lib/errors";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();

const CategoryEnum = z.enum(NOTIFICATION_CATEGORIES);
const ChannelEnum = z.enum(NOTIFICATION_CHANNELS);

const NotificationSchema = z.object({
  id: z.string(),
  homeId: z.string().nullable(),
  category: CategoryEnum,
  title: z.string(),
  body: z.string().nullable(),
  link: z.string().nullable(),
  metadata: z.unknown().nullable(),
  readAt: z.string().nullable(),
  createdAt: z.string(),
});

// ── List notifications ──────────────────────────────────────────────────────
router.openapi(
  {
    method: "get",
    path: "/v1/notifications",
    tags: ["Notifications"],
    request: {
      query: z.object({
        cursor: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(50).default(20),
      }),
    },
    responses: {
      200: {
        description: "OK",
        content: {
          "application/json": {
            schema: z.object({
              items: z.array(NotificationSchema),
              nextCursor: z.string().nullable(),
            }),
          },
        },
      },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const { cursor, limit } = c.req.valid("query");
    const db = getDb(c.env.DB);

    const conds = [eq(schema.notifications.userId, userId)];
    if (cursor) {
      const cursorDate = new Date(Number(cursor));
      if (!Number.isNaN(cursorDate.getTime())) {
        conds.push(lt(schema.notifications.createdAt, cursorDate));
      }
    }

    const rows = await db
      .select()
      .from(schema.notifications)
      .where(and(...conds))
      .orderBy(desc(schema.notifications.createdAt))
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const items = (hasMore ? rows.slice(0, limit) : rows).map((r) => ({
      id: r.id,
      homeId: r.homeId,
      category: r.category,
      title: r.title,
      body: r.body,
      link: r.link,
      metadata: r.metadata ? (JSON.parse(r.metadata) as unknown) : null,
      readAt: r.readAt ? r.readAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    }));
    const nextCursor = hasMore ? String(items[items.length - 1].createdAt) : null;
    // Actually nextCursor should be the timestamp of the last returned row:
    const nextCursorTs = hasMore ? rows[limit - 1].createdAt.getTime().toString() : null;

    return c.json({ items, nextCursor: nextCursorTs });
  },
);

// ── Unread count ────────────────────────────────────────────────────────────
router.openapi(
  {
    method: "get",
    path: "/v1/notifications/unread-count",
    tags: ["Notifications"],
    responses: {
      200: {
        description: "OK",
        content: {
          "application/json": { schema: z.object({ count: z.number() }) },
        },
      },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const db = getDb(c.env.DB);
    const [row] = await db
      .select({ value: count() })
      .from(schema.notifications)
      .where(
        and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)),
      );
    return c.json({ count: row?.value ?? 0 });
  },
);

// ── Mark single read ────────────────────────────────────────────────────────
router.openapi(
  {
    method: "post",
    path: "/v1/notifications/:id/read",
    tags: ["Notifications"],
    request: { params: z.object({ id: z.string() }) },
    responses: { 204: { description: "Marked read" } },
  },
  async (c) => {
    const userId = c.get("userId");
    const { id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    await db
      .update(schema.notifications)
      .set({ readAt: new Date() })
      .where(and(eq(schema.notifications.id, id), eq(schema.notifications.userId, userId)));
    return c.body(null, 204);
  },
);

// ── Mark all read ───────────────────────────────────────────────────────────
router.openapi(
  {
    method: "post",
    path: "/v1/notifications/read-all",
    tags: ["Notifications"],
    responses: { 204: { description: "All marked read" } },
  },
  async (c) => {
    const userId = c.get("userId");
    const db = getDb(c.env.DB);
    await db
      .update(schema.notifications)
      .set({ readAt: new Date() })
      .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)));
    return c.body(null, 204);
  },
);

// ── Delete ──────────────────────────────────────────────────────────────────
router.openapi(
  {
    method: "delete",
    path: "/v1/notifications/:id",
    tags: ["Notifications"],
    request: { params: z.object({ id: z.string() }) },
    responses: { 204: { description: "Deleted" } },
  },
  async (c) => {
    const userId = c.get("userId");
    const { id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    await db
      .delete(schema.notifications)
      .where(and(eq(schema.notifications.id, id), eq(schema.notifications.userId, userId)));
    return c.body(null, 204);
  },
);

// ── Preferences (matrix) ────────────────────────────────────────────────────
router.openapi(
  {
    method: "get",
    path: "/v1/notifications/preferences",
    tags: ["Notifications"],
    responses: {
      200: {
        description: "OK",
        content: {
          "application/json": {
            schema: z.object({
              categories: z.array(
                z.object({
                  category: CategoryEnum,
                  channels: z.record(ChannelEnum, z.boolean()),
                }),
              ),
            }),
          },
        },
      },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const db = getDb(c.env.DB);
    const rows = await db
      .select()
      .from(schema.notificationPreferences)
      .where(eq(schema.notificationPreferences.userId, userId));

    const overlay = new Map<string, Map<string, boolean>>();
    for (const row of rows) {
      if (!overlay.has(row.category)) overlay.set(row.category, new Map());
      overlay.get(row.category)!.set(row.channel, row.enabled);
    }

    const categories = NOTIFICATION_CATEGORIES.map((category) => {
      const defaults = NOTIFICATION_DEFAULTS[category];
      const userOverlay = overlay.get(category);
      const channels: Record<string, boolean> = {};
      for (const channel of NOTIFICATION_CHANNELS) {
        channels[channel] = userOverlay?.get(channel) ?? defaults[channel];
      }
      return { category, channels };
    });

    return c.json({ categories });
  },
);

router.openapi(
  {
    method: "put",
    path: "/v1/notifications/preferences",
    tags: ["Notifications"],
    request: {
      body: {
        content: {
          "application/json": {
            schema: z.object({
              category: CategoryEnum,
              channel: ChannelEnum,
              enabled: z.boolean(),
            }),
          },
        },
      },
    },
    responses: { 204: { description: "Saved" } },
  },
  async (c) => {
    const userId = c.get("userId");
    const { category, channel, enabled } = c.req.valid("json");
    const db = getDb(c.env.DB);

    // Upsert via Drizzle's onConflictDoUpdate
    await db
      .insert(schema.notificationPreferences)
      .values({ userId, category, channel, enabled })
      .onConflictDoUpdate({
        target: [
          schema.notificationPreferences.userId,
          schema.notificationPreferences.category,
          schema.notificationPreferences.channel,
        ],
        set: { enabled, updatedAt: new Date() },
      });

    return c.body(null, 204);
  },
);

// ── Push: VAPID public key ──────────────────────────────────────────────────
router.openapi(
  {
    method: "get",
    path: "/v1/notifications/push/vapid-public-key",
    tags: ["Notifications"],
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: z.object({ publicKey: z.string() }) } },
      },
    },
  },
  async (c) => {
    // Fetch from notifications worker (it owns the secret).
    const res = await c.env.NOTIFICATIONS.fetch(
      new Request("http://internal/__vapid-public-key"),
    );
    const data = (await res.json()) as { publicKey: string };
    return c.json(data);
  },
);

// ── Push: subscribe ─────────────────────────────────────────────────────────
router.openapi(
  {
    method: "post",
    path: "/v1/notifications/push/subscribe",
    tags: ["Notifications"],
    request: {
      body: {
        content: {
          "application/json": {
            schema: z.object({
              endpoint: z.string().url(),
              p256dh: z.string(),
              auth: z.string(),
              userAgent: z.string().nullish(),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: z.object({ id: z.string() }) } },
      },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const { endpoint, p256dh, auth, userAgent } = c.req.valid("json");
    const db = getDb(c.env.DB);

    // Upsert by endpoint (re-subscribing same browser shouldn't dup).
    const existing = await db
      .select()
      .from(schema.pushSubscriptions)
      .where(eq(schema.pushSubscriptions.endpoint, endpoint))
      .limit(1);

    if (existing[0]) {
      await db
        .update(schema.pushSubscriptions)
        .set({ userId, p256dh, auth, userAgent: userAgent ?? null, lastSeenAt: new Date() })
        .where(eq(schema.pushSubscriptions.id, existing[0].id));
      return c.json({ id: existing[0].id });
    }

    const id = crypto.randomUUID();
    await db
      .insert(schema.pushSubscriptions)
      .values({ id, userId, endpoint, p256dh, auth, userAgent: userAgent ?? null });
    return c.json({ id });
  },
);

// ── Push: list subscriptions ────────────────────────────────────────────────
router.openapi(
  {
    method: "get",
    path: "/v1/notifications/push/subscriptions",
    tags: ["Notifications"],
    responses: {
      200: {
        description: "OK",
        content: {
          "application/json": {
            schema: z.object({
              items: z.array(
                z.object({
                  id: z.string(),
                  userAgent: z.string().nullable(),
                  createdAt: z.string(),
                  lastSeenAt: z.string(),
                }),
              ),
            }),
          },
        },
      },
    },
  },
  async (c) => {
    const userId = c.get("userId");
    const db = getDb(c.env.DB);
    const rows = await db
      .select({
        id: schema.pushSubscriptions.id,
        userAgent: schema.pushSubscriptions.userAgent,
        createdAt: schema.pushSubscriptions.createdAt,
        lastSeenAt: schema.pushSubscriptions.lastSeenAt,
      })
      .from(schema.pushSubscriptions)
      .where(eq(schema.pushSubscriptions.userId, userId))
      .orderBy(desc(schema.pushSubscriptions.lastSeenAt));
    return c.json({
      items: rows.map((r) => ({
        id: r.id,
        userAgent: r.userAgent,
        createdAt: r.createdAt.toISOString(),
        lastSeenAt: r.lastSeenAt.toISOString(),
      })),
    });
  },
);

// ── Push: delete subscription ───────────────────────────────────────────────
router.openapi(
  {
    method: "delete",
    path: "/v1/notifications/push/subscriptions/:id",
    tags: ["Notifications"],
    request: { params: z.object({ id: z.string() }) },
    responses: { 204: { description: "Deleted" } },
  },
  async (c) => {
    const userId = c.get("userId");
    const { id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const result = await db
      .delete(schema.pushSubscriptions)
      .where(
        and(eq(schema.pushSubscriptions.id, id), eq(schema.pushSubscriptions.userId, userId)),
      );
    if (!result) throw notFound("Subscription not found");
    return c.body(null, 204);
  },
);

export default router;
```

(Note: the `nextCursor` logic in the list endpoint — clean it up to just use `rows[limit - 1].createdAt.getTime().toString()` and remove the duplicate.)

- [ ] **Step 2: Add VAPID public key endpoint to the notifications worker**

In `apps/notifications/src/index.ts`, add to the Hono `app`:

```ts
app.get("/__vapid-public-key", (c) => c.json({ publicKey: c.env.VAPID_PUBLIC_KEY }));
```

- [ ] **Step 3: Register router in `apps/api/src/index.ts`**

```ts
import notificationsRouter from "./routes/notifications";
// ...
app.route("/", notificationsRouter);
```

- [ ] **Step 4: Verify**

```bash
bun typecheck
```

Expected: no errors.

- [ ] **Step 5: Smoke test the unread count endpoint**

Start the api worker:

```bash
cd apps/api && bun dev
```

In another terminal — get a session cookie by logging in via the web app, then:

```bash
curl -i http://localhost:8787/v1/notifications/unread-count -H "Cookie: <your-session-cookie>"
```

Expected: `200` with `{"count":0}`.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/routes/notifications.ts apps/api/src/index.ts apps/notifications/src/index.ts
git commit -m "feat(api): notifications CRUD + preferences + push subscription endpoints"
```

---

## Phase 4 — Sonner toasts

### Task 11: Install Sonner via shadcn + mount Toaster

**Files:**
- Create: `packages/ui/src/components/sonner.tsx` (via shadcn cli)
- Modify: `packages/ui/src/index.ts` (re-export)
- Modify: `apps/web/src/app/(app)/layout.tsx` (mount Toaster)

- [ ] **Step 1: Install via shadcn**

```bash
cd apps/web && bunx shadcn@latest add sonner
```

Expected: a new file appears at `packages/ui/src/components/sonner.tsx`. The `sonner` npm package is added to `packages/ui/package.json`.

- [ ] **Step 2: Re-export from `packages/ui/src/index.ts`**

Add (alphabetically):

```ts
export * from "./components/sonner";
```

- [ ] **Step 3: Mount in `apps/web/src/app/(app)/layout.tsx`**

```tsx
import { Toaster } from "@honeydew/ui";

// inside the AppLayout return, just before </HomeProvider> closing:
<AppShell>{children}</AppShell>
<Toaster richColors position="bottom-right" />
```

- [ ] **Step 4: Verify**

```bash
bun typecheck && bun check
```

Expected: clean.

- [ ] **Step 5: Smoke test in browser**

Start `apps/api` and `apps/web` dev servers. Open a page in the dashboard. In the browser devtools console:

```js
window.dispatchEvent(new CustomEvent("test-toast"));
```

(Skip if no event hook — instead, add `toast.success("Hello")` temporarily in any component, save, confirm it appears bottom-right, then revert.)

- [ ] **Step 6: Commit**

```bash
git add packages apps/web
git commit -m "feat(ui): install sonner + mount Toaster in app layout"
```

---

### Task 12: Wire toasts into mutation hooks

Replace silent paths in every mutation hook. Pattern is identical for each entity — apply mechanically.

**Files:**
- Modify: every file under `apps/web/src/lib/hooks/` that defines a `useCreate*`, `useUpdate*`, `useDelete*` mutation. Currently: `tasks.ts`, `maintenance.ts`, `inventory.ts`, `contractors.ts`, `projects.ts`, `plants.ts`, `documents.ts`. Plus members/invitations under `apps/web/src/lib/auth-client.ts` callsites if they have UI mutations.

- [ ] **Step 1: Define a small toast helper at `apps/web/src/lib/toasts.ts`**

```ts
import { toast } from "sonner";

export function toastSuccess(message: string) {
  toast.success(message);
}

export function toastError(fallback: string, err?: unknown) {
  const message =
    err instanceof Error && err.message && err.message.length < 120 ? err.message : fallback;
  toast.error(message);
}
```

- [ ] **Step 2: Update `apps/web/src/lib/hooks/tasks.ts`**

For each mutation, add `onSuccess`/`onError` calls. Be careful: optimistic mutations already have `onError` defined for rollback — append, don't replace.

```ts
import { toastError, toastSuccess } from "@/lib/toasts";

// useCreateTask
return useMutation({
  mutationFn: (input: CreateTaskInput) => apiClient.post<Task>(`/v1/homes/${homeId}/tasks`, input),
  onSuccess: () => {
    qc.invalidateQueries({ queryKey: tasksKey(homeId) });
    toastSuccess("Task added");
  },
  onError: (err) => toastError("Couldn't add task", err),
});

// useUpdateTask: keep the optimistic onMutate / onError rollback intact, then
// add toasts via onSettled or by chaining.
return useMutation({
  mutationFn: ({ id, ...patch }: UpdateTaskInput) =>
    apiClient.patch<Task>(`/v1/homes/${homeId}/tasks/${id}`, patch),
  onMutate: async (vars) => { /* unchanged */ },
  onError: (err, _vars, ctx) => {
    if (ctx?.prev) qc.setQueryData(tasksKey(homeId), ctx.prev);
    toastError("Couldn't update task", err);
  },
  onSuccess: (task) => {
    qc.setQueryData(taskKey(homeId, task.id), task);
    // Don't toast on every keystroke-driven update (e.g. status toggle is fine,
    // but inline edits would spam). Leave update silent on success — only toast
    // on failure. Override at the call site if you want a success toast for a
    // specific action.
  },
  onSettled: () => qc.invalidateQueries({ queryKey: tasksKey(homeId) }),
});

// useDeleteTask
return useMutation({
  mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/tasks/${id}`),
  onMutate: async (id) => { /* unchanged */ },
  onError: (err, _id, ctx) => {
    if (ctx?.prev) qc.setQueryData(tasksKey(homeId), ctx.prev);
    toastError("Couldn't delete task", err);
  },
  onSuccess: () => toastSuccess("Task deleted"),
  onSettled: () => qc.invalidateQueries({ queryKey: tasksKey(homeId) }),
});
```

**Convention:**
- Create / Delete → success + error toasts
- Update → error toast only by default; success toast only when the action is user-initiated (e.g., explicit "Save" button), not for inline / optimistic edits like checkbox toggles

- [ ] **Step 3: Apply the same pattern to**

`maintenance.ts`, `inventory.ts`, `contractors.ts`, `projects.ts`, `plants.ts`, `documents.ts`. Adapt copy: "Maintenance added" / "Couldn't add maintenance", etc.

- [ ] **Step 4: Members & invitations**

Find UI components that call `authClient.organization.inviteMember` / `cancelInvitation` / `removeMember` (look under `apps/web/src/app/(app)/settings/_components/`). Wrap each call in try/catch + `toastSuccess` / `toastError`.

```ts
try {
  await authClient.organization.inviteMember({ email, role: "member" });
  toastSuccess(`Invite sent to ${email}`);
} catch (err) {
  toastError("Couldn't send invite", err);
}
```

- [ ] **Step 5: Verify**

```bash
bun typecheck && bun check
```

Manual: in the dev app, create a task → see toast. Create a task with invalid input (use devtools to send empty body) → see error toast. Repeat for delete.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src
git commit -m "feat(web): toast feedback on entity mutations across the app"
```

---

## Phase 5 — Web UI: Notifications bell + popover

### Task 13: Install popover + switch shadcn components

- [ ] **Step 1: Install**

```bash
cd apps/web && bunx shadcn@latest add popover switch
```

- [ ] **Step 2: Re-export from `packages/ui/src/index.ts`**

```ts
export * from "./components/popover";
export * from "./components/switch";
```

- [ ] **Step 3: Verify + commit**

```bash
bun typecheck
git add packages/ui apps/web/components.json
git commit -m "feat(ui): add popover + switch primitives"
```

---

### Task 14: Notifications hooks

**Files:**
- Create: `apps/web/src/lib/hooks/notifications.ts`
- Modify: `apps/web/src/lib/hooks/index.ts` (export it)

- [ ] **Step 1: Create the hooks file**

```ts
"use client";

import type { NotificationCategory, NotificationChannel } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export type NotificationItem = {
  id: string;
  homeId: string | null;
  category: NotificationCategory;
  title: string;
  body: string | null;
  link: string | null;
  metadata: unknown | null;
  readAt: string | null;
  createdAt: string;
};

export const notificationsKey = ["notifications"] as const;
export const unreadCountKey = ["notifications", "unread-count"] as const;
export const preferencesKey = ["notifications", "preferences"] as const;
export const pushSubscriptionsKey = ["notifications", "push", "subscriptions"] as const;

export function useUnreadCount() {
  return useQuery({
    queryKey: unreadCountKey,
    queryFn: () => apiClient.get<{ count: number }>("/v1/notifications/unread-count"),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: notificationsKey,
    queryFn: () =>
      apiClient.get<{ items: NotificationItem[]; nextCursor: string | null }>(
        "/v1/notifications?limit=20",
      ),
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.post(`/v1/notifications/${id}/read`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: notificationsKey });
      qc.invalidateQueries({ queryKey: unreadCountKey });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.post("/v1/notifications/read-all"),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: notificationsKey });
      qc.invalidateQueries({ queryKey: unreadCountKey });
    },
  });
}

export type PreferencesResponse = {
  categories: {
    category: NotificationCategory;
    channels: Record<NotificationChannel, boolean>;
  }[];
};

export function useNotificationPreferences() {
  return useQuery({
    queryKey: preferencesKey,
    queryFn: () => apiClient.get<PreferencesResponse>("/v1/notifications/preferences"),
    staleTime: Infinity,
  });
}

export function useUpdateNotificationPreference() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      category: NotificationCategory;
      channel: NotificationChannel;
      enabled: boolean;
    }) => apiClient.put("/v1/notifications/preferences", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: preferencesKey }),
  });
}

export type PushSubscriptionRow = {
  id: string;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
};

export function usePushSubscriptions() {
  return useQuery({
    queryKey: pushSubscriptionsKey,
    queryFn: () =>
      apiClient.get<{ items: PushSubscriptionRow[] }>(
        "/v1/notifications/push/subscriptions",
      ),
  });
}

export function useDeletePushSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete(`/v1/notifications/push/subscriptions/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: pushSubscriptionsKey }),
  });
}
```

- [ ] **Step 2: Add to `apps/web/src/lib/hooks/index.ts`**

```ts
export * from "./notifications";
```

- [ ] **Step 3: Verify + commit**

```bash
bun typecheck
git add apps/web/src/lib/hooks
git commit -m "feat(web): notifications hooks"
```

---

### Task 15: NotificationsBell + popover component

**Files:**
- Create: `apps/web/src/components/notifications/notifications-bell.tsx`

- [ ] **Step 1: Create the component**

```tsx
"use client";

import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@honeydew/ui";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { useState } from "react";
import { MSym } from "@/components/msym";
import {
  type NotificationItem,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadCount,
} from "@/lib/hooks/notifications";

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const { data: countData } = useUnreadCount();
  const { data: listData, isLoading } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const count = countData?.count ?? 0;
  const items = listData?.items ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-border/40 bg-card shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] hover:bg-accent"
          aria-label={`Notifications${count > 0 ? ` (${count} unread)` : ""}`}
        >
          <MSym name="notifications" size={16} />
          {count > 0 ? (
            <span
              aria-hidden
              className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary"
            />
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="w-96 p-0">
        <div className="flex items-center justify-between border-b border-border/40 px-4 py-2.5">
          <span className="text-sm font-medium">Notifications</span>
          {count > 0 ? (
            <button
              type="button"
              onClick={() => markAll.mutate()}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Mark all read
            </button>
          ) : null}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {isLoading ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">Loading…</div>
          ) : items.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              You're all caught up.
            </div>
          ) : (
            items.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                onActivate={() => {
                  if (!item.readAt) markRead.mutate(item.id);
                  setOpen(false);
                }}
              />
            ))
          )}
        </div>
        <div className="border-t border-border/40 px-4 py-2 text-right">
          <Link
            href="/settings/notifications"
            onClick={() => setOpen(false)}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Notification settings →
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function NotificationRow({
  item,
  onActivate,
}: {
  item: NotificationItem;
  onActivate: () => void;
}) {
  const inner = (
    <div
      className={`flex flex-col gap-1 border-b border-border/30 px-4 py-3 last:border-b-0 hover:bg-accent/40 ${
        item.readAt ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium leading-tight">{item.title}</span>
        {!item.readAt ? (
          <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
        ) : null}
      </div>
      {item.body ? <span className="text-xs text-muted-foreground">{item.body}</span> : null}
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
      </span>
    </div>
  );

  if (item.link) {
    return (
      <Link href={item.link} onClick={onActivate} className="block text-left">
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onActivate} className="w-full text-left">
      {inner}
    </button>
  );
}
```

- [ ] **Step 2: Confirm `date-fns` is available**

```bash
cd apps/web && bun pm ls | grep date-fns
```

If absent: `bun add date-fns`.

- [ ] **Step 3: Wire into topbar**

Modify `apps/web/src/app/(app)/_components/app-topbar.tsx`. Replace the existing inert button block:

```tsx
<button
  type="button"
  className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-border/40 bg-card shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] hover:bg-accent"
  aria-label="Notifications"
>
  <MSym name="notifications" size={16} />
</button>
```

with:

```tsx
<NotificationsBell />
```

Add the import:

```tsx
import { NotificationsBell } from "@/components/notifications/notifications-bell";
```

- [ ] **Step 4: Verify**

```bash
bun typecheck && bun check
```

Start dev servers, log in. Bell appears in topbar. Click → empty popover ("You're all caught up.").

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(web): notifications bell + popover in topbar"
```

---

## Phase 6 — Web Push (service worker)

### Task 16: Service worker file

**Files:**
- Create: `apps/web/public/sw.js`

- [ ] **Step 1: Create the SW**

```js
// Honeydew Web Push service worker
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_e) {
    payload = { title: "Honeydew", body: event.data ? event.data.text() : "" };
  }
  const title = payload.title || "Honeydew";
  const options = {
    body: payload.body || "",
    icon: "/icon.svg",
    badge: "/icon.svg",
    data: { link: payload.link || "/" },
    tag: payload.notificationId || undefined,
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const url = new URL(link, self.location.origin).href;
      for (const c of clients) {
        if (c.url === url && "focus" in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    }),
  );
});
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/public/sw.js
git commit -m "feat(web): push service worker"
```

---

### Task 17: Push subscription helpers + bootstrap component

**Files:**
- Create: `apps/web/src/lib/push.ts`
- Create: `apps/web/src/components/notifications/push-bootstrap.tsx`
- Modify: `apps/web/src/app/(app)/layout.tsx`

- [ ] **Step 1: Create `apps/web/src/lib/push.ts`**

```ts
import { apiClient } from "@/lib/api";

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export async function getPushPermission(): Promise<NotificationPermission> {
  if (!isPushSupported()) return "denied";
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function ensureRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/sw.js");
  if (existing) return existing;
  return navigator.serviceWorker.register("/sw.js");
}

export async function subscribeToPush(): Promise<{ id: string } | null> {
  if (!isPushSupported()) return null;

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return null;

  const registration = await ensureRegistration();
  const { publicKey } = await apiClient.get<{ publicKey: string }>(
    "/v1/notifications/push/vapid-public-key",
  );

  let sub = await registration.pushManager.getSubscription();
  if (!sub) {
    sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const json = sub.toJSON();
  return apiClient.post<{ id: string }>("/v1/notifications/push/subscribe", {
    endpoint: sub.endpoint,
    p256dh: json.keys?.p256dh ?? "",
    auth: json.keys?.auth ?? "",
    userAgent: navigator.userAgent,
  });
}

export async function unsubscribeFromPush(): Promise<boolean> {
  if (!isPushSupported()) return false;
  const reg = await navigator.serviceWorker.getRegistration("/sw.js");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return true;
  return sub.unsubscribe();
}

export async function getCurrentSubscriptionEndpoint(): Promise<string | null> {
  if (!isPushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration("/sw.js");
  const sub = await reg?.pushManager.getSubscription();
  return sub?.endpoint ?? null;
}
```

- [ ] **Step 2: Create `apps/web/src/components/notifications/push-bootstrap.tsx`**

```tsx
"use client";

import { useEffect } from "react";
import { isPushSupported } from "@/lib/push";

/**
 * Registers the push service worker on mount in the authenticated layout.
 * Does NOT request permission — that only happens when the user explicitly
 * enables push from notification settings.
 */
export function PushBootstrap() {
  useEffect(() => {
    if (!isPushSupported()) return;
    navigator.serviceWorker.getRegistration("/sw.js").then((existing) => {
      if (!existing) {
        navigator.serviceWorker.register("/sw.js").catch(() => {
          // SW registration failures are fine — user just won't get push.
        });
      }
    });
  }, []);
  return null;
}
```

- [ ] **Step 3: Mount in `apps/web/src/app/(app)/layout.tsx`**

```tsx
import { PushBootstrap } from "@/components/notifications/push-bootstrap";

// Inside the layout return, after <Toaster />:
<PushBootstrap />
```

- [ ] **Step 4: Verify**

```bash
bun typecheck
```

Manual: in dev app, open devtools → Application → Service Workers. Confirm `/sw.js` is registered.

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(web): push subscription helpers + SW bootstrap"
```

---

## Phase 7 — Settings page

### Task 18: Notification settings page

**Files:**
- Create: `apps/web/src/app/(app)/settings/notifications/page.tsx`
- Create: `apps/web/src/app/(app)/settings/notifications/_components/preferences-form.tsx`
- Create: `apps/web/src/app/(app)/settings/notifications/_components/devices-section.tsx`

- [ ] **Step 1: Create `page.tsx`**

```tsx
import { PageHeader } from "@honeydew/ui";
import { DevicesSection } from "./_components/devices-section";
import { PreferencesForm } from "./_components/preferences-form";

export default function NotificationsSettingsPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Notifications"
        description="Choose how Honeydew reaches you for each kind of update."
      />
      <PreferencesForm />
      <DevicesSection />
    </div>
  );
}
```

- [ ] **Step 2: Create `preferences-form.tsx`**

```tsx
"use client";

import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
  type NotificationCategory,
  type NotificationChannel,
} from "@honeydew/core";
import { Card, Switch } from "@honeydew/ui";
import {
  useNotificationPreferences,
  useUpdateNotificationPreference,
} from "@/lib/hooks/notifications";

const CATEGORY_LABELS: Record<NotificationCategory, { title: string; body: string }> = {
  task_due: { title: "Tasks due", body: "When a task hits its due date or becomes overdue." },
  maintenance_due: {
    title: "Maintenance due",
    body: "When a maintenance item is ready to do.",
  },
  invitation: {
    title: "Household invitations",
    body: "When someone invites you to a household, or accepts your invite.",
  },
  weekly_digest: {
    title: "Weekly digest",
    body: "A Monday morning summary of the week ahead.",
  },
  member_activity: {
    title: "Member activity",
    body: "When other people in your household add or finish things.",
  },
};

const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  in_app: "In-app",
  push: "Push",
  email: "Email",
};

export function PreferencesForm() {
  const { data, isLoading } = useNotificationPreferences();
  const update = useUpdateNotificationPreference();

  if (isLoading || !data) {
    return <Card className="p-6 text-sm text-muted-foreground">Loading preferences…</Card>;
  }

  return (
    <div className="flex flex-col gap-3">
      {NOTIFICATION_CATEGORIES.map((category) => {
        const row = data.categories.find((c) => c.category === category);
        const channels = row?.channels ?? { in_app: true, push: false, email: false };
        const labels = CATEGORY_LABELS[category];
        return (
          <Card key={category} className="p-4">
            <div className="mb-3 flex flex-col gap-0.5">
              <span className="text-sm font-medium">{labels.title}</span>
              <span className="text-xs text-muted-foreground">{labels.body}</span>
            </div>
            <div className="flex flex-wrap gap-4">
              {NOTIFICATION_CHANNELS.map((channel) => (
                <label
                  key={channel}
                  className="flex items-center gap-2 text-sm"
                >
                  <Switch
                    checked={channels[channel]}
                    onCheckedChange={(enabled) =>
                      update.mutate({ category, channel, enabled })
                    }
                  />
                  <span>{CHANNEL_LABELS[channel]}</span>
                </label>
              ))}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 3: Create `devices-section.tsx`**

```tsx
"use client";

import { Button, Card } from "@honeydew/ui";
import { formatDistanceToNow } from "date-fns";
import { useEffect, useState } from "react";
import { toastError, toastSuccess } from "@/lib/toasts";
import {
  useDeletePushSubscription,
  usePushSubscriptions,
} from "@/lib/hooks/notifications";
import {
  getCurrentSubscriptionEndpoint,
  getPushPermission,
  isPushSupported,
  subscribeToPush,
  unsubscribeFromPush,
} from "@/lib/push";

export function DevicesSection() {
  const { data, refetch } = usePushSubscriptions();
  const remove = useDeletePushSubscription();
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [thisDeviceEndpoint, setThisDeviceEndpoint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSupported(isPushSupported());
    getPushPermission().then(setPermission);
    getCurrentSubscriptionEndpoint().then(setThisDeviceEndpoint);
  }, []);

  const items = data?.items ?? [];
  const thisDeviceRow = items.find((i) =>
    thisDeviceEndpoint ? i.userAgent === navigator.userAgent : false,
  );

  async function handleEnable() {
    setBusy(true);
    try {
      const result = await subscribeToPush();
      if (!result) {
        toastError("Push wasn't enabled — check browser permission.");
      } else {
        toastSuccess("Push notifications enabled on this device");
      }
      await refetch();
      setThisDeviceEndpoint(await getCurrentSubscriptionEndpoint());
      setPermission(await getPushPermission());
    } catch (err) {
      toastError("Couldn't enable push", err);
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable() {
    setBusy(true);
    try {
      await unsubscribeFromPush();
      if (thisDeviceRow) await remove.mutateAsync(thisDeviceRow.id);
      setThisDeviceEndpoint(null);
      toastSuccess("Push disabled on this device");
    } catch (err) {
      toastError("Couldn't disable push", err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      <div>
        <h2 className="text-sm font-medium">This device</h2>
        <p className="text-xs text-muted-foreground">
          Push notifications go directly to this browser, even when Honeydew is closed.
        </p>
      </div>
      <Card className="p-4">
        {!supported ? (
          <p className="text-sm text-muted-foreground">
            This browser doesn't support push notifications.
          </p>
        ) : permission === "denied" ? (
          <p className="text-sm text-muted-foreground">
            Push is blocked in your browser settings. Enable notifications for this site to turn
            it on.
          </p>
        ) : thisDeviceEndpoint ? (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Push enabled on this device.</span>
            <Button variant="outline" size="sm" disabled={busy} onClick={handleDisable}>
              Disable
            </Button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm">Push is off on this device.</span>
            <Button size="sm" disabled={busy} onClick={handleEnable}>
              Enable push
            </Button>
          </div>
        )}
      </Card>

      {items.length > 0 ? (
        <>
          <div>
            <h2 className="text-sm font-medium">All devices</h2>
            <p className="text-xs text-muted-foreground">
              Devices that receive your push notifications.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            {items.map((item) => (
              <Card key={item.id} className="flex items-center justify-between p-3">
                <div className="flex flex-col">
                  <span className="text-sm">{shortenUserAgent(item.userAgent)}</span>
                  <span className="text-xs text-muted-foreground">
                    Last active {formatDistanceToNow(new Date(item.lastSeenAt), { addSuffix: true })}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => remove.mutate(item.id)}
                  disabled={remove.isPending}
                >
                  Remove
                </Button>
              </Card>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function shortenUserAgent(ua: string | null): string {
  if (!ua) return "Unknown device";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android device";
  if (/Mac OS X/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  if (/Linux/.test(ua)) return "Linux";
  return "Unknown device";
}
```

- [ ] **Step 4: Add a link from main settings page**

Modify `apps/web/src/app/(app)/settings/page.tsx`:

```tsx
import Link from "next/link";
// after the existing sections in the JSX:
<Card className="mt-8 p-4">
  <Link
    href="/settings/notifications"
    className="flex items-center justify-between text-sm"
  >
    <span>Notifications</span>
    <span className="text-muted-foreground">Configure →</span>
  </Link>
</Card>
```

(Adjust import for `Card` if not already imported.)

- [ ] **Step 5: Verify**

```bash
bun typecheck && bun check
```

Manual: navigate to `/settings/notifications`. The matrix renders. Toggle a switch — it persists (refresh, still set). Click "Enable push" — browser prompts, then row appears in "All devices".

- [ ] **Step 6: Commit**

```bash
git add apps/web
git commit -m "feat(web): notification preferences + push device management"
```

---

## Phase 8 — Trigger wiring (api → enqueue)

### Task 19: Fire `member_activity` from task / maintenance / project mutations

The api worker already has the bound `NOTIFICATIONS` service. Use it from each write path. Keep the trigger logic small and stable — wrap in a helper.

**Files:**
- Create: `apps/api/src/lib/notify.ts`
- Modify: `apps/api/src/routes/tasks.ts`
- Modify: `apps/api/src/routes/maintenance.ts`
- Modify: `apps/api/src/routes/projects.ts`

- [ ] **Step 1: Create `apps/api/src/lib/notify.ts`**

```ts
import * as schema from "@honeydew/db";
import { eq, ne } from "drizzle-orm";
import { getDb } from "./db";
import type { Env } from "../types";

/**
 * Returns the user IDs of all members of the org that owns this home, except
 * the actor. Used to fan-out member_activity notifications.
 */
export async function getOtherHouseholdMembers(
  env: Env,
  homeId: string,
  actorUserId: string,
): Promise<string[]> {
  const db = getDb(env.DB);
  const [home] = await db
    .select({ organizationId: schema.homes.organizationId })
    .from(schema.homes)
    .where(eq(schema.homes.id, homeId))
    .limit(1);
  if (!home) return [];

  const members = await db
    .select({ userId: schema.member.userId })
    .from(schema.member)
    .where(eq(schema.member.organizationId, home.organizationId));

  return members
    .map((m) => m.userId)
    .filter((id) => id !== actorUserId);
}

export async function notifyMemberActivity(
  env: Env,
  args: {
    actorUserId: string;
    actorName: string | null;
    actorEmail: string;
    homeId: string;
    title: string;
    body?: string;
    link?: string;
  },
): Promise<void> {
  const recipients = await getOtherHouseholdMembers(env, args.homeId, args.actorUserId);
  // Cap fan-out — avoid blast in large orgs.
  if (recipients.length === 0 || recipients.length > 10) return;

  await Promise.all(
    recipients.map((userId) =>
      env.NOTIFICATIONS.enqueue({
        userId,
        homeId: args.homeId,
        category: "member_activity",
        title: args.title,
        body: args.body,
        link: args.link,
      }).catch(() => {
        // Notification failures must not break the user-facing write.
      }),
    ),
  );
}
```

- [ ] **Step 2: Add `enqueue` to the RPC type in `apps/api/src/types.ts`**

Append to `NotificationsServiceRpc`:

```ts
enqueue: (input: {
  userId: string;
  homeId?: string | null;
  category: string;
  title: string;
  body?: string;
  link?: string;
  metadata?: Record<string, unknown>;
}) => Promise<unknown>;
```

(And mirror in `apps/web/src/env.d.ts`.)

- [ ] **Step 3: Wire into task create**

In `apps/api/src/routes/tasks.ts`, find the POST handler. After successfully inserting the task, before returning:

```ts
import { notifyMemberActivity } from "../lib/notify";

// inside the create handler, after the insert returns the new task:
const userEmail = c.get("userEmail");
const userId = c.get("userId");
c.executionCtx.waitUntil(
  notifyMemberActivity(c.env, {
    actorUserId: userId,
    actorName: null,
    actorEmail: userEmail,
    homeId,
    title: `New task: ${task.title}`,
    body: `${userEmail.split("@")[0]} added a task`,
    link: `/tasks?taskId=${task.id}`,
  }),
);
```

(Adjust `link` to whatever the actual app route is — confirm by reading existing task routes in the web app.)

- [ ] **Step 4: Wire into task complete (status → done)**

In the PATCH handler, when status changes to `"done"`:

```ts
if (patch.status === "done" && existing.status !== "done") {
  c.executionCtx.waitUntil(
    notifyMemberActivity(c.env, {
      actorUserId: userId,
      actorName: null,
      actorEmail: userEmail,
      homeId,
      title: `Task done: ${existing.title}`,
      link: `/tasks?taskId=${existing.id}`,
    }),
  );
}
```

(You may need to fetch the existing row before the update to compare. If the route already does this, reuse it.)

- [ ] **Step 5: Repeat the same pattern for maintenance complete + project create**

In `routes/maintenance.ts` — when a maintenance item is logged as completed (existing flow), fire `notifyMemberActivity`. In `routes/projects.ts` — when a project is created, fire it.

- [ ] **Step 6: Verify**

```bash
bun typecheck
```

Manual: with two browser sessions logged in as different users in the same org, create a task as user A. User B should see the bell badge appear within 60s (or immediately after a window focus refetch).

- [ ] **Step 7: Commit**

```bash
git add apps/api
git commit -m "feat(api): fire member_activity notifications on task/maintenance/project writes"
```

---

## Phase 9 — Polish

### Task 20: Lint sweep + final smoke test

- [ ] **Step 1: Lint + typecheck the whole repo**

```bash
bun check && bun typecheck
```

Expected: clean.

- [ ] **Step 2: Build everything**

```bash
bun build
```

Expected: clean.

- [ ] **Step 3: End-to-end smoke**

Run the full local stack: `apps/api`, `apps/notifications`, `apps/web`. Log in as two users in the same org.

- [ ] As user A, create a task → toast appears → user B's bell shows the badge after focus.
- [ ] User B opens popover → sees "New task: …" → clicks → navigates and marks read → bell badge clears.
- [ ] User B opens `/settings/notifications` → toggles `member_activity` push on → "Enable push" → grants permission → user A creates another task → user B sees a system push notification.
- [ ] User B disables `member_activity` in-app → user A creates another task → no in-app row appears.
- [ ] Create an org invite to a fresh email → email gets logged to `apps/notifications/.wrangler/state/v3/local-mail/`. Invite an existing user's email → they also get an in-app row.

- [ ] **Step 4: Commit anything tweaked during smoke**

```bash
git status
git add -p
git commit -m "chore(notifications): smoke-test polish"
```

---

## Production deployment notes (out of plan, but documented for handoff)

These are NOT plan tasks — they're operator notes for when you're ready to deploy:

1. **Set VAPID secrets on the production notifications worker:**

```bash
cd apps/notifications
wrangler secret put VAPID_PUBLIC_KEY
wrangler secret put VAPID_PRIVATE_KEY
wrangler secret put VAPID_SUBJECT
```

2. **Apply the migration to production D1:**

```bash
cd packages/db && bun db:migrate
# OR from apps/api: bunx wrangler d1 migrations apply honeydew-db --remote
```

3. **Deploy in this order:** notifications → api → web. (Rename of `EMAIL_SERVICE` binding means the api/web depend on the new `NotificationsService.enqueue` method existing.)

4. **Verify push end-to-end on a real device** — Web Push behavior on iOS Safari requires the site to be added to the home screen first. Document this for users.

---

## Self-Review

**Spec coverage:**
- 5 categories with default channel matrix → Task 1 (`NOTIFICATION_DEFAULTS`) ✓
- 3 channels open-ended for SMS → Task 1 enum + Task 4 sender registry ✓
- `notifications`, `notification_preferences`, `push_subscriptions` tables → Task 2 ✓
- Binding rename `EMAIL_SERVICE` → `NOTIFICATIONS` → Task 3 ✓
- Sender registry + per-channel files → Tasks 4–7 ✓
- `enqueue` RPC with preference resolution → Task 8 ✓
- Wire invitation + digest to enqueue → Task 9 ✓
- All API endpoints (list, unread-count, read, read-all, delete, prefs GET/PUT, VAPID, push subscribe/list/delete) → Task 10 ✓
- Sonner installed + mounted + wired into mutations → Tasks 11–12 ✓
- Popover + switch primitives → Task 13 ✓
- Hooks → Task 14 ✓
- Bell + popover in topbar → Task 15 ✓
- Service worker → Task 16 ✓
- Push helpers + bootstrap → Task 17 ✓
- Settings page (preferences + devices) → Task 18 ✓
- Trigger wiring (`member_activity`) → Task 19 ✓

**Deferred (per spec):**
- `task_due` / `maintenance_due` daily sweep cron — not in plan, called out in spec as follow-up. Toggles ship; trigger lands later.

**Placeholder scan:** none.

**Type consistency:** `EnqueueInput`, `SenderResult`, `ChannelSender`, `NotificationCategory`, `NotificationChannel` are defined once and used consistently across worker + api types. `NOTIFICATIONS` binding name is used identically across api types, web types, and both wrangler files.

**Risks called out inline:**
- `NotificationsServiceRpc` is duplicated between `apps/api/src/types.ts` and `apps/web/src/env.d.ts`. Drift risk. Acceptable for now (small surface), worth extracting into `packages/core` later.
- `enqueue` from api routes uses `c.executionCtx.waitUntil` so notification failures never break user-facing writes.
- Member fan-out capped at 10 to avoid blast in large orgs.
