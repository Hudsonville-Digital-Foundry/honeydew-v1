# Document Categories UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Surface the existing `category` column on documents with filter bar, category badges, a PATCH endpoint for editing, and Aether Mist cleanup on the documents page.

**Architecture:** Add a PATCH endpoint for updating document category. Update the `DocumentRecord` type across all document UI files. Add filter pills + category badges to the list page, a category selector to the detail sheet, and optional category selection during upload. Clean up pre-Aether styling while touching the files.

**Tech Stack:** Next.js API routes, Drizzle ORM, TanStack Query, Aether Mist design tokens

**No test suite exists.** Steps use `bun typecheck` for verification.

---

## File Structure

### New files

| File | Responsibility |
|---|---|
| `apps/web/src/app/api/documents/[id]/route.ts` | PATCH endpoint (may already exist for GET — check and add PATCH handler) |

### Modified files

| File | Changes |
|---|---|
| `apps/web/src/app/api/documents/route.ts` | Accept `category` in POST upload |
| `apps/web/src/app/(app)/documents/page.tsx` | Add filter bar, update DocumentRecord type, Aether cleanup |
| `apps/web/src/app/(app)/documents/_components/document-row.tsx` | Add category badge, update type, Aether cleanup |
| `apps/web/src/app/(app)/documents/_components/document-detail-sheet.tsx` | Add category selector, update type, Aether cleanup |
| `apps/web/src/app/(app)/documents/_components/upload-zone.tsx` | Add optional category select |

---

### Task 1: PATCH API endpoint + POST category support

**Files:**
- Modify or create: `apps/web/src/app/api/documents/[id]/route.ts`
- Modify: `apps/web/src/app/api/documents/route.ts`

- [ ] **Step 1: Add PATCH handler to documents/[id]/route.ts**

Read `apps/web/src/app/api/documents/[id]/route.ts` first to see what exists. Then add a PATCH handler:

```typescript
import { documents, homeMembers } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { createAuth } from "@/lib/auth";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { category } = body as { category: string | null };

  const db = drizzle(env.DB);

  // Get the document to find its homeId
  const [doc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!doc) return Response.json({ error: "Not found" }, { status: 404 });

  // Verify membership
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(and(eq(homeMembers.homeId, doc.homeId), eq(homeMembers.userId, session.user.id)))
    .limit(1);
  if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

  const [updated] = await db
    .update(documents)
    .set({ category: category ?? null })
    .where(eq(documents.id, id))
    .returning();

  return Response.json(updated);
}
```

Make sure to keep any existing GET/DELETE handlers in the file — just add PATCH alongside them.

- [ ] **Step 2: Accept category in POST upload**

In `apps/web/src/app/api/documents/route.ts`, in the POST handler, after getting `file` and `homeId` from formData, also get category:

```typescript
const category = (formData.get("category") as string | null) || null;
```

Then add `category` to the `db.insert(documents).values({...})` call.

- [ ] **Step 3: Run typecheck and commit**

```bash
bun typecheck
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/api/documents/
git commit -m "feat: PATCH /api/documents/[id] for category updates + category in POST upload"
```

---

### Task 2: Update DocumentRecord type + Aether cleanup on document row

**Files:**
- Modify: `apps/web/src/app/(app)/documents/_components/document-row.tsx`

- [ ] **Step 1: Add category to type + badge + Aether styling**

In `document-row.tsx`:

1. Add `category` to `DocumentRecord`:
```typescript
type DocumentRecord = {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  category?: string | null;
  createdAt: string | Date;
};
```

2. Add a category label map at the top:
```typescript
const CATEGORY_LABELS: Record<string, string> = {
  warranty: "Warranty",
  manual: "Manual",
  lease: "Lease",
  insurance: "Insurance",
  receipt: "Receipt",
  inspection: "Inspection",
  permit: "Permit",
  other: "Other",
};
```

3. In the JSX, add a category badge after the metadata line. Also apply Aether styling:
- Change `py-3` to `py-4 first:pt-5 last:pb-5`
- Change `font-medium` on the name to `font-normal text-aether-text`
- Change `text-muted-foreground` to `text-aether-text-muted`
- Add category badge between the info div and the action buttons:

```tsx
{doc.category && (
  <span className="shrink-0 rounded-full bg-aether-stone-high px-2.5 py-0.5 text-[10px] font-medium tracking-[0.02em] text-aether-text-muted">
    {CATEGORY_LABELS[doc.category] ?? doc.category}
  </span>
)}
```

- [ ] **Step 2: Run typecheck and commit**

```bash
bun typecheck
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/documents/_components/document-row.tsx
git commit -m "feat: category badge on document row + Aether styling"
```

---

### Task 3: Category selector in detail sheet + Aether cleanup

**Files:**
- Modify: `apps/web/src/app/(app)/documents/_components/document-detail-sheet.tsx`

- [ ] **Step 1: Add category to type + selector + Aether fixes**

In `document-detail-sheet.tsx`:

1. Add `category` to `DocumentRecord` type (same as task 2)

2. Add imports:
```typescript
import { DOCUMENT_CATEGORIES } from "@honeydew/core";
import { cn } from "@honeydew/ui";
```

3. Add category labels map (same as task 2)

4. Inside the component, add state + handler for category:
```typescript
const [updatingCategory, setUpdatingCategory] = useState(false);

async function handleCategoryChange(cat: string | null) {
  setUpdatingCategory(true);
  try {
    await fetch(`/api/documents/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: cat }),
    });
    // Force refetch — the doc prop is stale after update
    // The parent's useQuery will refetch
  } finally {
    setUpdatingCategory(false);
  }
}
```

5. In the JSX, add a category section after the file info and before the Actions buttons. Show pill selectors:

```tsx
{/* Category */}
<div className="flex flex-wrap gap-2">
  {DOCUMENT_CATEGORIES.map((cat) => (
    <button
      key={cat}
      type="button"
      disabled={updatingCategory}
      onClick={() => handleCategoryChange(doc.category === cat ? null : cat)}
      className={cn(
        "rounded-full px-2.5 py-1 text-[10px] font-medium tracking-[0.02em] transition-colors",
        doc.category === cat
          ? "bg-aether-mint-soft text-aether-forest-deep"
          : "bg-aether-stone-high/50 text-aether-text-muted hover:bg-aether-stone-high",
      )}
    >
      {CATEGORY_LABELS[cat]}
    </button>
  ))}
</div>
```

6. Aether cleanup in the same file:
- Section header `"Linked to"`: change `text-sm font-medium` to `text-xs font-medium tracking-[0.02em] text-aether-text-muted`
- Button variants: use `variant="glass"` and `variant="anchor"` where applicable

Note: The detail sheet takes `doc` as a prop from the parent — after a PATCH, the parent's `useQuery` cache is stale. Call the parent's refetch to update. The `onDeleted` callback pattern is already established; we can reuse it as `onUpdated` or just rely on the query refetching on window focus.

Actually, simpler: add `onUpdated?: () => void` to Props and call it after successful PATCH. The parent passes `refetch`.

- [ ] **Step 2: Run typecheck and commit**

```bash
bun typecheck
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/documents/_components/document-detail-sheet.tsx
git commit -m "feat: category selector in document detail sheet + Aether cleanup"
```

---

### Task 4: Filter bar on documents page + Aether cleanup

**Files:**
- Modify: `apps/web/src/app/(app)/documents/page.tsx`

- [ ] **Step 1: Add filter bar + update type + Aether cleanup**

In `page.tsx`:

1. Add `category` to `DocumentRecord`:
```typescript
type DocumentRecord = {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  category?: string | null;
  createdAt: string | Date;
};
```

2. Add imports:
```typescript
import { DOCUMENT_CATEGORIES } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import Link from "next/link";
```

3. Add category labels map + filter state:
```typescript
const CATEGORY_LABELS: Record<string, string> = {
  warranty: "Warranty", manual: "Manual", lease: "Lease", insurance: "Insurance",
  receipt: "Receipt", inspection: "Inspection", permit: "Permit", other: "Other",
};

// inside component:
const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
const filteredDocs = categoryFilter
  ? docs.filter((d) => d.category === categoryFilter)
  : docs;
```

4. Add filter bar below the header, above the upload zone:
```tsx
<div className="mb-4 flex flex-wrap gap-2">
  <button
    type="button"
    onClick={() => setCategoryFilter(null)}
    className={cn(
      "rounded-full px-3 py-1.5 text-xs transition-colors",
      categoryFilter === null
        ? "bg-aether-mint-soft text-aether-forest-deep"
        : "bg-aether-stone-high text-aether-text hover:bg-aether-stone",
    )}
  >
    All
  </button>
  {DOCUMENT_CATEGORIES.map((cat) => (
    <button
      key={cat}
      type="button"
      onClick={() => setCategoryFilter(categoryFilter === cat ? null : cat)}
      className={cn(
        "rounded-full px-3 py-1.5 text-xs transition-colors",
        categoryFilter === cat
          ? "bg-aether-mint-soft text-aether-forest-deep"
          : "bg-aether-stone-high text-aether-text hover:bg-aether-stone",
      )}
    >
      {CATEGORY_LABELS[cat]}
    </button>
  ))}
</div>
```

5. Use `filteredDocs` instead of `docs` for rendering the list. Keep `docs.length` for the overall count in subtitle.

6. Add filtered empty state when filter is active but no matches:
```tsx
{categoryFilter && filteredDocs.length === 0 && docs.length > 0 && (
  <div className="flex flex-col items-center gap-3 py-16 text-center">
    <p className="text-sm font-light text-aether-text-muted">
      No {CATEGORY_LABELS[categoryFilter]?.toLowerCase()} documents.
    </p>
  </div>
)}
```

7. Aether cleanup:
- Document list card: `bg-card border rounded-lg px-4` → `rounded-2xl bg-card px-5 whisper-lift`
- Remove all `<Separator />` between rows (already handled by row py-4 spacing)
- Remove `Separator` import if no longer used
- Empty state: remove `border rounded-lg`, use `py-24 text-center` with Aether styling
- Loading skeleton: remove `border rounded-lg divide-y`, use Aether card
- Pass `refetch` as an `onUpdated` callback to the detail sheet

8. Update the detail sheet call to pass `onUpdated`:
```tsx
<DocumentDetailSheet
  doc={selectedDoc}
  open={!!selectedDoc}
  onOpenChange={(open) => { if (!open) setSelectedDoc(null); }}
  onDeleted={() => refetch()}
  onUpdated={() => refetch()}
/>
```

- [ ] **Step 2: Run typecheck and commit**

```bash
bun typecheck
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/documents/
git commit -m "feat: category filter bar on documents page + Aether Mist cleanup"
```

---

### Task 5: Category selection on upload

**Files:**
- Modify: `apps/web/src/app/(app)/documents/_components/upload-zone.tsx`

- [ ] **Step 1: Add optional category select to upload**

Read `upload-zone.tsx` to understand the current upload flow. Add a category select that gets included in the FormData when uploading.

1. Add imports:
```typescript
import { DOCUMENT_CATEGORIES } from "@honeydew/core";
```

2. Add state: `const [category, setCategory] = useState<string>("");`

3. Add a select below the file drop area (or alongside the upload button):
```tsx
<select
  value={category}
  onChange={(e) => setCategory(e.target.value)}
  className="w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
>
  <option value="">Category (optional)</option>
  {DOCUMENT_CATEGORIES.map((cat) => (
    <option key={cat} value={cat}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</option>
  ))}
</select>
```

4. In the upload FormData construction, add: `formData.append("category", category)` (only if category is not empty).

5. Reset category after successful upload.

- [ ] **Step 2: Run typecheck and commit**

```bash
bun typecheck
cd /Users/michael/Development/honeydew-claude
git add apps/web/src/app/\(app\)/documents/_components/upload-zone.tsx
git commit -m "feat: optional category selection during document upload"
```

---

### Task 6: End-to-end verification

- [ ] **Step 1: Run typecheck + build**

```bash
bun typecheck
cd apps/web && bun run build
```

- [ ] **Step 2: Smoke test**

1. Navigate to Documents
2. Filter bar visible with "All" + 8 category pills
3. Upload a document with category "Warranty" selected
4. Document appears in the list with "Warranty" badge
5. Click "Warranty" filter — only warranty documents shown
6. Click document to open detail sheet — category pills visible, "Warranty" selected
7. Click "Manual" to change category — updates immediately
8. Click "All" filter — all documents shown with correct badges

- [ ] **Step 3: Commit fixups if needed**

```bash
git add -A && git commit -m "fix: address smoke test issues from document categories"
```
