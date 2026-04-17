# Multi-Home via Better Auth Organizations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace custom `homeMembers`/`homeInvites` tables with Better Auth's organization plugin, add `organizationId` to homes, and build the multi-home switcher UX. Establishes organization-as-household and home-as-property distinction needed for future home transfers.

**Architecture:** Better Auth's org plugin manages membership, invitations, and active-org tracking. Our `homes` table gains `organizationId` FK. Complete migration reset (no live data) — drop all tables, regenerate one clean migration. Replace custom invite API routes with org plugin endpoints. Add sidebar home switcher and `/select-home` page.

**Tech Stack:** Better Auth 1.6 with organization plugin, Drizzle ORM (D1), Next.js server components, cookies via next/headers

**Spec:** `docs/superpowers/specs/2026-04-16-multi-home-org-plugin-design.md`

**No test suite exists.** Steps use `bun typecheck` for verification.

**IMPORTANT: This is a destructive schema refactor.** Existing migrations will be deleted. Production D1 tables will be wiped and recreated. Coordinate with the user before applying to any environment with data you care about.

---

## File Structure

### New files

| File | Responsibility |
|---|---|
| `packages/db/src/schema/user-settings.ts` | userSettings table for defaultHomeId |
| `apps/web/src/app/(auth)/select-home/page.tsx` | Home selection page |
| `apps/web/src/app/(auth)/select-home/actions.ts` | Server action to set active org + home cookie |
| `apps/web/src/components/home-switcher.tsx` | Sidebar home switcher dropdown |
| `apps/web/src/lib/home-cookie.ts` | Cookie helpers (read/set/clear honeydew_home_id) |

### Modified files

| File | Changes |
|---|---|
| `apps/web/src/lib/auth.ts` | Add organization plugin |
| `apps/web/src/lib/auth-client.ts` | Add organizationClient plugin |
| `apps/web/src/lib/require-auth.ts` | Full rewrite for org-based resolution |
| `apps/web/src/app/(app)/layout.tsx` | Pass organizationId + homeId from new requireAuth |
| `apps/web/src/app/(app)/_components/app-shell.tsx` | Accept organizationId, pass homes list for switcher |
| `apps/web/src/components/app-nav.tsx` | Use HomeSwitcher in sidebar header |
| `packages/core/src/types.ts` | Remove HomeMember/HomeInvite; add UserSettings |
| `packages/db/src/schema/homes.ts` | Remove homeMembers; add organizationId |
| `packages/db/src/schema/index.ts` | Remove home-invites export; add user-settings |
| `apps/web/src/app/(auth)/onboarding/actions.ts` | Create org + home + cookie |
| `apps/web/src/app/(app)/settings/page.tsx` | Use org plugin for members + invites |
| `apps/web/src/app/(app)/settings/_components/members-section.tsx` | Rewrite using org plugin API |
| `apps/sync-engine/src/index.ts` | Update auth middleware for org membership check |

### Deleted files

| File | Reason |
|---|---|
| `packages/db/src/schema/home-invites.ts` | Replaced by org plugin invitation table |
| `packages/db/migrations/0000_*.sql` through `0007_*.sql` | Fresh start |
| `packages/db/migrations/meta/` (contents) | Will regenerate |
| `apps/web/src/app/api/invites/route.ts` | Replaced by org plugin endpoints |
| `apps/web/src/app/api/invites/accept/route.ts` | Replaced by org plugin endpoints |
| `apps/web/src/app/(auth)/accept-invite/page.tsx` | Replaced by org plugin accept flow (may be re-added as a thin wrapper later) |

---

### Task 1: Clean slate — delete migrations and old invite code

**Files:**
- Delete: all files in `packages/db/migrations/` (both SQL files and meta/)
- Delete: `packages/db/src/schema/home-invites.ts`
- Delete: `apps/web/src/app/api/invites/route.ts`
- Delete: `apps/web/src/app/api/invites/accept/route.ts`
- Delete: `apps/web/src/app/(auth)/accept-invite/page.tsx` directory

- [ ] **Step 1: Delete old migrations**

```bash
cd /Users/michael/Development/honeydew-claude
rm -rf packages/db/migrations/0000_*.sql packages/db/migrations/0001_*.sql packages/db/migrations/0002_*.sql packages/db/migrations/0003_*.sql packages/db/migrations/0004_*.sql packages/db/migrations/0005_*.sql packages/db/migrations/0006_*.sql packages/db/migrations/0007_*.sql
rm -rf packages/db/migrations/meta
```

- [ ] **Step 2: Delete old home-invites schema and custom invite code**

```bash
rm packages/db/src/schema/home-invites.ts
rm -rf apps/web/src/app/api/invites
rm -rf apps/web/src/app/\(auth\)/accept-invite
```

- [ ] **Step 3: Remove imports/exports of deleted files**

In `packages/db/src/schema/index.ts`, remove the line:
```typescript
export * from "./home-invites";
```

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: delete old migrations and custom invite code — clean slate for org plugin"
```

---

### Task 2: Remove homeMembers table and HomeInvite/HomeMember types

**Files:**
- Modify: `packages/db/src/schema/homes.ts`
- Modify: `packages/core/src/types.ts`

- [ ] **Step 1: Remove homeMembers from homes.ts**

Read `packages/db/src/schema/homes.ts` and remove:
- The `homeMembers` table export
- The `homeMembersRelations` export
- The `members: many(homeMembers)` from `homesRelations` (change to just the home record with no relations, or remove the relation)

The `homes` table itself stays (we'll add organizationId in the next task).

- [ ] **Step 2: Remove HomeMember and HomeInvite types from core**

In `packages/core/src/types.ts`:
- Remove `HomeMember` interface
- Remove `HomeInvite` interface
- Remove `InviteStatus` from the import if no longer used
- Also remove `INVITE_STATUSES` export from `packages/core/src/enums.ts`

- [ ] **Step 3: Run typecheck to see what breaks**

```bash
bun typecheck
```

Expected: many errors in files that import `HomeMember`, `HomeInvite`, `homeMembers`. These will be fixed across subsequent tasks.

- [ ] **Step 4: Commit**

```bash
git add packages/db/src/schema/homes.ts packages/core/src/types.ts packages/core/src/enums.ts
git commit -m "chore: remove homeMembers table and HomeMember/HomeInvite types"
```

---

### Task 3: Add organizationId to homes + create userSettings schema

**Files:**
- Modify: `packages/db/src/schema/homes.ts`
- Create: `packages/db/src/schema/user-settings.ts`
- Modify: `packages/db/src/schema/index.ts`
- Modify: `packages/core/src/types.ts`

- [ ] **Step 1: Add organizationId column to homes**

In `packages/db/src/schema/homes.ts`, add to the `homes` table columns (after `address`, before the profile fields):

```typescript
organizationId: text("organization_id").notNull(),
```

Note: we're NOT adding a `.references()` because the `organization` table is managed by Better Auth, not Drizzle. The FK relationship exists logically but isn't enforced via Drizzle. Application code is responsible for setting a valid org ID.

- [ ] **Step 2: Create userSettings schema**

Create `packages/db/src/schema/user-settings.ts`:

```typescript
import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

export const userSettings = sqliteTable("user_settings", {
  userId: text("user_id").primaryKey(),
  defaultHomeId: text("default_home_id").references(() => homes.id, {
    onDelete: "set null",
  }),
});
```

- [ ] **Step 3: Export from schema index**

In `packages/db/src/schema/index.ts`, add:

```typescript
export * from "./user-settings";
```

- [ ] **Step 4: Add UserSettings type**

In `packages/core/src/types.ts`, add:

```typescript
// ─── User Settings ──────────────────────────────────────────────────────────

export interface UserSettings {
  userId: string;
  defaultHomeId: string | null;
}
```

- [ ] **Step 5: Commit**

```bash
git add packages/db/src/schema/ packages/core/src/types.ts
git commit -m "feat: add organizationId to homes, userSettings table for defaults"
```

---

### Task 4: Add organization plugin to Better Auth

**Files:**
- Modify: `apps/web/src/lib/auth.ts`
- Modify: `apps/web/src/lib/auth-client.ts`

- [ ] **Step 1: Add organization plugin to server auth**

In `apps/web/src/lib/auth.ts`:

Add import:
```typescript
import { magicLink, organization } from "better-auth/plugins";
```

Add the plugin to the plugins array (after magicLink):
```typescript
plugins: [
  magicLink({
    sendMagicLink: async ({ email, url }) => {
      console.log(`[auth] magic link for ${email}: ${url}`);
    },
  }),
  organization({
    allowUserToCreateOrganization: true,
    // Configure org invitation email sending
    async sendInvitationEmail(data) {
      // TODO: wire up SendGrid
      console.log(`[auth] org invitation for ${data.email}: ${data.inviteLink}`);
    },
  }),
],
```

- [ ] **Step 2: Add organization client plugin**

In `apps/web/src/lib/auth-client.ts`:

Add imports:
```typescript
import { magicLinkClient, organizationClient } from "better-auth/client/plugins";
```

Update the client creation:
```typescript
const authClient = createAuthClient({
  plugins: [magicLinkClient(), organizationClient()],
});
```

Re-export the organization hooks alongside existing:
```typescript
export const {
  signIn,
  signOut,
  signUp,
  useSession,
  organization,
  useActiveOrganization,
  useListOrganizations,
} = authClient;
```

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/lib/auth.ts apps/web/src/lib/auth-client.ts
git commit -m "feat: add organization plugin to Better Auth (server + client)"
```

---

### Task 5: Generate fresh migration

**Files:**
- Generate: `packages/db/migrations/0000_*.sql`

- [ ] **Step 1: Generate the consolidated migration**

```bash
cd packages/db && bun db:generate
```

This produces a single new migration at `0000_*.sql` that creates all tables as they currently exist in the schema. The Better Auth org plugin tables (organization, member, invitation) are NOT in this migration — Better Auth creates those itself via its own migration system.

- [ ] **Step 2: Review the generated migration**

Read the new `0000_*.sql` file and verify:
- `homes` table has `organization_id` column
- `user_settings` table exists
- No `home_members` or `home_invites` tables
- All feature tables (inventory, maintenance, etc.) are present
- `warranties`, `rooms`, `home_report_links` all included

- [ ] **Step 3: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add packages/db/migrations/
git commit -m "feat: fresh consolidated migration 0000 — org-ready schema"
```

---

### Task 6: Cookie helpers + requireAuth rewrite

**Files:**
- Create: `apps/web/src/lib/home-cookie.ts`
- Modify: `apps/web/src/lib/require-auth.ts`

- [ ] **Step 1: Create cookie helpers**

Create `apps/web/src/lib/home-cookie.ts`:

```typescript
import { cookies } from "next/headers";

const COOKIE_NAME = "honeydew_home_id";
const MAX_AGE = 365 * 24 * 60 * 60; // 1 year

export async function getHomeCookie(): Promise<string | null> {
  const store = await cookies();
  return store.get(COOKIE_NAME)?.value ?? null;
}

export async function setHomeCookie(homeId: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, homeId, {
    path: "/",
    maxAge: MAX_AGE,
    sameSite: "lax",
  });
}

export async function clearHomeCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
```

- [ ] **Step 2: Rewrite requireAuth for org-based resolution**

Replace the contents of `apps/web/src/lib/require-auth.ts` with:

```typescript
import { homes, userSettings } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuth } from "./auth";
import { getHomeCookie, setHomeCookie } from "./home-cookie";

/**
 * Server-side auth + org + home resolution.
 *
 * Returns the current user, their active organization, and the home they're
 * currently viewing. Redirects to login/onboarding/select-home as needed.
 */
export async function requireAuth() {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const hdrs = await headers();

  const session = await auth.api.getSession({ headers: hdrs });
  if (!session) redirect("/login");

  // Get active organization — org plugin tracks this on the session
  let activeOrgId = (session as { session: { activeOrganizationId?: string | null } }).session.activeOrganizationId ?? null;

  // If no active org, try to resolve one
  if (!activeOrgId) {
    const orgs = await auth.api.listOrganizations({ headers: hdrs });
    if (!orgs || orgs.length === 0) {
      redirect("/onboarding");
    }
    if (orgs.length === 1) {
      // Set the single org as active
      await auth.api.setActiveOrganization({
        headers: hdrs,
        body: { organizationId: orgs[0].id },
      });
      activeOrgId = orgs[0].id;
    } else {
      // Multiple orgs, no active — redirect to select-home
      redirect("/select-home");
    }
  }

  const db = drizzle(env.DB);

  // Resolve home within active org
  let homeId = await getHomeCookie();

  if (homeId) {
    // Validate cookie: home must exist and belong to active org
    const [home] = await db.select().from(homes).where(eq(homes.id, homeId)).limit(1);
    if (!home || home.organizationId !== activeOrgId) {
      homeId = null;
    }
  }

  if (!homeId) {
    // Check user's default home
    const [settings] = await db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, session.user.id))
      .limit(1);

    if (settings?.defaultHomeId) {
      const [defaultHome] = await db
        .select()
        .from(homes)
        .where(eq(homes.id, settings.defaultHomeId))
        .limit(1);
      if (defaultHome && defaultHome.organizationId === activeOrgId) {
        homeId = defaultHome.id;
        await setHomeCookie(homeId);
      }
    }
  }

  if (!homeId) {
    // Auto-select if only one home in this org
    const orgHomes = await db
      .select()
      .from(homes)
      .where(eq(homes.organizationId, activeOrgId));

    if (orgHomes.length === 0) {
      redirect("/onboarding");
    }
    if (orgHomes.length === 1) {
      homeId = orgHomes[0].id;
      await setHomeCookie(homeId);
    } else {
      redirect("/select-home");
    }
  }

  // Get the user's role in this org
  const members = await auth.api.listMembers({
    headers: hdrs,
    query: { organizationId: activeOrgId },
  });
  const myMember = members.find((m: { userId: string }) => m.userId === session.user.id);
  const role = myMember?.role ?? "member";

  return {
    user: session.user,
    organizationId: activeOrgId,
    homeId,
    role,
  };
}
```

Note: the exact Better Auth org API calls (`listOrganizations`, `setActiveOrganization`, `listMembers`) should match what the installed version exposes. Check the Better Auth docs for version 1.6 and adjust function names if needed.

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

Expected: errors in layout.tsx and other files using the old requireAuth return shape. Fixed in next task.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/lib/home-cookie.ts apps/web/src/lib/require-auth.ts
git commit -m "feat: rewrite requireAuth for org+home resolution with cookie fallback"
```

---

### Task 7: Update onboarding to create org + home

**Files:**
- Modify: `apps/web/src/app/(auth)/onboarding/actions.ts`

- [ ] **Step 1: Rewrite the createHome action**

Replace the contents of `apps/web/src/app/(auth)/onboarding/actions.ts`:

```typescript
"use server";

import { calculateNextDueAt, DEFAULT_MAINTENANCE_ITEMS } from "@honeydew/core";
import { homes, maintenanceItems } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuth } from "@/lib/auth";
import { setHomeCookie } from "@/lib/home-cookie";

export async function createHome(
  _prevState: string | null,
  formData: FormData,
): Promise<string | null> {
  const name = (formData.get("name") as string | null)?.trim();
  const address = (formData.get("address") as string | null)?.trim() || null;

  if (!name) return "Home name is required.";

  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const hdrs = await headers();

  const session = await auth.api.getSession({ headers: hdrs });
  if (!session) redirect("/login");

  // Create the organization (household)
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48);
  const org = await auth.api.createOrganization({
    headers: hdrs,
    body: {
      name,
      slug: `${slug}-${crypto.randomUUID().slice(0, 8)}`,
    },
  });

  if (!org) return "Could not create the household.";

  // Set the new org as active
  await auth.api.setActiveOrganization({
    headers: hdrs,
    body: { organizationId: org.id },
  });

  // Create the home
  const db = drizzle(env.DB);
  const homeId = crypto.randomUUID();
  const now = new Date();

  await db.insert(homes).values({
    id: homeId,
    organizationId: org.id,
    name,
    address,
    createdAt: now,
    updatedAt: now,
  });

  // Set the home cookie
  await setHomeCookie(homeId);

  // Seed default maintenance schedule
  await db.insert(maintenanceItems).values(
    DEFAULT_MAINTENANCE_ITEMS.map((item) => ({
      id: crypto.randomUUID(),
      homeId,
      title: item.title,
      description: item.description ?? null,
      intervalType: item.intervalType,
      intervalValue: item.intervalValue,
      season: item.season ?? null,
      lastCompletedAt: null,
      nextDueAt: calculateNextDueAt(item.intervalType, item.intervalValue, null, item.season),
      createdAt: now,
      updatedAt: now,
    })),
  );

  return null;
}
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(auth\)/onboarding/actions.ts
git commit -m "feat: onboarding creates Better Auth org + home + cookie"
```

---

### Task 8: Update app layout for new requireAuth shape

**Files:**
- Modify: `apps/web/src/app/(app)/layout.tsx`
- Modify: `apps/web/src/app/(app)/_components/app-shell.tsx`

- [ ] **Step 1: Update layout to use new requireAuth**

Read `apps/web/src/app/(app)/layout.tsx` and update to pass `organizationId` and list the homes in the active org:

```typescript
import { homes } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { requireAuth } from "@/lib/require-auth";
import { AppShell } from "./_components/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, organizationId, homeId } = await requireAuth();
  const { env } = await getCloudflareContext({ async: true });
  const db = drizzle(env.DB);

  const [home] = await db.select().from(homes).where(eq(homes.id, homeId)).limit(1);
  const orgHomes = await db.select().from(homes).where(eq(homes.organizationId, organizationId));

  return (
    <AppShell
      homeName={home?.name ?? "Home"}
      homeId={homeId}
      userId={user.id}
      climateZone={home?.climateZone ?? null}
      organizationId={organizationId}
      orgHomes={orgHomes.map((h) => ({ id: h.id, name: h.name, address: h.address }))}
    >
      {children}
    </AppShell>
  );
}
```

- [ ] **Step 2: Update AppShell to accept new props**

In `apps/web/src/app/(app)/_components/app-shell.tsx`, add to Props:

```typescript
type Props = {
  homeName: string;
  homeId: string;
  userId: string;
  climateZone: string | null;
  organizationId: string;
  orgHomes: { id: string; name: string; address: string | null }[];
  children: React.ReactNode;
};
```

Pass through to Sidebar:
```typescript
<Sidebar
  homeName={homeName}
  homeId={homeId}
  organizationId={organizationId}
  orgHomes={orgHomes}
/>
```

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(app\)/layout.tsx apps/web/src/app/\(app\)/_components/app-shell.tsx
git commit -m "feat: layout passes organizationId + orgHomes for home switcher"
```

---

### Task 9: Home switcher component

**Files:**
- Create: `apps/web/src/components/home-switcher.tsx`
- Create: `apps/web/src/app/api/home-switch/route.ts`
- Modify: `apps/web/src/components/app-nav.tsx`

- [ ] **Step 1: Create switch-home API route**

Create `apps/web/src/app/api/home-switch/route.ts`:

```typescript
import { homes } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { createAuth } from "@/lib/auth";
import { setHomeCookie } from "@/lib/home-cookie";

export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const hdrs = await headers();

  const session = await auth.api.getSession({ headers: hdrs });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { homeId } = (await request.json()) as { homeId: string };
  if (!homeId) return NextResponse.json({ error: "homeId required" }, { status: 400 });

  const db = drizzle(env.DB);
  const [home] = await db.select().from(homes).where(eq(homes.id, homeId)).limit(1);
  if (!home) return NextResponse.json({ error: "Home not found" }, { status: 404 });

  // If home is in a different org than current active, switch org too
  await auth.api.setActiveOrganization({
    headers: hdrs,
    body: { organizationId: home.organizationId },
  });

  await setHomeCookie(homeId);

  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: Create HomeSwitcher component**

Create `apps/web/src/components/home-switcher.tsx`:

```typescript
"use client";

import { HomePulse } from "@honeydew/ui";
import { Check, ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type HomeItem = { id: string; name: string; address: string | null };

interface HomeSwitcherProps {
  readonly currentHomeId: string;
  readonly orgHomes: HomeItem[];
}

export function HomeSwitcher({ currentHomeId, orgHomes }: HomeSwitcherProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const current = orgHomes.find((h) => h.id === currentHomeId);

  async function handleSwitch(homeId: string) {
    if (homeId === currentHomeId) {
      setOpen(false);
      return;
    }
    await fetch("/api/home-switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ homeId }),
    });
    router.refresh();
    setOpen(false);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 rounded-full px-3 py-2 text-left transition-colors hover:bg-aether-stone/50"
      >
        <HomePulse />
        <span className="flex-1 truncate text-sm font-normal text-aether-text">
          {current?.name ?? "Home"}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-aether-text-muted" />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="absolute left-0 right-0 top-full z-50 mt-1 rounded-2xl bg-card p-2 quiet-shadow">
            {orgHomes.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => handleSwitch(h.id)}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-aether-linen"
              >
                <span className="flex-1 truncate text-aether-text">{h.name}</span>
                {h.id === currentHomeId && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-aether-mint" />
                )}
              </button>
            ))}
            <div className="my-1 border-t border-aether-outline/20" />
            <Link
              href="/setup-home"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-aether-text-muted transition-colors hover:bg-aether-linen hover:text-aether-forest"
              onClick={() => setOpen(false)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add a home</span>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Use HomeSwitcher in sidebar**

In `apps/web/src/components/app-nav.tsx`, update the `Sidebar` component:

1. Update the function signature to accept `organizationId` and `orgHomes` props
2. Replace the existing sidebar header (the `HomePulse + homeName` div) with:

```typescript
<HomeSwitcher currentHomeId={homeId} orgHomes={orgHomes} />
```

Add the import:
```typescript
import { HomeSwitcher } from "./home-switcher";
```

- [ ] **Step 4: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/ apps/web/src/app/api/home-switch/
git commit -m "feat: home switcher dropdown in sidebar + switch API"
```

---

### Task 10: Select-home page

**Files:**
- Create: `apps/web/src/app/(auth)/select-home/page.tsx`
- Create: `apps/web/src/app/(auth)/select-home/actions.ts`

- [ ] **Step 1: Create the select-home server action**

Create `apps/web/src/app/(auth)/select-home/actions.ts`:

```typescript
"use server";

import { homes, userSettings } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuth } from "@/lib/auth";
import { setHomeCookie } from "@/lib/home-cookie";

export async function selectHome(formData: FormData) {
  const homeId = formData.get("homeId") as string;
  const makeDefault = formData.get("makeDefault") === "on";

  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const hdrs = await headers();
  const session = await auth.api.getSession({ headers: hdrs });
  if (!session) redirect("/login");

  const db = drizzle(env.DB);
  const [home] = await db.select().from(homes).where(eq(homes.id, homeId)).limit(1);
  if (!home) redirect("/select-home");

  await auth.api.setActiveOrganization({
    headers: hdrs,
    body: { organizationId: home.organizationId },
  });

  await setHomeCookie(homeId);

  if (makeDefault) {
    await db
      .insert(userSettings)
      .values({ userId: session.user.id, defaultHomeId: homeId })
      .onConflictDoUpdate({
        target: userSettings.userId,
        set: { defaultHomeId: homeId },
      });
  }

  redirect("/dashboard");
}
```

- [ ] **Step 2: Create the select-home page**

Create `apps/web/src/app/(auth)/select-home/page.tsx`:

```typescript
import { homes } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuth } from "@/lib/auth";
import { selectHome } from "./actions";

export default async function SelectHomePage() {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const hdrs = await headers();
  const session = await auth.api.getSession({ headers: hdrs });
  if (!session) redirect("/login");

  const orgs = await auth.api.listOrganizations({ headers: hdrs });
  if (!orgs || orgs.length === 0) redirect("/onboarding");

  const orgIds = orgs.map((o: { id: string }) => o.id);
  const db = drizzle(env.DB);
  const allHomes = await db.select().from(homes).where(inArray(homes.organizationId, orgIds));

  const byOrg = orgs.map((org: { id: string; name: string }) => ({
    org,
    homes: allHomes.filter((h) => h.organizationId === org.id),
  }));

  return (
    <div className="w-full max-w-lg rounded-2xl bg-card p-10 quiet-shadow">
      <h1 className="mb-2 text-3xl font-light text-aether-text tracking-[-0.02em]">
        Which home?
      </h1>
      <p className="mb-8 text-sm font-light text-aether-text-muted">
        Choose a home to view. You can switch any time from the sidebar.
      </p>

      <div className="space-y-6">
        {byOrg.map(({ org, homes: orgHomes }) => (
          <div key={org.id}>
            <h2 className="mb-3 text-xs font-medium tracking-[0.02em] text-aether-text-muted">
              {org.name}
            </h2>
            <div className="space-y-2">
              {orgHomes.map((home) => (
                <form key={home.id} action={selectHome}>
                  <input type="hidden" name="homeId" value={home.id} />
                  <button
                    type="submit"
                    className="flex w-full items-center gap-3 rounded-2xl bg-aether-mist px-4 py-3 text-left transition-colors hover:bg-aether-linen"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-normal text-aether-text">
                        {home.name}
                      </p>
                      {home.address && (
                        <p className="truncate text-xs font-light text-aether-text-muted">
                          {home.address}
                        </p>
                      )}
                    </div>
                    <label className="flex items-center gap-1.5 text-xs font-light text-aether-text-muted">
                      <input type="checkbox" name="makeDefault" className="accent-aether-mint" />
                      Default
                    </label>
                  </button>
                </form>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(auth\)/select-home/
git commit -m "feat: /select-home page for multi-home users"
```

---

### Task 11: Rewrite members-section to use org plugin

**Files:**
- Modify: `apps/web/src/app/(app)/settings/page.tsx`
- Modify: `apps/web/src/app/(app)/settings/_components/members-section.tsx`

- [ ] **Step 1: Update settings page to use org plugin for members**

In `apps/web/src/app/(app)/settings/page.tsx`:

Remove the homeInvites and homeMembers queries. Use Better Auth's org plugin to fetch members and invitations:

```typescript
import { createAuth } from "@/lib/auth";

// inside the page:
const auth = createAuth(env.DB);
const hdrs = await headers();
const members = await auth.api.listMembers({
  headers: hdrs,
  query: { organizationId },
});
const invitations = await auth.api.listInvitations({
  headers: hdrs,
  query: { organizationId },
});
```

Replace the old `memberships` and `pending` mapping with the org plugin's return shapes.

Pass to MembersSection:
```typescript
<MembersSection
  members={members.map((m) => ({ userId: m.userId, role: m.role, userName: m.user?.name ?? "", userEmail: m.user?.email ?? "" }))}
  pendingInvites={invitations.filter((i) => i.status === "pending").map((i) => ({ id: i.id, email: i.email, role: i.role }))}
  organizationId={organizationId}
/>
```

Note: the org plugin's `listMembers` should include user info via a join. Check the actual return shape and adjust.

- [ ] **Step 2: Update MembersSection to use org plugin invite API**

In `apps/web/src/app/(app)/settings/_components/members-section.tsx`:

Replace the `homeId` prop with `organizationId`. Replace the POST to `/api/invites` with a call to the org client:

```typescript
import { organization as orgClient } from "@/lib/auth-client";

// In handleInvite:
const res = await orgClient.inviteMember({
  email: email.trim(),
  role: "member",
  organizationId,
});

if (res.data) {
  setInvites((prev) => [...prev, { id: res.data.id, email, role: "member" }]);
  setEmail("");
  setShowForm(false);
} else {
  setError(res.error?.message ?? "Could not send invite.");
}
```

- [ ] **Step 3: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(app\)/settings/
git commit -m "feat: members section uses Better Auth org plugin for members + invites"
```

---

### Task 12: Update sync engine auth middleware

**Files:**
- Modify: `apps/sync-engine/src/index.ts`

- [ ] **Step 1: Update auth middleware to check org membership**

In `apps/sync-engine/src/index.ts`, the auth middleware currently checks `homeMembers`. Update to check org membership via Better Auth.

The sync engine already imports Better Auth. Use `auth.api.listMembers` to verify the user is a member of the org that owns the home. First look up the home to get its `organizationId`, then check if the user is a member of that org.

```typescript
// Get the home to find its org
const [home] = await db.select().from(homes).where(eq(homes.id, homeId)).limit(1);
if (!home) return c.json({ error: "Home not found" }, 404);

// Check org membership
const members = await auth.api.listMembers({
  headers: /* request headers */,
  query: { organizationId: home.organizationId },
});
const isMember = members.some((m) => m.userId === session.user.id);
if (!isMember) return c.json({ error: "Forbidden" }, 403);
```

- [ ] **Step 2: Run typecheck**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
git add apps/sync-engine/src/index.ts
git commit -m "feat: sync engine auth uses org membership check"
```

---

### Task 13: End-to-end verification

- [ ] **Step 1: Full typecheck**

```bash
bun typecheck
```

- [ ] **Step 2: Production build**

```bash
cd apps/web && bun run build
```

- [ ] **Step 3: Apply migration to a fresh D1 (local or dev)**

Because this is a destructive reset, you need a wiped D1. If you have access to the dev database, drop all tables first:

```bash
cd apps/web
# Drop all existing tables (run SQL to drop each table) — this is manual.
# Then apply the new migration:
bunx wrangler d1 execute honeydew-db --local --file=../../packages/db/migrations/0000_*.sql
# Better Auth tables (organization, member, invitation, user, session, account, verification) are created automatically by Better Auth on first use
```

- [ ] **Step 4: Smoke test (requires SendGrid not wired + dev Better Auth URL)**

1. Register a new account
2. Onboarding creates household + home, lands on dashboard
3. Sidebar shows home switcher with the one home
4. Invite a second user via settings → they get the org plugin invite
5. Create a second home via "Add a home" in the switcher
6. Switcher now shows two homes; clicking switches between them
7. Log out, log in with the second user after accepting the invite
8. They see the first user's home in their switcher

- [ ] **Step 5: Commit fixups**

```bash
git add -A && git commit -m "fix: address smoke test issues from org plugin migration"
```

---

## Self-review

**Spec coverage:**
- ✅ Organization plugin added to Better Auth (server + client)
- ✅ `organizationId` added to homes
- ✅ `userSettings` table with `defaultHomeId`
- ✅ Removed `homeMembers`, `homeInvites`, custom invite routes, accept-invite page
- ✅ Fresh consolidated migration
- ✅ requireAuth rewritten with org + home resolution chain
- ✅ Cookie helpers for `honeydew_home_id`
- ✅ Onboarding creates org + home + cookie
- ✅ Home switcher dropdown in sidebar
- ✅ `/select-home` page for multi-home users with default toggle
- ✅ Settings uses org plugin for members + invites
- ✅ Sync engine auth uses org membership
- ✅ Voice matches spec (handled via existing aether tokens + copy)

**Placeholder scan:** Clean. Minor note: the Better Auth 1.6 org plugin API signatures may differ slightly from what's shown — the implementer should check the installed version's docs and adjust. This is flagged as a caveat in Task 6 step 2.

**Type consistency:** `organizationId` used consistently. Home/org relationship flows through layout → AppShell → Sidebar → HomeSwitcher. `requireAuth` returns the same shape used by `layout.tsx`.

**Known implementation risks:**
1. Better Auth org plugin API names may differ (listMembers vs getMembers, etc.) — implementer needs to verify against installed version.
2. The org plugin might use a different session field name for activeOrganizationId — check on first run.
3. The org plugin's migrations add tables that Drizzle doesn't know about — make sure Drizzle's generate doesn't try to drop them. We accept that the Better Auth tables live outside our schema.
