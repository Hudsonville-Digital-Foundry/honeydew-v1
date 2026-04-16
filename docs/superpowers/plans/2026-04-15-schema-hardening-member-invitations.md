# Schema Hardening + Member Invitations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix foundational schema gaps (completedAt on tasks, document categories) and build the member invitation system so the "shared home" value proposition works end-to-end.

**Architecture:** Add `completedAt` timestamp and `document.category` columns via a new Drizzle migration. Add a `homeInvites` table for invite tokens. Build server-side API routes for creating/accepting invites (using Better Auth sessions). Build a settings UI for listing members and sending invites. The accept-invite flow creates a `homeMembers` row and redirects to dashboard.

**Tech Stack:** Drizzle ORM (SQLite/D1), Better Auth, Hono (sync engine auth check), Next.js server actions + API routes, shadcn/ui Sheet + Button components, SendGrid for invite emails (placeholder console.log until wired).

**Prerequisites:** None — this is the first Phase 1 plan. Other Phase 1 plans (shopping lists, notifications) depend on this one shipping first.

**Scope notes:**
- `tasks.assignedTo` stays as `text` for now (not an FK to users) because the sync engine stores it as a string in DO state. Changing it to a real FK requires migrating DO storage, which is out of scope. We'll validate it against homeMembers in the UI layer.
- No test suite exists yet (per CLAUDE.md). Steps use `bun typecheck` and manual verification instead of TDD.

---

## File Structure

### New files
| File | Responsibility |
|---|---|
| `packages/db/src/schema/home-invites.ts` | Drizzle schema for `home_invites` table |
| `packages/db/migrations/0001_*.sql` | Auto-generated migration (completedAt + category + invites) |
| `apps/web/src/app/api/invites/route.ts` | POST (create invite), GET (list invites for home) |
| `apps/web/src/app/api/invites/accept/route.ts` | GET (accept invite via token, create membership) |
| `apps/web/src/app/(app)/settings/_components/members-section.tsx` | Members list + invite form UI |
| `apps/web/src/app/(auth)/accept-invite/page.tsx` | Public page: validates token, prompts login/register, then joins home |

### Modified files
| File | Changes |
|---|---|
| `packages/db/src/schema/tasks.ts` | Add `completedAt` column |
| `packages/db/src/schema/documents.ts` | Add `category` column |
| `packages/db/src/schema/index.ts` | Export new `homeInvites` schema |
| `packages/core/src/types.ts` | Add `completedAt` to Task, `category` to Document type, add `HomeInvite` type |
| `packages/core/src/enums.ts` | Add `DOCUMENT_CATEGORIES` and `INVITE_STATUSES` |
| `packages/core/src/index.ts` | Export new types |
| `apps/web/src/lib/db/collections/tasks.ts` | Serialize/deserialize `completedAt` |
| `apps/web/src/app/(app)/tasks/_components/task-row.tsx` | Set `completedAt` when toggling done |
| `apps/web/src/app/(app)/settings/page.tsx` | Render MembersSection |
| `apps/web/src/app/(app)/settings/_components/home-settings.tsx` | Add members section below identity |

---

## Task 1: Add `completedAt` to tasks schema

**Files:**
- Modify: `packages/db/src/schema/tasks.ts:5-29`
- Modify: `packages/core/src/types.ts:31-42`

- [ ] **Step 1: Add completedAt column to Drizzle schema**

In `packages/db/src/schema/tasks.ts`, add after the `assignedTo` column (line 21):

```typescript
completedAt: integer("completed_at", { mode: "timestamp" }),
```

The full `tasks` table definition becomes:

```typescript
export const tasks = sqliteTable("tasks", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status", { enum: ["todo", "in_progress", "done", "cancelled"] })
    .notNull()
    .default("todo"),
  priority: text("priority", { enum: ["low", "medium", "high", "urgent"] })
    .notNull()
    .default("medium"),
  dueDate: integer("due_date", { mode: "timestamp" }),
  assignedTo: text("assigned_to"),
  completedAt: integer("completed_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});
```

- [ ] **Step 2: Update Task type in core**

In `packages/core/src/types.ts`, add `completedAt` to the `Task` interface after `assignedTo`:

```typescript
export interface Task {
  id: string;
  homeId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  dueDate: Date | null;
  assignedTo: string | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
```

- [ ] **Step 3: Update tasks sync collection serializer/deserializer**

In `apps/web/src/lib/db/collections/tasks.ts`:

Add to `deserialize()` function after the `assignedTo` line:
```typescript
completedAt: fromTs(row.completedAt),
```

Add to `serialize()` function after the `assignedTo` block:
```typescript
if (task.completedAt !== undefined) out.completedAt = toTs(task.completedAt);
```

- [ ] **Step 4: Update task-row.tsx to set completedAt**

In `apps/web/src/app/(app)/tasks/_components/task-row.tsx`, inside `handleToggleDone`, update the collection.update call:

```typescript
const tx = collection.update(task.id, (draft) => {
  draft.status = isDone ? "todo" : "done";
  draft.completedAt = isDone ? null : now;
  draft.updatedAt = now;
});
```

- [ ] **Step 5: Update add-task-sheet.tsx to include completedAt in insert**

In `apps/web/src/app/(app)/tasks/_components/add-task-sheet.tsx`, add `completedAt: null` to the `collection.insert()` call.

- [ ] **Step 6: Run typecheck**

```bash
bun typecheck
```

Expected: clean (0 errors). The field is nullable so existing code that doesn't set it will still compile.

- [ ] **Step 7: Commit**

```bash
git add packages/db/src/schema/tasks.ts packages/core/src/types.ts apps/web/src/lib/db/collections/tasks.ts apps/web/src/app/(app)/tasks/_components/task-row.tsx apps/web/src/app/(app)/tasks/_components/add-task-sheet.tsx
git commit -m "feat: add completedAt timestamp to tasks schema and sync collection"
```

---

## Task 2: Add document categories

**Files:**
- Modify: `packages/db/src/schema/documents.ts:5-21`
- Modify: `packages/core/src/types.ts` (add Document interface if missing, or ensure category is added)
- Modify: `packages/core/src/enums.ts`

- [ ] **Step 1: Add DOCUMENT_CATEGORIES enum to core**

In `packages/core/src/enums.ts`, add at the end:

```typescript
// Document categories
export const DOCUMENT_CATEGORIES = [
  "warranty",
  "manual",
  "lease",
  "insurance",
  "receipt",
  "inspection",
  "permit",
  "other",
] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];
```

- [ ] **Step 2: Add category column to documents schema**

In `packages/db/src/schema/documents.ts`, add after the `storageKey` column:

```typescript
category: text("category", {
  enum: ["warranty", "manual", "lease", "insurance", "receipt", "inspection", "permit", "other"],
}),
```

- [ ] **Step 3: Add Document type to core types if not present, with category**

Check if a `Document` type exists in `packages/core/src/types.ts`. If not, add:

```typescript
export interface Document {
  id: string;
  homeId: string;
  uploadedById: string;
  name: string;
  size: number;
  mimeType: string;
  storageKey: string;
  category: DocumentCategory | null;
  createdAt: Date;
}
```

If it already exists, add the `category` field.

- [ ] **Step 4: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 5: Commit**

```bash
git add packages/db/src/schema/documents.ts packages/core/src/enums.ts packages/core/src/types.ts
git commit -m "feat: add category field to documents schema"
```

---

## Task 3: Create homeInvites schema + generate migration

**Files:**
- Create: `packages/db/src/schema/home-invites.ts`
- Modify: `packages/db/src/schema/index.ts`
- Modify: `packages/core/src/enums.ts`
- Modify: `packages/core/src/types.ts`
- Generate: `packages/db/migrations/0001_*.sql`

- [ ] **Step 1: Add INVITE_STATUSES enum**

In `packages/core/src/enums.ts`, add:

```typescript
// Invite statuses
export const INVITE_STATUSES = ["pending", "accepted", "expired", "revoked"] as const;
export type InviteStatus = (typeof INVITE_STATUSES)[number];
```

- [ ] **Step 2: Add HomeInvite type**

In `packages/core/src/types.ts`, add:

```typescript
import type { DocumentCategory, InviteStatus } from "./enums";

// ─── Invites ────────────────────────────────────────────────────────────────

export interface HomeInvite {
  id: string;
  homeId: string;
  invitedByUserId: string;
  email: string;
  token: string;
  role: HomeRole;
  status: InviteStatus;
  expiresAt: Date;
  createdAt: Date;
}
```

- [ ] **Step 3: Create home-invites.ts schema**

Create `packages/db/src/schema/home-invites.ts`:

```typescript
import { relations } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

export const homeInvites = sqliteTable(
  "home_invites",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    homeId: text("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    invitedByUserId: text("invited_by_user_id").notNull(),
    email: text("email").notNull(),
    token: text("token").notNull(),
    role: text("role", { enum: ["owner", "member", "guest"] })
      .notNull()
      .default("member"),
    status: text("status", { enum: ["pending", "accepted", "expired", "revoked"] })
      .notNull()
      .default("pending"),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [uniqueIndex("home_invites_token_idx").on(table.token)],
);

export const homeInvitesRelations = relations(homeInvites, ({ one }) => ({
  home: one(homes, { fields: [homeInvites.homeId], references: [homes.id] }),
}));
```

- [ ] **Step 4: Export from schema index**

In `packages/db/src/schema/index.ts`, add:

```typescript
export * from "./home-invites";
```

- [ ] **Step 5: Generate the migration**

```bash
cd packages/db && bun db:generate
```

This generates a new migration SQL file covering: `completedAt` on tasks, `category` on documents, and the new `home_invites` table.

- [ ] **Step 6: Review the generated SQL**

Read the generated file in `packages/db/migrations/` and verify it contains:
- `ALTER TABLE tasks ADD COLUMN completed_at integer;`
- `ALTER TABLE documents ADD COLUMN category text;`
- `CREATE TABLE home_invites (...)` with the token unique index

- [ ] **Step 7: Apply the migration to D1**

```bash
cd apps/web && bunx wrangler d1 execute honeydew-db --remote --file=../../packages/db/migrations/0001_*.sql
```

- [ ] **Step 8: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 9: Commit**

```bash
git add packages/db/src/schema/home-invites.ts packages/db/src/schema/index.ts packages/db/migrations/ packages/core/src/enums.ts packages/core/src/types.ts
git commit -m "feat: add homeInvites table, completedAt column, document category — migration 0001"
```

---

## Task 4: Create invite API route

**Files:**
- Create: `apps/web/src/app/api/invites/route.ts`

- [ ] **Step 1: Create the invites API route**

Create `apps/web/src/app/api/invites/route.ts`:

```typescript
import { homeInvites, homeMembers } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { createAuth } from "@/lib/auth";

/**
 * GET /api/invites?homeId=xxx
 * Returns pending invites for a home. Requires membership.
 */
export async function GET(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const homeId = url.searchParams.get("homeId");
  if (!homeId) return NextResponse.json({ error: "homeId required" }, { status: 400 });

  const db = drizzle(env.DB);

  // Verify membership
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(and(eq(homeMembers.homeId, homeId), eq(homeMembers.userId, session.user.id)))
    .limit(1);
  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const invites = await db
    .select()
    .from(homeInvites)
    .where(and(eq(homeInvites.homeId, homeId), eq(homeInvites.status, "pending")));

  return NextResponse.json(invites);
}

/**
 * POST /api/invites
 * Creates an invite. Body: { homeId, email, role? }
 * Generates a secure token, stores the invite, returns it.
 */
export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { homeId, email, role = "member" } = body as {
    homeId: string;
    email: string;
    role?: "member" | "guest";
  };

  if (!homeId || !email) {
    return NextResponse.json({ error: "homeId and email required" }, { status: 400 });
  }

  const db = drizzle(env.DB);

  // Verify the inviter is an owner or member
  const [inviter] = await db
    .select()
    .from(homeMembers)
    .where(and(eq(homeMembers.homeId, homeId), eq(homeMembers.userId, session.user.id)))
    .limit(1);
  if (!inviter || inviter.role === "guest") {
    return NextResponse.json({ error: "Only owners and members can invite" }, { status: 403 });
  }

  // Check if email is already a member
  const [existingMember] = await db
    .select()
    .from(homeMembers)
    .where(eq(homeMembers.homeId, homeId))
    .limit(100);
  // Note: we can't check by email directly since homeMembers stores userId.
  // We'll skip this check for now — the accept flow handles duplicates gracefully.

  // Check if there's already a pending invite for this email + home
  const [existingInvite] = await db
    .select()
    .from(homeInvites)
    .where(
      and(
        eq(homeInvites.homeId, homeId),
        eq(homeInvites.email, email.toLowerCase()),
        eq(homeInvites.status, "pending"),
      ),
    )
    .limit(1);
  if (existingInvite) {
    return NextResponse.json({ error: "An invite is already pending for this email" }, { status: 409 });
  }

  // Generate a secure token
  const tokenBytes = new Uint8Array(32);
  crypto.getRandomValues(tokenBytes);
  const token = Array.from(tokenBytes, (b) => b.toString(16).padStart(2, "0")).join("");

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

  const invite = {
    id: crypto.randomUUID(),
    homeId,
    invitedByUserId: session.user.id,
    email: email.toLowerCase(),
    token,
    role,
    status: "pending" as const,
    expiresAt,
    createdAt: now,
  };

  await db.insert(homeInvites).values(invite);

  // TODO: Send invite email via SendGrid
  // For now, log the accept URL
  const acceptUrl = `${process.env.BETTER_AUTH_URL ?? "http://localhost:3000"}/accept-invite?token=${token}`;
  console.log(`[invite] ${session.user.email} invited ${email} to home ${homeId}: ${acceptUrl}`);

  return NextResponse.json({ ...invite, acceptUrl }, { status: 201 });
}
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/api/invites/route.ts
git commit -m "feat: create invite API — POST creates invites, GET lists pending"
```

---

## Task 5: Create accept-invite API route

**Files:**
- Create: `apps/web/src/app/api/invites/accept/route.ts`

- [ ] **Step 1: Create the accept endpoint**

Create `apps/web/src/app/api/invites/accept/route.ts`:

```typescript
import { homeInvites, homeMembers } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { createAuth } from "@/lib/auth";

/**
 * POST /api/invites/accept
 * Body: { token }
 * Requires authenticated session. Creates homeMembers row, marks invite accepted.
 */
export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { token } = (await request.json()) as { token: string };
  if (!token) return NextResponse.json({ error: "token required" }, { status: 400 });

  const db = drizzle(env.DB);

  // Look up the invite
  const [invite] = await db
    .select()
    .from(homeInvites)
    .where(and(eq(homeInvites.token, token), eq(homeInvites.status, "pending")))
    .limit(1);

  if (!invite) {
    return NextResponse.json({ error: "Invite not found or already used" }, { status: 404 });
  }

  // Check expiry
  if (invite.expiresAt < new Date()) {
    await db
      .update(homeInvites)
      .set({ status: "expired" })
      .where(eq(homeInvites.id, invite.id));
    return NextResponse.json({ error: "Invite has expired" }, { status: 410 });
  }

  // Check if user is already a member
  const [existing] = await db
    .select()
    .from(homeMembers)
    .where(
      and(eq(homeMembers.homeId, invite.homeId), eq(homeMembers.userId, session.user.id)),
    )
    .limit(1);

  if (existing) {
    // Already a member — just mark invite accepted and redirect
    await db
      .update(homeInvites)
      .set({ status: "accepted" })
      .where(eq(homeInvites.id, invite.id));
    return NextResponse.json({ homeId: invite.homeId, alreadyMember: true });
  }

  // Create membership
  await db.insert(homeMembers).values({
    homeId: invite.homeId,
    userId: session.user.id,
    role: invite.role,
    createdAt: new Date(),
  });

  // Mark invite accepted
  await db
    .update(homeInvites)
    .set({ status: "accepted" })
    .where(eq(homeInvites.id, invite.id));

  return NextResponse.json({ homeId: invite.homeId, alreadyMember: false });
}
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/api/invites/accept/route.ts
git commit -m "feat: accept-invite API — validates token, creates membership"
```

---

## Task 6: Create accept-invite UI page

**Files:**
- Create: `apps/web/src/app/(auth)/accept-invite/page.tsx`

- [ ] **Step 1: Create the accept invite page**

This page is where users land from the invite email link. It:
1. Reads `?token=` from URL
2. If user is logged in, calls POST /api/invites/accept and redirects to dashboard
3. If user is not logged in, shows login/register prompt with the token preserved

Create `apps/web/src/app/(auth)/accept-invite/page.tsx`:

```typescript
"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function AcceptInvitePage() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState<"checking" | "needs-auth" | "accepting" | "error">("checking");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setError("No invite token provided.");
      return;
    }

    async function tryAccept() {
      const session = await authClient.getSession();
      if (!session?.data?.session) {
        setStatus("needs-auth");
        return;
      }

      setStatus("accepting");
      const res = await fetch("/api/invites/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      if (res.ok) {
        router.push("/dashboard");
      } else {
        const data = await res.json();
        setStatus("error");
        setError(data.error ?? "Could not accept invite.");
      }
    }

    tryAccept();
  }, [token, router]);

  if (status === "checking" || status === "accepting") {
    return (
      <div className="w-full max-w-sm rounded-2xl bg-card p-10 quiet-shadow text-center">
        <p className="text-sm font-light text-aether-text-muted">Joining the home…</p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="w-full max-w-sm rounded-2xl bg-card p-10 quiet-shadow text-center">
        <h1 className="text-2xl font-light text-aether-text tracking-[-0.02em] mb-4">
          Invite issue
        </h1>
        <p className="text-sm font-light text-aether-text-muted mb-6">{error}</p>
        <Link
          href="/"
          className="text-aether-forest underline underline-offset-4 hover:text-aether-mint text-sm"
        >
          Go to honeydew
        </Link>
      </div>
    );
  }

  // needs-auth
  return (
    <div className="w-full max-w-sm rounded-2xl bg-card p-10 quiet-shadow">
      <h1 className="text-2xl font-light text-aether-text tracking-[-0.02em] mb-2">
        You've been invited.
      </h1>
      <p className="text-sm font-light text-aether-text-muted mb-8">
        Sign in or create an account to join the home.
      </p>
      <div className="flex flex-col gap-3">
        <Link
          href={`/login?redirect=${encodeURIComponent(`/accept-invite?token=${token}`)}`}
          className="block w-full rounded-full bg-aether-forest px-6 py-3 text-center text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          Sign in
        </Link>
        <Link
          href={`/register?redirect=${encodeURIComponent(`/accept-invite?token=${token}`)}`}
          className="block w-full rounded-full border border-aether-outline/40 px-6 py-3 text-center text-sm font-light text-aether-text transition-colors hover:bg-aether-linen"
        >
          Create an account
        </Link>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Update login + register to support `?redirect=` param**

In `apps/web/src/app/(auth)/login/page.tsx`, update the `router.push("/dashboard")` line in `handleSubmit`:

```typescript
const params = new URLSearchParams(window.location.search);
const redirect = params.get("redirect") ?? "/dashboard";
router.push(redirect);
```

Do the same in `apps/web/src/app/(auth)/register/page.tsx`, changing `router.push("/onboarding")` to:

```typescript
const params = new URLSearchParams(window.location.search);
const redirect = params.get("redirect") ?? "/onboarding";
router.push(redirect);
```

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/(auth)/accept-invite/ apps/web/src/app/(auth)/login/page.tsx apps/web/src/app/(auth)/register/page.tsx
git commit -m "feat: accept-invite page with auth redirect flow"
```

---

## Task 7: Members section in settings UI

**Files:**
- Create: `apps/web/src/app/(app)/settings/_components/members-section.tsx`
- Modify: `apps/web/src/app/(app)/settings/page.tsx`

- [ ] **Step 1: Create MembersSection component**

Create `apps/web/src/app/(app)/settings/_components/members-section.tsx`:

```typescript
"use client";

import type { HomeRole } from "@honeydew/core";
import { Button, cn } from "@honeydew/ui";
import { Plus, Send } from "lucide-react";
import { useState } from "react";
import { useDb } from "@/lib/db";

type Member = {
  userId: string;
  role: HomeRole;
  userName: string;
  userEmail: string;
};

type PendingInvite = {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
};

type Props = {
  members: Member[];
  pendingInvites: PendingInvite[];
};

export function MembersSection({ members, pendingInvites: initialInvites }: Props) {
  const { homeId } = useDb();
  const [invites, setInvites] = useState(initialInvites);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSending(true);
    setError("");

    const res = await fetch("/api/invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ homeId, email: email.trim() }),
    });

    if (res.ok) {
      const invite = await res.json();
      setInvites((prev) => [...prev, invite]);
      setEmail("");
      setShowForm(false);
    } else {
      const data = await res.json();
      setError(data.error ?? "Could not send invite.");
    }
    setSending(false);
  }

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
          Household
        </h2>
        {!showForm && (
          <Button
            variant="whisper"
            size="pill-sm"
            onClick={() => setShowForm(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Invite someone
          </Button>
        )}
      </div>

      <div className="rounded-2xl bg-card px-5 whisper-lift">
        {/* Current members */}
        {members.map((member) => (
          <div
            key={member.userId}
            className="flex items-center gap-4 py-4 first:pt-5 last:pb-5"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-aether-mint-soft text-xs font-medium text-aether-forest-deep">
              {member.userName
                .split(" ")
                .map((n) => n[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-normal text-aether-text">
                {member.userName}
              </p>
              <p className="truncate text-xs font-light text-aether-text-muted">
                {member.userEmail}
              </p>
            </div>
            <span className="text-xs font-light text-aether-text-muted capitalize">
              {member.role}
            </span>
          </div>
        ))}

        {/* Pending invites */}
        {invites.map((invite) => (
          <div
            key={invite.id}
            className="flex items-center gap-4 py-4 first:pt-5 last:pb-5"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-aether-stone text-xs font-medium text-aether-text-muted">
              ?
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-normal text-aether-text-muted">
                {invite.email}
              </p>
              <p className="text-xs font-light text-aether-text-muted">
                Invite pending
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Invite form */}
      {showForm && (
        <form
          onSubmit={handleInvite}
          className="mt-4 flex items-end gap-3"
        >
          <div className="flex-1">
            <label
              htmlFor="invite-email"
              className="mb-2 block text-xs font-medium text-aether-text-muted tracking-[0.02em]"
            >
              Their email
            </label>
            <input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="partner@example.com"
              required
              className="w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text placeholder:text-aether-text-muted focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
            />
          </div>
          <Button
            type="submit"
            variant="anchor"
            size="pill-sm"
            disabled={sending || !email.trim()}
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? "Sending…" : "Send"}
          </Button>
        </form>
      )}

      {error && (
        <p className="mt-3 text-sm font-light text-destructive">{error}</p>
      )}
    </section>
  );
}
```

- [ ] **Step 2: Load members + invites in settings page and render MembersSection**

In `apps/web/src/app/(app)/settings/page.tsx`, import `MembersSection` and load the data server-side:

```typescript
import { homeInvites, homeMembers, homes } from "@honeydew/db";
import { user as userTable } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { requireAuth } from "@/lib/require-auth";
import { HomeSettings } from "./_components/home-settings";
import { MembersSection } from "./_components/members-section";

export default async function SettingsPage() {
  const { homeId } = await requireAuth();
  const { env } = await getCloudflareContext({ async: true });
  const db = drizzle(env.DB);
  const [home] = await db.select().from(homes).where(eq(homes.id, homeId)).limit(1);
  if (!home) return null;

  // Load members with user details
  const memberships = await db
    .select({
      userId: homeMembers.userId,
      role: homeMembers.role,
      userName: userTable.name,
      userEmail: userTable.email,
    })
    .from(homeMembers)
    .innerJoin(userTable, eq(homeMembers.userId, userTable.id))
    .where(eq(homeMembers.homeId, homeId));

  // Load pending invites
  const pending = await db
    .select()
    .from(homeInvites)
    .where(and(eq(homeInvites.homeId, homeId), eq(homeInvites.status, "pending")));

  return (
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <div className="mb-10">
        <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">Home</h1>
        <p className="mt-1 text-sm font-light text-aether-text-muted">
          How the home remembers itself.
        </p>
      </div>
      <HomeSettings home={home} />
      <MembersSection
        members={memberships}
        pendingInvites={pending.map((i) => ({
          id: i.id,
          email: i.email,
          role: i.role,
          expiresAt: i.expiresAt.toISOString(),
        }))}
      />
    </div>
  );
}
```

Note: The import of `user as userTable` from `@honeydew/db` requires the auth schema to export the `user` table. Check that `packages/db/src/schema/auth.ts` exports `user` and that `packages/db/src/schema/index.ts` exports it. The Better Auth adapter creates this table — verify the export name matches.

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/(app)/settings/
git commit -m "feat: members list + invite form in settings page"
```

---

## Task 8: Verify end-to-end + final commit

- [ ] **Step 1: Run full typecheck**

```bash
bun typecheck
```

- [ ] **Step 2: Run build**

```bash
cd apps/web && bun run build
```

- [ ] **Step 3: Manual smoke test**

Boot dev (`bun dev`), sign in, go to Settings:
1. Verify your name + email appear in the Household section
2. Click "Invite someone", enter an email, click Send
3. Check the terminal for the logged `[invite]` URL
4. Open the URL in an incognito window
5. Verify you see "You've been invited" with Sign in / Create account options
6. Create a new account, verify you land on /dashboard (not onboarding)
7. Return to original session's Settings — verify the invite shows "accepted" or the new member appears

- [ ] **Step 4: Final commit if any fixups were needed**

```bash
git add -A && git commit -m "fix: address smoke test issues from invite flow"
```

---

## Follow-up plans (not in this document)

1. **Shopping lists** — new `shopping_items` table + sync collection + dedicated UI page + mobile quick-add
2. **Notifications + PWA** — Cloudflare Cron Trigger for due-date checking, SendGrid email reminders, web push via Service Worker, PWA manifest + install prompt
3. **Dashboard quick-complete + activity feed** — uses the `completedAt` field shipped here to show inline completion and recent member activity
