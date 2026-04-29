# Household Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `/household` page (parallel to `/profile`) that owns members, billing, and usage; surface the active household's plan in the user menu; cap Family/Founder homes at 2.

**Architecture:** Two PRs. PR A is UI-only and reads the existing `GET /v1/me/subscription` API: it adds `/household`, lifts `MembersSection` from `/settings`, adds a household-name editor, and adds a plan pill + "Household" link to the sidebar user menu. PR B extends the subscription API with `usage` and `effectiveTier`, wires the usage rows on `/household`, and enforces a 2-home cap for Family/Founder on `POST /v1/homes`.

**Tech Stack:** Next.js App Router (apps/web), Hono + @hono/zod-openapi (apps/api), Drizzle ORM (D1), Better Auth org plugin, TanStack Query, shadcn/ui via @honeydew/ui. No test suite is configured; verification is manual via the dev preview.

**Spec:** `docs/superpowers/specs/2026-04-29-household-management-design.md`

---

## File Map

**PR A — UI**
- Create: `apps/web/src/app/(app)/household/page.tsx`
- Create: `apps/web/src/app/(app)/household/_components/plan-section.tsx`
- Create: `apps/web/src/app/(app)/household/_components/usage-section.tsx` (renders `—` placeholders in PR A)
- Create: `apps/web/src/app/(app)/household/_components/household-name-section.tsx`
- Create: `apps/web/src/app/(app)/household/_components/members-section.tsx` (moved from settings)
- Modify: `apps/web/src/app/(app)/_components/app-sidebar.tsx` (add plan pill + Household menu item)
- Modify: `apps/web/src/app/(app)/settings/page.tsx` (remove MembersSection import + render)
- Delete: `apps/web/src/app/(app)/settings/_components/members-section.tsx`

**PR B — API + entitlement**
- Modify: `apps/api/src/routes/billing.ts` (extend `GET /v1/me/subscription` with `usage` + `effectiveTier`)
- Modify: `apps/api/src/routes/homes.ts` (2-home cap for Family/Founder on POST)
- Modify: `apps/web/src/lib/hooks/billing.ts` (extend `Subscription` type)
- Modify: `apps/web/src/app/(app)/household/_components/usage-section.tsx` (render real values)
- Modify: `apps/web/src/lib/api.ts` or wherever `PLAN_HOME_LIMIT` 402 is surfaced — add tier-aware error message in the home-creation flow (likely `apps/web/src/app/(app)/_components/create-home-*` — locate during the task)

---

# PR A — `/household` page + plan pill

## Task A1: Scaffold `/household` route

**Files:**
- Create: `apps/web/src/app/(app)/household/page.tsx`

- [ ] **Step 1: Create the page file**

```tsx
// apps/web/src/app/(app)/household/page.tsx
"use client";

import { PageHeader } from "@honeydew/ui";
import { HouseholdNameSection } from "./_components/household-name-section";
import { MembersSection } from "./_components/members-section";
import { PlanSection } from "./_components/plan-section";
import { UsageSection } from "./_components/usage-section";

export default function HouseholdPage() {
  return (
    <div className="space-y-4">
      <PageHeader title="Household" description="Members, billing, and usage for your household." />
      <PlanSection />
      <UsageSection />
      <div id="members" className="scroll-mt-6">
        <MembersSection />
      </div>
      <HouseholdNameSection />
    </div>
  );
}
```

- [ ] **Step 2: Stub the four section components**

Create each file with a minimal `Card` placeholder so the page compiles. Do not implement logic yet.

```tsx
// apps/web/src/app/(app)/household/_components/plan-section.tsx
"use client";
import { Card } from "@honeydew/ui";
export function PlanSection() {
  return <Card className="p-4">Plan (TODO)</Card>;
}
```

Repeat the same pattern for `usage-section.tsx`, `household-name-section.tsx`, and `members-section.tsx`.

- [ ] **Step 3: Verify page renders**

Run `cd apps/web && bun dev` (and `cd apps/api && bun dev` in another terminal). Visit `http://localhost:3000/household` while signed in. You should see four "TODO" cards. No console errors.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(app\)/household
git commit -m "feat(household): scaffold /household route with section stubs"
```

---

## Task A2: Move `MembersSection` from `/settings` → `/household`

**Files:**
- Read: `apps/web/src/app/(app)/settings/_components/members-section.tsx`
- Create: `apps/web/src/app/(app)/household/_components/members-section.tsx` (replaces the stub from A1)
- Modify: `apps/web/src/app/(app)/settings/page.tsx`
- Delete: `apps/web/src/app/(app)/settings/_components/members-section.tsx`

- [ ] **Step 1: Copy the file verbatim**

```bash
cp apps/web/src/app/\(app\)/settings/_components/members-section.tsx \
   apps/web/src/app/\(app\)/household/_components/members-section.tsx
```

The component imports nothing from the settings folder (it uses `@/lib/auth-client`, `@/lib/providers/home-provider`, `@/lib/toasts`, and `@honeydew/ui`), so no rewrites are needed.

- [ ] **Step 2: Remove from `/settings/page.tsx`**

Open `apps/web/src/app/(app)/settings/page.tsx` and delete the `MembersSection` import and the `<div id="members">…</div>` block. Update the `PageHeader` description if it implies members are still here.

- [ ] **Step 3: Delete the old file**

```bash
git rm apps/web/src/app/\(app\)/settings/_components/members-section.tsx
```

- [ ] **Step 4: Find and update stale `/settings#members` links**

```bash
rg -n "/settings#members" apps/web/src
```

Replace any hits with `/household#members`. If no hits, skip.

- [ ] **Step 5: Verify**

Reload `/household` — Members section now renders the full members UI (existing behavior). Reload `/settings` — Members is gone; rooms, address, report links remain.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "refactor(household): move members section from settings to household"
```

---

## Task A3: Implement `PlanSection`

**Files:**
- Modify: `apps/web/src/app/(app)/household/_components/plan-section.tsx`

- [ ] **Step 1: Implement using existing `useSubscription`**

```tsx
"use client";

import { Badge, Button, Card } from "@honeydew/ui";
import Link from "next/link";
import { apiClient } from "@/lib/api";
import { useSubscription } from "@/lib/hooks/billing";
import { toastPromise } from "@/lib/toasts";

function planLabel(plan: string | null, isFounder: boolean): string {
  if (isFounder) return "Founder";
  if (plan?.startsWith("family")) return "Family";
  return "Free";
}

function statusLabel(status: string, trialEndsAt: string): string {
  if (status === "trialing") {
    const days = Math.max(0, Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / 86_400_000));
    return `Trial — ${days} day${days === 1 ? "" : "s"} left`;
  }
  if (status === "active") return "Active";
  if (status === "past_due") return "Past due";
  if (status === "canceled") return "Canceled";
  return "Free";
}

async function openPortal() {
  const { url } = await toastPromise(
    apiClient.post<{ url: string }>("/v1/me/subscription/portal", {}),
    { loading: "Opening portal…", success: "Portal ready", error: "Could not open portal" },
  );
  window.open(url, "_blank", "noopener");
}

export function PlanSection() {
  const { data: sub, isLoading } = useSubscription();
  if (isLoading || !sub) return <Card className="p-4">Loading plan…</Card>;

  const isPaidLike = sub.status === "active" || sub.status === "past_due";
  const showUpgrade = sub.status === "trialing" || sub.status === "canceled" || sub.status === "free";

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-medium">{planLabel(sub.plan, sub.isFounder)} plan</h2>
            {sub.isFounder && <Badge variant="secondary">Founder</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">{statusLabel(sub.status, sub.trialEndsAt)}</p>
          {sub.currentPeriodEndsAt && (
            <p className="text-xs text-muted-foreground">
              {sub.cancelAtPeriodEnd ? "Cancels" : "Renews"} on{" "}
              {new Date(sub.currentPeriodEndsAt).toLocaleDateString()}
            </p>
          )}
        </div>
        <div>
          {showUpgrade && (
            <Button asChild>
              <Link href="/upgrade">Upgrade</Link>
            </Button>
          )}
          {isPaidLike && (
            <Button variant="outline" onClick={openPortal}>
              Manage subscription
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
```

- [ ] **Step 2: Verify there's no `POST /v1/me/subscription/portal` yet**

Search: `rg -n "subscription/portal" apps/api/src/routes/billing.ts`. The portal endpoint is documented as a future deliverable (monetization spec PR 5). If it exists, leave the button enabled. If it does NOT exist, leave the button rendered but show a small note in the spec PR or hide the button when `isPaidLike` is true and the route 404s — for this plan, render it; the button will only be visible to paid users (none in dev), so it's deferrable.

If the call hits 404 in dev, accept it for now — paid users do not exist on the dev DB.

- [ ] **Step 3: Verify in browser**

Visit `/household`. With a fresh trial org you should see "Family plan" + "Trial — 7 days left" + "Upgrade" button.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(app\)/household/_components/plan-section.tsx
git commit -m "feat(household): plan section reads subscription state"
```

---

## Task A4: Implement `HouseholdNameSection`

**Files:**
- Modify: `apps/web/src/app/(app)/household/_components/household-name-section.tsx`

- [ ] **Step 1: Implement with Better Auth org plugin**

```tsx
"use client";

import { Button, Card, Input, Label } from "@honeydew/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { organization } from "@/lib/auth-client";
import { useHomeContext } from "@/lib/providers/home-provider";
import { toastPromise } from "@/lib/toasts";

export function HouseholdNameSection() {
  const { organizationId } = useHomeContext();
  const qc = useQueryClient();

  const { data: org } = useQuery({
    queryKey: ["org", "full", organizationId],
    queryFn: async () => {
      const res = await organization.getFullOrganization({ query: { organizationId } });
      return res.data ?? null;
    },
    staleTime: 60_000,
  });

  const [name, setName] = useState(org?.name ?? "");
  useEffect(() => {
    if (org?.name) setName(org.name);
  }, [org?.name]);

  const dirty = !!org && name.trim() !== "" && name.trim() !== org.name;

  async function save() {
    await toastPromise(
      organization.update({ data: { name: name.trim() }, organizationId }),
      { loading: "Saving…", success: "Household renamed", error: "Could not rename" },
    );
    await qc.invalidateQueries({ queryKey: ["org", "full", organizationId] });
  }

  return (
    <Card className="space-y-3 p-4">
      <Label htmlFor="household-name">Household name</Label>
      <div className="flex gap-2">
        <Input
          id="household-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
        />
        <Button disabled={!dirty} onClick={save}>
          Save
        </Button>
      </div>
    </Card>
  );
}
```

- [ ] **Step 2: Verify**

Reload `/household`, edit the name, save. Reload — name persists. Check the home switcher shows the new name.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(app\)/household/_components/household-name-section.tsx
git commit -m "feat(household): editable household name"
```

---

## Task A5: Implement `UsageSection` with placeholder values

**Files:**
- Modify: `apps/web/src/app/(app)/household/_components/usage-section.tsx`

- [ ] **Step 1: Implement layout with `—` for values**

PR B will replace these placeholders with real numbers. Build the layout now so the page is visually complete.

```tsx
"use client";

import { Card } from "@honeydew/ui";

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/30 py-2 last:border-0">
      <div>
        <div className="text-sm">{label}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </div>
      <div className="text-sm tabular-nums text-muted-foreground">{value}</div>
    </div>
  );
}

export function UsageSection() {
  return (
    <Card className="p-4">
      <h2 className="mb-2 text-base font-medium">Usage</h2>
      <Row label="Homes" value="—" />
      <Row label="Members" value="—" />
      <Row label="Document storage" value="—" />
    </Card>
  );
}
```

- [ ] **Step 2: Verify**

Reload `/household`. Usage card shows three rows with `—` values. PR B fills these in.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(app\)/household/_components/usage-section.tsx
git commit -m "feat(household): usage section layout with placeholders"
```

---

## Task A6: Add plan pill + Household link to user menu

**Files:**
- Modify: `apps/web/src/app/(app)/_components/app-sidebar.tsx`

- [ ] **Step 1: Read the current `UserMenu` (lines 147–212)**

Confirm the structure before editing. The trigger renders avatar + display name + email + chevron. The dropdown items are: email label, Profile, Settings, Sign out.

- [ ] **Step 2: Add a tiny plan pill helper above `UserMenu`**

Insert near the top of `app-sidebar.tsx` (with other helpers):

```tsx
function PlanPill() {
  const { data: sub } = useSubscription();
  if (!sub) return null;
  const tone =
    sub.status === "past_due"
      ? "border-destructive/40 bg-destructive/10 text-destructive"
      : sub.status === "active"
        ? "border-primary/40 bg-primary/10 text-primary"
        : "border-border/40 bg-muted text-muted-foreground";
  const label =
    sub.status === "trialing"
      ? "Trial"
      : sub.status === "past_due"
        ? "Past due"
        : sub.status === "active"
          ? sub.isFounder
            ? "Founder"
            : "Family"
          : "Free";
  return (
    <span className={`mt-0.5 inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${tone}`}>
      {label}
    </span>
  );
}
```

Add the import at the top of the file:

```tsx
import { useSubscription } from "@/lib/hooks/billing";
```

- [ ] **Step 3: Insert `<PlanPill />` in the trigger**

Inside `UserMenu`, in the trigger button's text column (currently lines ~174–177):

```tsx
<div className="min-w-0 flex-1">
  <div className="truncate text-sm text-foreground">{display}</div>
  <div className="truncate text-[11px] text-muted-foreground">{userEmail}</div>
  <PlanPill />
</div>
```

- [ ] **Step 4: Add "Household" dropdown item between Profile and Settings**

Insert between the existing Profile and Settings `DropdownMenuItem` blocks:

```tsx
<DropdownMenuItem asChild>
  <Link href="/household" onClick={onNavigate} className="flex items-center gap-2">
    <MSym name="home_work" size={14} />
    <span>Household</span>
  </Link>
</DropdownMenuItem>
```

(Use whichever Material Symbol icon name fits; `home_work` and `groups` are both reasonable. Pick one and keep it.)

- [ ] **Step 5: Verify**

Reload the sidebar. The user menu trigger now shows a small "TRIAL" pill under the email line. Open the dropdown — "Household" appears between Profile and Settings and links to `/household`.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/app/\(app\)/_components/app-sidebar.tsx
git commit -m "feat(sidebar): plan pill and household link in user menu"
```

---

## Task A7: PR A end-to-end verification

- [ ] **Step 1: Run typecheck**

```bash
bun typecheck
```

Expected: 0 errors.

- [ ] **Step 2: Run lint**

```bash
bun check
```

Expected: 0 errors. Auto-fix with `bun check:fix` if needed.

- [ ] **Step 3: Manual smoke test**

Sign in. Verify:
- `/household` renders Plan, Usage (placeholders), Members, Household name
- Editing household name works and reflects in home switcher
- Sidebar user menu shows plan pill + Household link
- `/settings` no longer renders Members

- [ ] **Step 4: Open PR A**

```bash
git push -u origin <current-branch>
gh pr create --title "feat(household): /household page + plan pill in user menu" --body "$(cat <<'EOF'
## Summary
- Adds `/household` page parallel to `/profile` with Plan, Usage (placeholders), Members, and Household name sections
- Lifts MembersSection from `/settings` (org-scoped data no longer mixed with home-scoped settings)
- Plan pill in sidebar user menu shows current household's plan; "Household" item added between Profile and Settings
- Usage row values render `—` until PR B (API extension) lands

## Test plan
- [ ] `/household` renders four sections without errors
- [ ] Renaming household persists and updates the home switcher
- [ ] `/settings` no longer shows Members
- [ ] User menu shows plan pill matching current subscription state
- [ ] Typecheck + lint pass

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

---

# PR B — usage payload + 2-home Family cap

## Task B1: Extend `GET /v1/me/subscription` response schema

**Files:**
- Modify: `apps/api/src/routes/billing.ts` (lines 1–122)

- [ ] **Step 1: Update Zod schema and TS-side response**

Edit `SubscriptionResponse` (around line 14) to add `usage` and `effectiveTier`:

```ts
const TierEnum = z.enum(["free", "family", "founder"]);

const UsageSchema = z
  .object({
    homes: z.object({ used: z.number().int().min(0), limit: z.number().int().min(0).nullable() }),
    members: z.object({ used: z.number().int().min(0), limit: z.number().int().min(0).nullable() }),
    storage: z.object({
      usedBytes: z.number().int().min(0),
      limitBytes: z.number().int().min(0),
    }),
  })
  .openapi("SubscriptionUsage");

const SubscriptionResponse = z
  .object({
    organizationId: z.string(),
    status: StatusEnum,
    plan: PlanEnum.nullable(),
    isFounder: z.boolean(),
    trialEndsAt: z.string(),
    currentPeriodEndsAt: z.string().nullable(),
    cancelAtPeriodEnd: z.boolean(),
    founderSpotsAvailable: z.number().int().min(0),
    effectiveTier: TierEnum,
    usage: UsageSchema,
  })
  .openapi("Subscription");
```

- [ ] **Step 2: Add limit constants**

Near the top of the file, after `FOUNDER_CAP`:

```ts
const HOME_LIMITS = { free: 1, family: 2, founder: 2 } as const;
const STORAGE_LIMITS_BYTES = {
  free: 5 * 1024 * 1024 * 1024,
  family: 50 * 1024 * 1024 * 1024,
  founder: 50 * 1024 * 1024 * 1024,
} as const;
```

- [ ] **Step 3: Compute `effectiveTier` and `usage` inside the handler**

After the existing `billing` lookup, before the `if (!billing)` early return, derive the tier:

```ts
function deriveTier(
  status: "trialing" | "active" | "past_due" | "canceled" | "free",
  isFounder: boolean,
): "free" | "family" | "founder" {
  const effective = status === "trialing" || status === "active" || status === "past_due";
  if (!effective) return "free";
  return isFounder ? "founder" : "family";
}
```

(Place this helper at module scope, above the route definition.)

In the handler, compute the usage counts using Drizzle. Add these queries after the `billing` lookup:

```ts
// Count homes for the org
const [homesRow] = await db
  .select({ n: count() })
  .from(schema.homes)
  .where(eq(schema.homes.organizationId, organizationId));
const homesUsed = homesRow?.n ?? 0;

// Count active members + pending invitations for the org
const [membersRow] = await db
  .select({ n: count() })
  .from(schema.member)
  .where(eq(schema.member.organizationId, organizationId));
const [invitesRow] = await db
  .select({ n: count() })
  .from(schema.invitation)
  .where(
    and(
      eq(schema.invitation.organizationId, organizationId),
      eq(schema.invitation.status, "pending"),
    ),
  );
const membersUsed = (membersRow?.n ?? 0) + (invitesRow?.n ?? 0);

// Sum document sizes across all of the org's homes
const orgHomeIds = await db
  .select({ id: schema.homes.id })
  .from(schema.homes)
  .where(eq(schema.homes.organizationId, organizationId));
let storageUsedBytes = 0;
if (orgHomeIds.length > 0) {
  const [sizeRow] = await db
    .select({ total: sql<number>`coalesce(sum(${schema.documents.size}), 0)` })
    .from(schema.documents)
    .where(
      inArray(
        schema.documents.homeId,
        orgHomeIds.map((h) => h.id),
      ),
    );
  storageUsedBytes = Number(sizeRow?.total ?? 0);
}

const tier = deriveTier(billing?.status ?? "free", billing?.isFounder ?? false);
const usage = {
  homes: { used: homesUsed, limit: HOME_LIMITS[tier] },
  members: { used: membersUsed, limit: tier === "free" ? 1 : null },
  storage: { usedBytes: storageUsedBytes, limitBytes: STORAGE_LIMITS_BYTES[tier] },
};
```

Add `sql` to the drizzle-orm import at the top of the file: `import { and, count, desc, eq, inArray, sql } from "drizzle-orm";`.

- [ ] **Step 4: Include `effectiveTier` and `usage` in both response branches**

Update the `if (!billing)` branch to include them:

```ts
if (!billing) {
  return c.json({
    organizationId,
    status: "free" as const,
    plan: null,
    isFounder: false,
    trialEndsAt: new Date(0).toISOString(),
    currentPeriodEndsAt: null,
    cancelAtPeriodEnd: false,
    founderSpotsAvailable,
    effectiveTier: "free" as const,
    usage,
  });
}
```

And the success branch:

```ts
return c.json({
  organizationId,
  status: billing.status,
  plan: billing.plan ?? null,
  isFounder: billing.isFounder,
  trialEndsAt: billing.trialEndsAt.toISOString(),
  currentPeriodEndsAt: billing.currentPeriodEndsAt
    ? billing.currentPeriodEndsAt.toISOString()
    : null,
  cancelAtPeriodEnd: billing.cancelAtPeriodEnd,
  founderSpotsAvailable,
  effectiveTier: tier,
  usage,
});
```

- [ ] **Step 5: Verify the API directly**

```bash
# In one terminal:
cd apps/api && bun dev
# In another, sign in via the web app to get a session cookie, then:
curl http://localhost:8787/v1/me/subscription \
  -H "cookie: $(cat /tmp/honeydew-cookie)" | jq
```

Expected: response includes `effectiveTier: "family"` (during trial) and a `usage` object with real numbers.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/routes/billing.ts
git commit -m "feat(api): include effectiveTier and usage in subscription response"
```

---

## Task B2: Extend `Subscription` type on the web side

**Files:**
- Modify: `apps/web/src/lib/hooks/billing.ts`

- [ ] **Step 1: Add new fields to the type**

```ts
export type SubscriptionTier = "free" | "family" | "founder";

export type SubscriptionUsage = {
  homes: { used: number; limit: number | null };
  members: { used: number; limit: number | null };
  storage: { usedBytes: number; limitBytes: number };
};

export type Subscription = {
  organizationId: string;
  status: SubscriptionStatus;
  plan: SubscriptionPlan | null;
  isFounder: boolean;
  trialEndsAt: string;
  currentPeriodEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
  founderSpotsAvailable: number;
  effectiveTier: SubscriptionTier;
  usage: SubscriptionUsage;
};
```

- [ ] **Step 2: Verify typecheck still passes**

```bash
bun typecheck
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/lib/hooks/billing.ts
git commit -m "feat(web): extend Subscription type with usage and effectiveTier"
```

---

## Task B3: Render real usage values in `UsageSection`

**Files:**
- Modify: `apps/web/src/app/(app)/household/_components/usage-section.tsx`

- [ ] **Step 1: Replace placeholders with real data**

```tsx
"use client";

import { Card } from "@honeydew/ui";
import Link from "next/link";
import { useSubscription } from "@/lib/hooks/billing";

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function Row({
  label,
  value,
  atLimit,
  showUpgrade,
}: {
  label: string;
  value: string;
  atLimit: boolean;
  showUpgrade: boolean;
}) {
  return (
    <div className="flex items-center justify-between border-b border-border/30 py-2 last:border-0">
      <div className="text-sm">{label}</div>
      <div className="flex items-center gap-2">
        <span className="text-sm tabular-nums text-muted-foreground">{value}</span>
        {atLimit && showUpgrade && (
          <Link href="/upgrade" className="text-xs text-primary underline-offset-2 hover:underline">
            Upgrade
          </Link>
        )}
      </div>
    </div>
  );
}

export function UsageSection() {
  const { data: sub } = useSubscription();
  if (!sub) return <Card className="p-4">Loading usage…</Card>;

  const showUpgrade = sub.effectiveTier === "free";
  const homes = sub.usage.homes;
  const members = sub.usage.members;
  const storage = sub.usage.storage;

  const homesValue = homes.limit == null ? `${homes.used}` : `${homes.used} of ${homes.limit}`;
  const homesAtLimit = homes.limit != null && homes.used >= homes.limit;

  const membersValue =
    members.limit == null ? `${members.used}` : `${members.used} of ${members.limit}`;
  const membersAtLimit = members.limit != null && members.used >= members.limit;

  const storageValue = `${formatBytes(storage.usedBytes)} of ${formatBytes(storage.limitBytes)}`;
  const storageAtLimit = storage.usedBytes >= storage.limitBytes;

  return (
    <Card className="p-4">
      <h2 className="mb-2 text-base font-medium">Usage</h2>
      <Row label="Homes" value={homesValue} atLimit={homesAtLimit} showUpgrade={showUpgrade} />
      <Row label="Members" value={membersValue} atLimit={membersAtLimit} showUpgrade={showUpgrade} />
      <Row
        label="Document storage"
        value={storageValue}
        atLimit={storageAtLimit}
        showUpgrade={showUpgrade}
      />
    </Card>
  );
}
```

- [ ] **Step 2: Verify**

Reload `/household`. Usage rows show real numbers. Upload a document; reload; storage value increases.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(app\)/household/_components/usage-section.tsx
git commit -m "feat(household): render real usage from subscription payload"
```

---

## Task B4: Enforce 2-home cap on `POST /v1/homes`

**Files:**
- Modify: `apps/api/src/routes/homes.ts`

- [ ] **Step 1: Compute current home count and tier inside the POST handler**

The existing handler (lines 176–254) creates the org and billing row inline. After `organizationId` is finalized (line ~219) and **before** the `db.insert(schema.homes)` call (line ~231), insert the cap check:

```ts
// Plan-aware home cap. Free = 1, Family/Founder = 2.
{
  const [billingRow] = await db
    .select({ status: schema.orgBilling.status, isFounder: schema.orgBilling.isFounder })
    .from(schema.orgBilling)
    .where(eq(schema.orgBilling.organizationId, organizationId))
    .limit(1);
  const status = billingRow?.status ?? "free";
  const effective = status === "trialing" || status === "active" || status === "past_due";
  const tier: "free" | "family" | "founder" = !effective
    ? "free"
    : billingRow?.isFounder
      ? "founder"
      : "family";
  const limit = tier === "free" ? 1 : 2;

  const [homesRow] = await db
    .select({ n: count() })
    .from(schema.homes)
    .where(eq(schema.homes.organizationId, organizationId));
  const homesUsed = homesRow?.n ?? 0;

  if (homesUsed >= limit) {
    return c.json(
      { error: { code: "PLAN_HOME_LIMIT", limit, tier } },
      402,
    );
  }
}
```

Add `count` and `eq` to the drizzle-orm imports if not already present at the top of `homes.ts`.

- [ ] **Step 2: Update OpenAPI responses on the route definition**

In `createRouteDef` (lines 158–174), add a 402 response:

```ts
402: { description: "Plan home limit reached" },
```

- [ ] **Step 3: Verify locally**

With a Free org, POST a second home — expect 402 with `{ error: { code: "PLAN_HOME_LIMIT", limit: 1, tier: "free" } }`. To test the Family path, manually update the org_billing row to `status='active'`, plan='family_monthly', then attempt to add a 3rd home:

```bash
cd apps/api
bunx wrangler d1 execute honeydew-db --local --command "UPDATE org_billing SET status='active', plan='family_monthly' WHERE organization_id='<orgid>';"
```

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/routes/homes.ts
git commit -m "feat(api): enforce 2-home cap for Family/Founder on POST /v1/homes"
```

---

## Task B5: Surface `PLAN_HOME_LIMIT` in the home-creation UI

**Files:**
- Locate: home creation form via `rg -n "POST.*/v1/homes\|/v1/homes" apps/web/src` and `rg -n "create.*home\|CreateHome" apps/web/src --type tsx`
- Modify: that file

- [ ] **Step 1: Find the home-creation submit handler**

```bash
rg -n "v1/homes" apps/web/src --type ts --type tsx
```

The submit handler likely catches API errors via `apiClient.post`. Identify where errors surface (toast, inline message).

- [ ] **Step 2: Add tier-aware error handling**

Wherever the POST is called, catch the response and surface a friendly message:

```ts
try {
  await apiClient.post("/v1/homes", payload);
} catch (err) {
  // apiClient throws an Error with `.body` or `.status` — adapt to the actual shape used in this codebase
  const code = (err as { body?: { error?: { code?: string } } }).body?.error?.code;
  const tier = (err as { body?: { error?: { tier?: string } } }).body?.error?.tier;
  if (code === "PLAN_HOME_LIMIT") {
    if (tier === "free") {
      toast.error("Free supports 1 home. Upgrade to Family to add another.");
    } else {
      toast.error("Family supports 2 homes. Pro tier with multi-home pricing is coming.");
    }
    return;
  }
  throw err;
}
```

If the existing handler already uses `toastPromise`, wrap the same logic at the rejection site. Inspect `apps/web/src/lib/api.ts` for the actual error shape — adjust the property paths above to match.

- [ ] **Step 3: Verify**

In the dev app, with a Free org, try to add a second home. Expect the friendly toast. Try the Family case via the SQL update from B4 step 3.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat(web): tier-aware messaging when PLAN_HOME_LIMIT is hit"
```

---

## Task B6: Update the monetization spec entitlement table

**Files:**
- Modify: `docs/superpowers/specs/2026-04-29-monetization-design.md`

- [ ] **Step 1: Edit the entitlements table**

Find the table that lists Family limits as `unlimited` for Homes. Change to `2`. Update the open-questions section: the "Multi-home pricing" question is resolved — Family caps at 2; Pro tier (TBD) handles 3+ with per-home pricing and bulk discounts. Cross-reference this plan's spec.

- [ ] **Step 2: Commit**

```bash
git add docs/superpowers/specs/2026-04-29-monetization-design.md
git commit -m "docs(monetization): cap Family at 2 homes; defer 3+ to future Pro tier"
```

---

## Task B7: PR B end-to-end verification

- [ ] **Step 1: Typecheck + lint**

```bash
bun typecheck && bun check
```

Expected: 0 errors.

- [ ] **Step 2: Manual smoke test**

- `/household` Usage section shows real numbers (homes, members, storage)
- Adding a 2nd home on Free → 402 with friendly toast
- Adding a 3rd home on Family (via SQL flip) → 402 with "Pro tier coming" toast
- Plan pill in user menu reflects `effectiveTier`

- [ ] **Step 3: Open PR B**

```bash
git push
gh pr create --title "feat(billing): usage payload + 2-home Family cap" --body "$(cat <<'EOF'
## Summary
- `GET /v1/me/subscription` now returns `effectiveTier` and a `usage` object (homes/members/storage with limits)
- `POST /v1/homes` enforces 2-home cap for Family/Founder (Free still 1)
- `/household` Usage section renders real numbers
- Friendly tier-aware messaging when home limits are hit
- Updates the monetization spec entitlement table to reflect the new Family cap

## Test plan
- [ ] `GET /v1/me/subscription` returns `usage` and `effectiveTier`
- [ ] Free org cannot create a 2nd home (402 PLAN_HOME_LIMIT)
- [ ] Family org cannot create a 3rd home (402 PLAN_HOME_LIMIT)
- [ ] `/household` Usage rows show real numbers
- [ ] Typecheck + lint pass

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

---

## Self-review notes

**Spec coverage:**
- `/household` route + sections — A1, A3, A4, A5
- MembersSection move — A2
- Plan pill + Household menu link — A6
- `effectiveTier` + `usage` in API — B1
- 2-home cap enforcement — B4
- Tier-aware error message — B5
- Monetization spec correction — B6
- Trial countdown lives on /household, not in pill — covered (PlanSection statusLabel; PlanPill shows just "Trial")
- Future API/MCP gating — documented in spec only, not in plan ✓

**Known plan limitations:**
- Task B5 is exploratory: the exact home-creation UI path needs locating. The task explicitly tells the implementer to grep for it. Acceptable because the file path can't be predicted without running the search.
- Portal endpoint button (PlanSection) may 404 in dev — accepted, paid users don't exist on dev DB. Monetization spec PR 5 ships the portal route.
