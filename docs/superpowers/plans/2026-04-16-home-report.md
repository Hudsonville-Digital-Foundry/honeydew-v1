# Home Report Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a shareable, read-only Home Report page that renders the complete home encyclopedia — profile, rooms, inventory with warranties, maintenance history, contractors, documents, and fixture plants — accessible via a token-based link generated from settings.

**Architecture:** New `homeReportLinks` table for token management (server-side, not synced). API routes for link CRUD and public report data. A public server-rendered report page at `/report/[token]` that queries D1 directly. A settings section for generating/revoking links. Plant `isFixture` field added to the sync collection. Print-friendly CSS.

**Tech Stack:** Drizzle ORM (D1), Next.js server components, Aether Mist design tokens, `@media print` CSS

**Spec:** `docs/superpowers/specs/2026-04-16-home-report-design.md`

**No test suite exists.** Steps use `bun typecheck` for verification.

---

## File Structure

### New files

| File | Responsibility |
|---|---|
| `packages/db/src/schema/home-report-links.ts` | Drizzle schema for home_report_links table |
| `apps/web/src/app/api/report-links/route.ts` | POST (create) + GET (list) report links |
| `apps/web/src/app/api/report-links/[id]/route.ts` | PATCH (revoke) a report link |
| `apps/web/src/app/api/report/[token]/route.ts` | Public GET — return full report data as JSON |
| `apps/web/src/app/report/[token]/page.tsx` | Public server-rendered report page |
| `apps/web/src/app/report/[token]/report.css` | Print-friendly CSS |
| `apps/web/src/app/(app)/settings/_components/report-links-section.tsx` | Report link management UI |

### Modified files

| File | Changes |
|---|---|
| `packages/core/src/types.ts` | Add HomeReportLink type, add isFixture to Plant |
| `packages/db/src/schema/index.ts` | Export home-report-links |
| `packages/db/src/schema/plants.ts` | Add isFixture column |
| `packages/db/migrations/0007_*.sql` | Generated migration |
| `apps/web/src/lib/db/collections/plants.ts` | Serialize/deserialize isFixture |
| `apps/web/src/app/(app)/settings/page.tsx` | Load + render ReportLinksSection |
| `apps/web/src/app/(app)/plants/_components/add-plant-sheet.tsx` | Add isFixture toggle |
| `apps/web/src/app/(app)/plants/_components/plant-detail-sheet.tsx` | Add isFixture toggle |

---

### Task 1: Core types + schema + migration

**Files:**
- Modify: `packages/core/src/types.ts`
- Create: `packages/db/src/schema/home-report-links.ts`
- Modify: `packages/db/src/schema/index.ts`
- Modify: `packages/db/src/schema/plants.ts`
- Generate: `packages/db/migrations/0007_*.sql`

- [ ] **Step 1: Add HomeReportLink type + isFixture to Plant**

In `packages/core/src/types.ts`:

Add `isFixture: boolean;` to the `Plant` interface (after `isEdible`).

Add after the Warranty interface:

```typescript
// ─── Report Links ───────────────────────────────────────────────────────────

export interface HomeReportLink {
  id: string;
  homeId: string;
  createdByUserId: string;
  token: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}
```

- [ ] **Step 2: Create home-report-links schema**

Create `packages/db/src/schema/home-report-links.ts`:

```typescript
import { relations } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

export const homeReportLinks = sqliteTable(
  "home_report_links",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    homeId: text("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    createdByUserId: text("created_by_user_id").notNull(),
    token: text("token").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    revokedAt: integer("revoked_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [uniqueIndex("home_report_links_token_idx").on(table.token)],
);

export const homeReportLinksRelations = relations(homeReportLinks, ({ one }) => ({
  home: one(homes, { fields: [homeReportLinks.homeId], references: [homes.id] }),
}));
```

- [ ] **Step 3: Export from schema index**

In `packages/db/src/schema/index.ts`, add: `export * from "./home-report-links";`

- [ ] **Step 4: Add isFixture to plants schema**

In `packages/db/src/schema/plants.ts`, add after the `isEdible` column:

```typescript
isFixture: integer("is_fixture", { mode: "boolean" }).notNull().default(false),
```

- [ ] **Step 5: Generate migration**

```bash
cd packages/db && bun db:generate
```

- [ ] **Step 6: Commit**

```bash
cd /Users/michael/Development/honeydew-claude
git add packages/core/src/types.ts packages/db/src/schema/ packages/db/migrations/
git commit -m "feat: add homeReportLinks table, isFixture on plants + migration"
```

---

### Task 2: Plant isFixture in sync + UI

**Files:**
- Modify: `apps/web/src/lib/db/collections/plants.ts`
- Modify: `apps/web/src/app/(app)/plants/_components/add-plant-sheet.tsx`
- Modify: `apps/web/src/app/(app)/plants/_components/plant-detail-sheet.tsx`

- [ ] **Step 1: Add isFixture to plant sync collection**

In `apps/web/src/lib/db/collections/plants.ts`:

In `deserialize()`, add after the `isEdible` line:
```typescript
isFixture: (row.isFixture as boolean) ?? false,
```

In `serialize()`, add after the `isEdible` block:
```typescript
if (plant.isFixture !== undefined) out.isFixture = plant.isFixture;
```

- [ ] **Step 2: Add isFixture to plant add sheet**

In `apps/web/src/app/(app)/plants/_components/add-plant-sheet.tsx`:

Find the `isEdible` state and toggle. Add a similar `isFixture` state + toggle nearby:

State: `const [isFixture, setIsFixture] = useState(false);`

In the form, add after the isEdible toggle:
```tsx
<div className="flex items-center gap-3">
  <button
    type="button"
    role="switch"
    aria-checked={isFixture}
    onClick={() => setIsFixture((v) => !v)}
    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none ${
      isFixture ? "bg-aether-mint" : "bg-input"
    }`}
  >
    <span
      className={`pointer-events-none block h-4 w-4 rounded-full bg-white shadow-lg ring-0 transition-transform ${
        isFixture ? "translate-x-4" : "translate-x-0"
      }`}
    />
  </button>
  <label className="text-sm font-medium">Permanent fixture</label>
</div>
```

Add help text below: `<p className="text-muted-foreground text-xs ml-12">Built-in planters, raised beds, mature trees — things that stay with the home.</p>`

In `collection.insert()`, add `isFixture`.

In reset, add `setIsFixture(false)`.

- [ ] **Step 3: Add isFixture to plant detail sheet**

In `apps/web/src/app/(app)/plants/_components/plant-detail-sheet.tsx`:

Find where plant attributes are edited. Add a fixture toggle (same switch pattern as above) that updates via:
```typescript
plantsCollection.update(plant.id, (draft) => {
  draft.isFixture = !plant.isFixture;
  draft.updatedAt = new Date();
});
```

- [ ] **Step 4: Run typecheck + commit**

```bash
bun typecheck
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/lib/db/collections/plants.ts apps/web/src/app/\(app\)/plants/
git commit -m "feat: plant isFixture field — sync, add sheet toggle, detail sheet toggle"
```

---

### Task 3: Report link API routes

**Files:**
- Create: `apps/web/src/app/api/report-links/route.ts`
- Create: `apps/web/src/app/api/report-links/[id]/route.ts`

- [ ] **Step 1: Create report-links CRUD routes**

Create `apps/web/src/app/api/report-links/route.ts`:

```typescript
import { homeMembers, homeReportLinks } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq, gt, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { createAuth } from "@/lib/auth";

/** GET /api/report-links?homeId=xxx — list active (non-revoked, non-expired) links */
export async function GET(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const homeId = url.searchParams.get("homeId");
  if (!homeId) return NextResponse.json({ error: "homeId required" }, { status: 400 });

  const db = drizzle(env.DB);
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(and(eq(homeMembers.homeId, homeId), eq(homeMembers.userId, session.user.id)))
    .limit(1);
  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const now = new Date();
  const links = await db
    .select()
    .from(homeReportLinks)
    .where(
      and(
        eq(homeReportLinks.homeId, homeId),
        isNull(homeReportLinks.revokedAt),
        gt(homeReportLinks.expiresAt, now),
      ),
    )
    .orderBy(homeReportLinks.createdAt);

  return NextResponse.json(links);
}

/** POST /api/report-links — generate a new shareable link */
export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { homeId } = (await request.json()) as { homeId: string };
  if (!homeId) return NextResponse.json({ error: "homeId required" }, { status: 400 });

  const db = drizzle(env.DB);
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(and(eq(homeMembers.homeId, homeId), eq(homeMembers.userId, session.user.id)))
    .limit(1);
  if (!member || member.role !== "owner") {
    return NextResponse.json({ error: "Only owners can generate report links" }, { status: 403 });
  }

  const tokenBytes = new Uint8Array(32);
  crypto.getRandomValues(tokenBytes);
  const token = Array.from(tokenBytes, (b) => b.toString(16).padStart(2, "0")).join("");

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const link = {
    id: crypto.randomUUID(),
    homeId,
    createdByUserId: session.user.id,
    token,
    expiresAt,
    revokedAt: null,
    createdAt: now,
  };

  await db.insert(homeReportLinks).values(link);

  const baseUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  return NextResponse.json({ ...link, url: `${baseUrl}/report/${token}` }, { status: 201 });
}
```

Create `apps/web/src/app/api/report-links/[id]/route.ts`:

```typescript
import { homeMembers, homeReportLinks } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { createAuth } from "@/lib/auth";

/** PATCH /api/report-links/[id] — revoke a link */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = drizzle(env.DB);
  const [link] = await db
    .select()
    .from(homeReportLinks)
    .where(eq(homeReportLinks.id, id))
    .limit(1);
  if (!link) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const [member] = await db
    .select()
    .from(homeMembers)
    .where(and(eq(homeMembers.homeId, link.homeId), eq(homeMembers.userId, session.user.id)))
    .limit(1);
  if (!member || member.role !== "owner") {
    return NextResponse.json({ error: "Only owners can revoke report links" }, { status: 403 });
  }

  await db
    .update(homeReportLinks)
    .set({ revokedAt: new Date() })
    .where(eq(homeReportLinks.id, id));

  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: Run typecheck + commit**

```bash
bun typecheck
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/api/report-links/
git commit -m "feat: report link API — create, list, revoke"
```

---

### Task 4: Public report data API

**Files:**
- Create: `apps/web/src/app/api/report/[token]/route.ts`

- [ ] **Step 1: Create the public report data endpoint**

Create `apps/web/src/app/api/report/[token]/route.ts`:

This is the big aggregation query. Public endpoint — no auth.

```typescript
import {
  contractors,
  documents,
  homeReportLinks,
  homes,
  inventoryItems,
  maintenanceCompletions,
  maintenanceItems,
  plants,
  rooms,
  warranties,
} from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq, gt, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { NextResponse } from "next/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const db = drizzle(env.DB);

  // Look up the link
  const [link] = await db
    .select()
    .from(homeReportLinks)
    .where(eq(homeReportLinks.token, token))
    .limit(1);

  if (!link) return NextResponse.json({ error: "Report not found" }, { status: 404 });
  if (link.revokedAt) return NextResponse.json({ error: "Report link has been revoked" }, { status: 410 });
  if (link.expiresAt < new Date()) return NextResponse.json({ error: "Report link has expired" }, { status: 410 });

  const homeId = link.homeId;

  // Fetch everything in parallel
  const [
    [home],
    roomRows,
    inventoryRows,
    warrantyRows,
    maintenanceRows,
    completionRows,
    contractorRows,
    documentRows,
    plantRows,
  ] = await Promise.all([
    db.select().from(homes).where(eq(homes.id, homeId)).limit(1),
    db.select().from(rooms).where(eq(rooms.homeId, homeId)).orderBy(rooms.sortOrder),
    db.select().from(inventoryItems).where(eq(inventoryItems.homeId, homeId)),
    db.select().from(warranties).where(eq(warranties.homeId, homeId)),
    db.select().from(maintenanceItems).where(eq(maintenanceItems.homeId, homeId)),
    db
      .select({
        id: maintenanceCompletions.id,
        itemId: maintenanceCompletions.itemId,
        completedAt: maintenanceCompletions.completedAt,
        notes: maintenanceCompletions.notes,
        contractorId: maintenanceCompletions.contractorId,
      })
      .from(maintenanceCompletions)
      .where(eq(maintenanceCompletions.homeId, homeId))
      .orderBy(maintenanceCompletions.completedAt),
    db.select().from(contractors).where(eq(contractors.homeId, homeId)),
    db.select().from(documents).where(eq(documents.homeId, homeId)),
    db
      .select()
      .from(plants)
      .where(and(eq(plants.homeId, homeId), eq(plants.isFixture, true))),
  ]);

  if (!home) return NextResponse.json({ error: "Home not found" }, { status: 404 });

  // Note: completions exclude the `cost` column — costs are for the transfer protocol, not the report
  return NextResponse.json({
    home,
    rooms: roomRows,
    inventory: inventoryRows,
    warranties: warrantyRows,
    maintenance: maintenanceRows,
    completions: completionRows,
    contractors: contractorRows,
    documents: documentRows,
    plants: plantRows,
    reportLink: {
      createdAt: link.createdAt,
      expiresAt: link.expiresAt,
    },
  });
}
```

- [ ] **Step 2: Run typecheck + commit**

```bash
bun typecheck
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/api/report/
git commit -m "feat: public report data API — aggregates full home encyclopedia"
```

---

### Task 5: Public report page

**Files:**
- Create: `apps/web/src/app/report/[token]/page.tsx`
- Create: `apps/web/src/app/report/[token]/report.css`

- [ ] **Step 1: Create print-friendly CSS**

Create `apps/web/src/app/report/[token]/report.css`:

```css
@media print {
  body {
    background: white !important;
  }
  .no-print {
    display: none !important;
  }
  .report-container {
    max-width: 100% !important;
    padding: 0 !important;
    box-shadow: none !important;
  }
  .report-section {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .report-section-header {
    break-after: avoid;
    page-break-after: avoid;
  }
}
```

- [ ] **Step 2: Create the report page**

Create `apps/web/src/app/report/[token]/page.tsx` — a server component that fetches the report data and renders a complete read-only view.

This is a large component. Key points:

- Server component — no `"use client"`, no hooks. Fetches data at render time.
- Calls the internal report API or queries D1 directly. For simplicity, call our own API using a relative URL via `fetch`.
- Actually — server components in Next.js can't easily call their own API routes during SSR. Better: query D1 directly in the server component using the same logic as the API route. But that duplicates the aggregation. Simplest: extract the aggregation into a shared function importable by both.

For the plan, the server component will query D1 directly (same pattern as settings/page.tsx which also reads D1 in a server component).

```typescript
import { HomePulse } from "@honeydew/ui";
import {
  contractors,
  documents,
  homeReportLinks,
  homes,
  inventoryItems,
  maintenanceCompletions,
  maintenanceItems,
  plants,
  rooms,
  warranties,
} from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "./report.css";
```

The page function:
```typescript
export default async function ReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
```

Fetch the link, validate expiry/revocation, fetch all data (same queries as the API route), then render sections.

**Render structure:** A beautifully styled, Aether Mist-themed read-only page with all sections from the spec. Use:
- `bg-aether-mist` body
- `max-w-3xl mx-auto` container
- Section headers: `text-2xl font-light text-aether-text tracking-[-0.02em]`
- Sub-headers: `text-sm font-normal text-aether-text`
- Data rows: `text-sm font-light text-aether-text-muted`
- Cards: `rounded-2xl bg-card px-6 py-5 whisper-lift`

Sections: header → profile → rooms & inventory (with warranties inline) → maintenance (schedules + history, no costs) → contractors → documents (metadata only) → fixture plants → footer.

This component will be large (~300-400 lines). The implementer should write it following the section structure from the spec.

- [ ] **Step 3: Add metadata**

Generate a dynamic title:
```typescript
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  // Fetch home name for the title
  return { title: `Home Report — honeydew` };
}
```

- [ ] **Step 4: Run typecheck + commit**

```bash
bun typecheck
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/report/
git commit -m "feat: public home report page — server-rendered encyclopedia view with print CSS"
```

---

### Task 6: Settings report links section

**Files:**
- Create: `apps/web/src/app/(app)/settings/_components/report-links-section.tsx`
- Modify: `apps/web/src/app/(app)/settings/page.tsx`

- [ ] **Step 1: Create ReportLinksSection component**

Create `apps/web/src/app/(app)/settings/_components/report-links-section.tsx` — a `"use client"` component.

**Props:** `{ homeId: string; initialLinks: { id: string; token: string; expiresAt: string; createdAt: string }[] }`

**Behavior:**
- Shows active report links with created date + "Expires in {n}d" + copy button + revoke button
- "Generate a shareable link" anchor pill button
- Generate: POST /api/report-links → adds to local state, copies URL to clipboard
- Copy: writes URL to clipboard
- Revoke: PATCH /api/report-links/[id] → removes from local state
- Empty state: "No active report links. Generate one to share a read-only view of your home."

**Styling:**
- Section header: "Home report"
- Card: `rounded-2xl bg-card px-5 whisper-lift`
- Row: link URL truncated + dates + actions
- Copy button: `Link` icon from Lucide
- Revoke: `Trash2` icon, hover destructive

- [ ] **Step 2: Load links + render in settings page**

In `apps/web/src/app/(app)/settings/page.tsx`:

Add import for `homeReportLinks` from `@honeydew/db` and `ReportLinksSection`.

In the `Promise.all`, add a query for active report links:
```typescript
db
  .select()
  .from(homeReportLinks)
  .where(
    and(
      eq(homeReportLinks.homeId, homeId),
      isNull(homeReportLinks.revokedAt),
      gt(homeReportLinks.expiresAt, new Date()),
    ),
  ),
```

Add `<ReportLinksSection homeId={homeId} initialLinks={...} />` to the JSX — below the Rooms section.

- [ ] **Step 3: Run typecheck + commit**

```bash
bun typecheck
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/settings/
git commit -m "feat: report links management in settings — generate, copy, revoke"
```

---

### Task 7: End-to-end verification

- [ ] **Step 1: Run full typecheck**

```bash
bun typecheck
```

- [ ] **Step 2: Run production build**

```bash
cd apps/web && bun run build
```

Expected: `/report/[token]` route listed.

- [ ] **Step 3: Smoke test**

1. Settings → "Home report" section visible
2. Click "Generate a shareable link" → link appears with expiry
3. Copy the link URL
4. Open in incognito (no auth) → beautiful read-only report renders
5. Report shows: home profile, rooms with inventory, warranties, maintenance history (no costs), contractors, documents, fixture plants
6. Print the page (Cmd+P) → print preview looks clean
7. Back in settings → revoke the link
8. Refresh the report URL → 410 "Report link has been revoked"
9. Plants → add a plant with "Permanent fixture" toggled → appears in the report

- [ ] **Step 4: Commit fixups**

```bash
git add -A && git commit -m "fix: address smoke test issues from home report"
```

---

## Self-review

**Spec coverage:**
- ✅ homeReportLinks table (id, homeId, createdByUserId, token, expiresAt, revokedAt, createdAt)
- ✅ HomeReportLink core type
- ✅ Plant isFixture field (schema + sync + add sheet + detail sheet)
- ✅ Report link API (POST create, GET list, PATCH revoke)
- ✅ Public report data API (aggregates all tables, excludes costs)
- ✅ Public report page with all sections (profile, rooms, inventory, warranties, maintenance, contractors, documents, fixture plants)
- ✅ Print CSS
- ✅ Settings UI for generating/copying/revoking links
- ✅ Data exclusions: no document files, no member info, no tasks, no portable plants, no costs
- ✅ Migration (report links table + plants isFixture)
- ✅ Voice matches spec

**Placeholder scan:** Clean. The report page (Task 5) is described structurally — the implementer writes the full component. All queries are specified.

**Type consistency:** `HomeReportLink` matches schema. `isFixture: boolean` consistent across core type, schema, and serializer.
