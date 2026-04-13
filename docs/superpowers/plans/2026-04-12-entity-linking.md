# Entity Linking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow documents to be linked to tasks and maintenance items bidirectionally — from a document detail sheet and from entity detail sheets.

**Architecture:** A polymorphic `document_links` D1 table links documents to any entity type by `(entity_type, entity_id)`. REST API routes handle CRUD. Three new detail sheets (one per entity type + document) show links and a shared `AttachCombobox` component handles attaching. Rows in each list gain an `onClick` prop that opens the sheet; existing action buttons call `stopPropagation`.

**Tech Stack:** Drizzle ORM + D1, Next.js App Router API routes, TanStack Query (useQuery/invalidateQueries), TanStack DB hooks (useTasks/useMaintenanceItems), shadcn Sheet/Button/Badge/Separator.

---

## File Map

**Created:**
- `packages/db/src/schema/document-links.ts` — Drizzle schema for `document_links`
- `packages/db/migrations/0002_add_document_links.sql` — SQL migration
- `apps/web/src/app/api/document-links/route.ts` — GET (by documentId or entity) + POST
- `apps/web/src/app/api/document-links/[id]/route.ts` — DELETE
- `apps/web/src/components/attach-combobox.tsx` — generic search + select combobox
- `apps/web/src/app/(app)/documents/_components/document-detail-sheet.tsx`
- `apps/web/src/app/(app)/tasks/_components/task-detail-sheet.tsx`
- `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx`

**Modified:**
- `packages/db/src/schema/index.ts` — export new schema
- `apps/web/src/app/(app)/documents/_components/document-row.tsx` — add onClick + stopPropagation
- `apps/web/src/app/(app)/documents/page.tsx` — add sheet state
- `apps/web/src/app/(app)/tasks/_components/task-row.tsx` — add onClick + stopPropagation
- `apps/web/src/app/(app)/tasks/page.tsx` — add sheet state
- `apps/web/src/app/(app)/maintenance/_components/maintenance-item-row.tsx` — add onClick + stopPropagation
- `apps/web/src/app/(app)/maintenance/page.tsx` — add sheet state

---

## Task 1: DB schema and migration

**Files:**
- Create: `packages/db/src/schema/document-links.ts`
- Create: `packages/db/migrations/0002_add_document_links.sql`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 1: Create the Drizzle schema**

Create `packages/db/src/schema/document-links.ts`:

```typescript
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { documents } from "./documents";
import { homes } from "./homes";

export const documentLinks = sqliteTable("document_links", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  documentId: text("document_id")
    .notNull()
    .references(() => documents.id, { onDelete: "cascade" }),
  /** 'task' | 'maintenance_item' | 'contractor' */
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
```

- [ ] **Step 2: Add export to schema index**

Edit `packages/db/src/schema/index.ts` — add one line:

```typescript
export * from "./auth";
export * from "./document-links";
export * from "./documents";
export * from "./homes";
export * from "./maintenance";
export * from "./plants";
export * from "./tasks";
```

- [ ] **Step 3: Write the SQL migration**

Create `packages/db/migrations/0002_add_document_links.sql`:

```sql
CREATE TABLE `document_links` (
	`id` text PRIMARY KEY NOT NULL,
	`document_id` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`home_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`home_id`) REFERENCES `homes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `document_links_entity_idx` ON `document_links` (`home_id`,`entity_type`,`entity_id`);
--> statement-breakpoint
CREATE INDEX `document_links_document_idx` ON `document_links` (`document_id`);
```

- [ ] **Step 4: Apply migration locally**

```bash
cd apps/web && bunx wrangler d1 execute honeydew-db --local --file=../../packages/db/migrations/0002_add_document_links.sql
```

Expected output: `✅ 3 commands executed successfully`

- [ ] **Step 5: Typecheck**

```bash
cd /path/to/repo && bun run typecheck
```

Expected: all packages pass with no errors.

- [ ] **Step 6: Commit**

```bash
git add packages/db/src/schema/document-links.ts packages/db/src/schema/index.ts packages/db/migrations/0002_add_document_links.sql
git commit -m "feat: add document_links schema and migration"
```

---

## Task 2: GET + POST /api/document-links

**Files:**
- Create: `apps/web/src/app/api/document-links/route.ts`

- [ ] **Step 1: Create the route**

Create `apps/web/src/app/api/document-links/route.ts`:

```typescript
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { documentLinks, documents, homeMembers } from "@honeydew/db";
import { createAuth } from "@/lib/auth";

/**
 * GET /api/document-links?documentId=xxx
 * GET /api/document-links?homeId=xxx&entityType=task&entityId=yyy
 */
export async function GET(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const documentId = url.searchParams.get("documentId");
  const homeId = url.searchParams.get("homeId");
  const entityType = url.searchParams.get("entityType");
  const entityId = url.searchParams.get("entityId");

  const db = drizzle(env.DB);

  if (documentId) {
    // Verify membership via the document's homeId
    const [doc] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, documentId))
      .limit(1);
    if (!doc) return Response.json({ error: "Not found" }, { status: 404 });

    const [member] = await db
      .select()
      .from(homeMembers)
      .where(
        and(
          eq(homeMembers.homeId, doc.homeId),
          eq(homeMembers.userId, session.user.id),
        ),
      )
      .limit(1);
    if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

    const links = await db
      .select()
      .from(documentLinks)
      .where(eq(documentLinks.documentId, documentId));
    return Response.json(links);
  }

  if (homeId && entityType && entityId) {
    const [member] = await db
      .select()
      .from(homeMembers)
      .where(
        and(
          eq(homeMembers.homeId, homeId),
          eq(homeMembers.userId, session.user.id),
        ),
      )
      .limit(1);
    if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

    const links = await db
      .select()
      .from(documentLinks)
      .where(
        and(
          eq(documentLinks.homeId, homeId),
          eq(documentLinks.entityType, entityType),
          eq(documentLinks.entityId, entityId),
        ),
      );
    return Response.json(links);
  }

  return Response.json({ error: "Missing required query params" }, { status: 400 });
}

/**
 * POST /api/document-links
 * Body: { documentId: string; entityType: string; entityId: string }
 */
export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json()) as {
    documentId?: string;
    entityType?: string;
    entityId?: string;
  };
  const { documentId, entityType, entityId } = body;

  if (!documentId || !entityType || !entityId) {
    return Response.json({ error: "Missing required fields" }, { status: 400 });
  }

  const validEntityTypes = ["task", "maintenance_item", "contractor"] as const;
  if (!validEntityTypes.includes(entityType as (typeof validEntityTypes)[number])) {
    return Response.json({ error: "Invalid entityType" }, { status: 400 });
  }

  const db = drizzle(env.DB);

  const [doc] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, documentId))
    .limit(1);
  if (!doc) return Response.json({ error: "Document not found" }, { status: 404 });

  const [member] = await db
    .select()
    .from(homeMembers)
    .where(
      and(
        eq(homeMembers.homeId, doc.homeId),
        eq(homeMembers.userId, session.user.id),
      ),
    )
    .limit(1);
  if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

  const [link] = await db
    .insert(documentLinks)
    .values({
      documentId,
      entityType,
      entityId,
      homeId: doc.homeId,
      createdAt: new Date(),
    })
    .returning();

  return Response.json(link, { status: 201 });
}
```

- [ ] **Step 2: Typecheck**

```bash
bun run typecheck
```

Expected: passes.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/api/document-links/route.ts
git commit -m "feat: add GET + POST /api/document-links"
```

---

## Task 3: DELETE /api/document-links/[id]

**Files:**
- Create: `apps/web/src/app/api/document-links/[id]/route.ts`

- [ ] **Step 1: Create the route**

Create `apps/web/src/app/api/document-links/[id]/route.ts`:

```typescript
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { documentLinks, homeMembers } from "@honeydew/db";
import { createAuth } from "@/lib/auth";

/** DELETE /api/document-links/[id] */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = drizzle(env.DB);
  const [link] = await db
    .select()
    .from(documentLinks)
    .where(eq(documentLinks.id, id))
    .limit(1);
  if (!link) return Response.json({ error: "Not found" }, { status: 404 });

  const [member] = await db
    .select()
    .from(homeMembers)
    .where(
      and(
        eq(homeMembers.homeId, link.homeId),
        eq(homeMembers.userId, session.user.id),
      ),
    )
    .limit(1);
  if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

  await db.delete(documentLinks).where(eq(documentLinks.id, id));

  return new Response(null, { status: 204 });
}
```

- [ ] **Step 2: Typecheck + commit**

```bash
bun run typecheck
git add apps/web/src/app/api/document-links/[id]/route.ts
git commit -m "feat: add DELETE /api/document-links/[id]"
```

---

## Task 4: AttachCombobox shared component

**Files:**
- Create: `apps/web/src/components/attach-combobox.tsx`

- [ ] **Step 1: Create the component**

Create `apps/web/src/components/attach-combobox.tsx`:

```typescript
"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";

type Item = { id: string; label: string };

type Props = {
  items: Item[];
  onSelect: (id: string) => void;
  placeholder?: string;
  disabled?: boolean;
  triggerLabel?: string;
};

export function AttachCombobox({
  items,
  onSelect,
  placeholder = "Search…",
  disabled = false,
  triggerLabel = "Attach",
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = items.filter((item) =>
    item.label.toLowerCase().includes(search.toLowerCase()),
  );

  function handleSelect(id: string) {
    onSelect(id);
    setOpen(false);
    setSearch("");
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm transition-colors disabled:opacity-50"
      >
        <Plus className="h-3.5 w-3.5" />
        {triggerLabel}
      </button>
    );
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
          className="border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring flex-1 rounded-md border px-2 py-1 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        />
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setSearch("");
          }}
          className="text-muted-foreground hover:text-foreground"
          aria-label="Cancel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {filtered.length > 0 && (
        <div className="border-border bg-background max-h-48 overflow-y-auto rounded-md border">
          {filtered.slice(0, 10).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className="hover:bg-accent w-full px-3 py-1.5 text-left text-sm transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 && (
        <p className="text-muted-foreground px-1 py-1 text-xs">
          {search ? `No results for "${search}"` : "No items available"}
        </p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Typecheck + commit**

```bash
bun run typecheck
git add apps/web/src/components/attach-combobox.tsx
git commit -m "feat: add AttachCombobox shared component"
```

---

## Task 5: Document detail sheet

**Files:**
- Create: `apps/web/src/app/(app)/documents/_components/document-detail-sheet.tsx`

The sheet fetches links via `GET /api/document-links?documentId=xxx`. Entity names are resolved from the TanStack DB collections already in memory (no extra fetch). The combobox uses a composite ID `"task::${id}"` or `"maintenance_item::${id}"` to distinguish entity types.

- [ ] **Step 1: Create the component**

Create `apps/web/src/app/(app)/documents/_components/document-detail-sheet.tsx`:

```typescript
"use client";

import { Button, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, File, FileImage, FileText, Trash2, X } from "lucide-react";
import { useState } from "react";
import { AttachCombobox } from "@/components/attach-combobox";
import { useMaintenanceItems, useTasks } from "@/lib/db";
import { fileTypeLabel, formatFileSize, isImage, isPdf } from "./file-utils";

type DocumentRecord = {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  createdAt: string | Date;
};

type DocumentLink = {
  id: string;
  documentId: string;
  entityType: string;
  entityId: string;
  homeId: string;
  createdAt: string | Date;
};

type Props = {
  doc: DocumentRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
};

export function DocumentDetailSheet({ doc, open, onOpenChange, onDeleted }: Props) {
  const { data: tasks } = useTasks();
  const { data: maintenanceItems } = useMaintenanceItems();
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = useState(false);
  const [linking, setLinking] = useState(false);

  const { data: links = [] } = useQuery<DocumentLink[]>({
    queryKey: ["document-links", "document", doc.id],
    queryFn: async () => {
      const res = await fetch(`/api/document-links?documentId=${doc.id}`);
      if (!res.ok) throw new Error("Failed to load links");
      return res.json();
    },
    enabled: open,
  });

  const linkedIds = new Set(links.map((l) => l.entityId));

  const comboboxItems = [
    ...tasks
      .filter((t) => !linkedIds.has(t.id))
      .map((t) => ({ id: `task::${t.id}`, label: `Task: ${t.title}` })),
    ...maintenanceItems
      .filter((m) => !linkedIds.has(m.id))
      .map((m) => ({ id: `maintenance_item::${m.id}`, label: `Maintenance: ${m.title}` })),
  ];

  async function handleAttach(compositeId: string) {
    const sep = compositeId.indexOf("::");
    if (sep === -1) return;
    const entityType = compositeId.slice(0, sep);
    const entityId = compositeId.slice(sep + 2);
    setLinking(true);
    try {
      await fetch("/api/document-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: doc.id, entityType, entityId }),
      });
      queryClient.invalidateQueries({ queryKey: ["document-links", "document", doc.id] });
    } finally {
      setLinking(false);
    }
  }

  async function handleUnlink(linkId: string) {
    await fetch(`/api/document-links/${linkId}`, { method: "DELETE" });
    queryClient.invalidateQueries({ queryKey: ["document-links", "document", doc.id] });
  }

  async function handleDelete() {
    if (!confirm(`Delete "${doc.name}"?`)) return;
    setDeleting(true);
    try {
      await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
      onDeleted();
      onOpenChange(false);
    } finally {
      setDeleting(false);
    }
  }

  function getLinkLabel(link: DocumentLink): string {
    if (link.entityType === "task") {
      const task = tasks.find((t) => t.id === link.entityId);
      return task ? `Task: ${task.title}` : `Task (deleted)`;
    }
    if (link.entityType === "maintenance_item") {
      const item = maintenanceItems.find((m) => m.id === link.entityId);
      return item ? `Maintenance: ${item.title}` : `Maintenance (deleted)`;
    }
    return `${link.entityType}: ${link.entityId}`;
  }

  const Icon = isPdf(doc.mimeType) ? FileText : isImage(doc.mimeType) ? FileImage : File;
  const createdAt = new Date(doc.createdAt);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2 pr-6">
            <Icon className="text-muted-foreground h-4 w-4 shrink-0" />
            <span className="truncate">{doc.name}</span>
          </SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* File info */}
          <div className="text-muted-foreground space-y-0.5 text-sm">
            <p>{fileTypeLabel(doc.mimeType)} · {formatFileSize(doc.size)}</p>
            <p>
              Uploaded{" "}
              {createdAt.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/documents/${doc.id}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                Open file
              </a>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDelete}
              disabled={deleting}
              className="text-destructive hover:text-destructive border-destructive/30 hover:border-destructive/60"
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Delete
            </Button>
          </div>

          <Separator />

          {/* Linked to */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Linked to</h3>

            {links.length === 0 ? (
              <p className="text-muted-foreground text-sm">Not linked to anything yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {links.map((link) => (
                  <li key={link.id} className="flex items-center justify-between gap-2">
                    <span className="text-sm">{getLinkLabel(link)}</span>
                    <button
                      type="button"
                      onClick={() => handleUnlink(link.id)}
                      className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                      aria-label="Remove link"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <AttachCombobox
              items={comboboxItems}
              onSelect={handleAttach}
              placeholder="Search tasks and maintenance items…"
              disabled={linking}
              triggerLabel="Link to task or maintenance item"
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

- [ ] **Step 2: Typecheck + commit**

```bash
bun run typecheck
git add apps/web/src/app/\(app\)/documents/_components/document-detail-sheet.tsx
git commit -m "feat: add DocumentDetailSheet with entity linking"
```

---

## Task 6: Wire document row and page

**Files:**
- Modify: `apps/web/src/app/(app)/documents/_components/document-row.tsx`
- Modify: `apps/web/src/app/(app)/documents/page.tsx`

- [ ] **Step 1: Update DocumentRow to accept onClick**

Replace the full content of `apps/web/src/app/(app)/documents/_components/document-row.tsx`:

```typescript
"use client";

import { cn } from "@honeydew/ui";
import { ExternalLink, File, FileImage, FileText, Trash2 } from "lucide-react";
import { useState } from "react";
import { fileTypeLabel, formatFileSize, isImage, isPdf } from "./file-utils";

type DocumentRecord = {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  createdAt: string | Date;
};

type Props = {
  doc: DocumentRecord;
  onDeleted: () => void;
  onClick: () => void;
};

export function DocumentRow({ doc, onDeleted, onClick }: Props) {
  const [deleting, setDeleting] = useState(false);

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation();
    if (deleting) return;
    if (!confirm(`Delete "${doc.name}"?`)) return;
    setDeleting(true);
    try {
      await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
      onDeleted();
    } finally {
      setDeleting(false);
    }
  }

  const createdAt = new Date(doc.createdAt);
  const Icon = isPdf(doc.mimeType) ? FileText : isImage(doc.mimeType) ? FileImage : File;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className={cn(
        "group flex cursor-pointer items-center gap-3 py-3",
        deleting && "opacity-50",
      )}
    >
      <Icon className="text-muted-foreground h-5 w-5 shrink-0" />

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{doc.name}</p>
        <p className="text-muted-foreground text-xs">
          {fileTypeLabel(doc.mimeType)} · {formatFileSize(doc.size)} ·{" "}
          {createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
        <a
          href={`/api/documents/${doc.id}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-muted-foreground hover:text-foreground rounded p-1 transition-colors"
          title="Open"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          className="text-muted-foreground hover:text-destructive rounded p-1 transition-colors"
          title="Delete"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Update DocumentsPage to manage sheet state**

Replace the full content of `apps/web/src/app/(app)/documents/page.tsx`:

```typescript
"use client";

import { Separator } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { FileX } from "lucide-react";
import { useState } from "react";
import { useDb } from "@/lib/db/provider";
import { DocumentDetailSheet } from "./_components/document-detail-sheet";
import { DocumentRow } from "./_components/document-row";
import { UploadZone } from "./_components/upload-zone";

type DocumentRecord = {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  createdAt: string | Date;
};

export default function DocumentsPage() {
  const { homeId } = useDb();
  const [selectedDoc, setSelectedDoc] = useState<DocumentRecord | null>(null);

  const { data: docs = [], isFetching, refetch } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
  });

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Documents</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Store warranties, manuals, inspection reports, and other home files.
        </p>
      </div>

      <UploadZone homeId={homeId} onUploadComplete={() => refetch()} />

      {isFetching && docs.length === 0 ? (
        <div className="bg-card border rounded-lg divide-y">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <div className="bg-muted h-5 w-5 rounded animate-pulse shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="bg-muted h-3.5 w-1/2 rounded animate-pulse" />
                <div className="bg-muted h-3 w-1/3 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="border rounded-lg px-6 py-12 text-center">
          <FileX className="text-muted-foreground mx-auto mb-3 h-8 w-8" />
          <p className="text-sm font-medium">No documents yet</p>
          <p className="text-muted-foreground mt-1 text-xs">
            Upload a file above to get started.
          </p>
        </div>
      ) : (
        <div className="bg-card border rounded-lg px-4">
          {docs.map((doc, i) => (
            <div key={doc.id}>
              {i > 0 && <Separator />}
              <DocumentRow
                doc={doc}
                onClick={() => setSelectedDoc(doc)}
                onDeleted={() => refetch()}
              />
            </div>
          ))}
        </div>
      )}

      {selectedDoc && (
        <DocumentDetailSheet
          doc={selectedDoc}
          open={!!selectedDoc}
          onOpenChange={(open) => { if (!open) setSelectedDoc(null); }}
          onDeleted={() => refetch()}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 3: Typecheck + commit**

```bash
bun run typecheck
git add apps/web/src/app/\(app\)/documents/_components/document-row.tsx apps/web/src/app/\(app\)/documents/page.tsx
git commit -m "feat: wire document row and page to detail sheet"
```

---

## Task 7: Task detail sheet

**Files:**
- Create: `apps/web/src/app/(app)/tasks/_components/task-detail-sheet.tsx`

The sheet fetches links via `GET /api/document-links?homeId=xxx&entityType=task&entityId=yyy`. Documents are fetched from `GET /api/documents?homeId=xxx` (same query key used by the documents page — will be served from cache if already fetched).

- [ ] **Step 1: Create the component**

Create `apps/web/src/app/(app)/tasks/_components/task-detail-sheet.tsx`:

```typescript
"use client";

import type { Task } from "@honeydew/core";
import { Badge, Button, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, X } from "lucide-react";
import { useState } from "react";
import { AttachCombobox } from "@/components/attach-combobox";
import { useDb } from "@/lib/db/provider";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string | Date;
};

type DocumentLink = {
  id: string;
  documentId: string;
  entityType: string;
  entityId: string;
  homeId: string;
  createdAt: string | Date;
};

const PRIORITY_LABEL: Record<Task["priority"], string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

const STATUS_LABEL: Record<Task["status"], string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
  cancelled: "Cancelled",
};

type Props = {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function TaskDetailSheet({ task, open, onOpenChange }: Props) {
  const { homeId } = useDb();
  const queryClient = useQueryClient();
  const [linking, setLinking] = useState(false);

  const { data: links = [] } = useQuery<DocumentLink[]>({
    queryKey: ["document-links", "entity", "task", task.id],
    queryFn: async () => {
      const res = await fetch(
        `/api/document-links?homeId=${homeId}&entityType=task&entityId=${task.id}`,
      );
      if (!res.ok) throw new Error("Failed to load links");
      return res.json();
    },
    enabled: open,
  });

  const { data: allDocs = [] } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
    enabled: open,
  });

  const linkedDocIds = new Set(links.map((l) => l.documentId));

  const comboboxItems = allDocs
    .filter((d) => !linkedDocIds.has(d.id))
    .map((d) => ({ id: d.id, label: d.name }));

  const linkedDocs = links
    .map((link) => ({
      link,
      doc: allDocs.find((d) => d.id === link.documentId),
    }))
    .filter(({ doc }) => doc !== undefined);

  async function handleAttach(documentId: string) {
    setLinking(true);
    try {
      await fetch("/api/document-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId, entityType: "task", entityId: task.id }),
      });
      queryClient.invalidateQueries({
        queryKey: ["document-links", "entity", "task", task.id],
      });
    } finally {
      setLinking(false);
    }
  }

  async function handleUnlink(linkId: string) {
    await fetch(`/api/document-links/${linkId}`, { method: "DELETE" });
    queryClient.invalidateQueries({
      queryKey: ["document-links", "entity", "task", task.id],
    });
  }

  const dueDate = task.dueDate
    ? task.dueDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="pr-6">{task.title}</SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Meta */}
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{STATUS_LABEL[task.status]}</Badge>
            <Badge variant="outline">{PRIORITY_LABEL[task.priority]}</Badge>
            {dueDate && <Badge variant="outline">Due {dueDate}</Badge>}
          </div>

          {task.description && (
            <p className="text-muted-foreground text-sm">{task.description}</p>
          )}

          <Separator />

          {/* Documents */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Documents</h3>

            {linkedDocs.length === 0 ? (
              <p className="text-muted-foreground text-sm">No documents attached.</p>
            ) : (
              <ul className="space-y-1.5">
                {linkedDocs.map(({ link, doc }) => (
                  <li key={link.id} className="flex items-center justify-between gap-2">
                    <a
                      href={`/api/documents/${doc!.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm underline-offset-2 hover:underline truncate"
                    >
                      {doc!.name}
                    </a>
                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={`/api/documents/${doc!.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-foreground"
                        aria-label="Open document"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleUnlink(link.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                        aria-label="Remove document"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <AttachCombobox
              items={comboboxItems}
              onSelect={handleAttach}
              placeholder="Search documents…"
              disabled={linking}
              triggerLabel="Attach document"
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

- [ ] **Step 2: Typecheck + commit**

```bash
bun run typecheck
git add apps/web/src/app/\(app\)/tasks/_components/task-detail-sheet.tsx
git commit -m "feat: add TaskDetailSheet with document linking"
```

---

## Task 8: Wire task row and page

**Files:**
- Modify: `apps/web/src/app/(app)/tasks/_components/task-row.tsx`
- Modify: `apps/web/src/app/(app)/tasks/page.tsx`

- [ ] **Step 1: Update TaskRow to accept onClick**

Replace the full content of `apps/web/src/app/(app)/tasks/_components/task-row.tsx`:

```typescript
"use client";

import type { Task } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { CheckCircle2, Circle, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTasks } from "@/lib/db";
import { formatTaskDueDate } from "./relative-date";

const PRIORITY_DOT: Record<Task["priority"], string> = {
  low: "bg-slate-300",
  medium: "bg-blue-400",
  high: "bg-orange-400",
  urgent: "bg-red-500",
};

type Props = {
  task: Task;
  onClick: () => void;
};

export function TaskRow({ task, onClick }: Props) {
  const { collection } = useTasks();
  const [completing, setCompleting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isDone = task.status === "done" || task.status === "cancelled";
  const due = formatTaskDueDate(task.dueDate);

  async function handleToggleDone(e: React.MouseEvent) {
    e.stopPropagation();
    if (completing) return;
    setCompleting(true);
    try {
      const now = new Date();
      const tx = collection.update(task.id, (draft) => {
        draft.status = isDone ? "todo" : "done";
        draft.updatedAt = now;
      });
      await tx.isPersisted.promise;
    } finally {
      setCompleting(false);
    }
  }

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation();
    if (deleting) return;
    setDeleting(true);
    try {
      const tx = collection.delete(task.id);
      await tx.isPersisted.promise;
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className={cn(
        "group flex cursor-pointer items-start gap-3 py-3",
        (deleting || completing) && "opacity-50",
      )}
    >
      {/* Complete toggle */}
      <button
        type="button"
        onClick={handleToggleDone}
        disabled={completing}
        className={cn(
          "mt-0.5 shrink-0 transition-colors",
          isDone
            ? "text-green-500 hover:text-muted-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
        aria-label={isDone ? `Reopen "${task.title}"` : `Complete "${task.title}"`}
      >
        {isDone ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
      </button>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span
            className={cn(
              "inline-block h-2 w-2 shrink-0 rounded-full",
              PRIORITY_DOT[task.priority],
            )}
            title={`${task.priority} priority`}
          />
          <span
            className={cn(
              "font-medium leading-snug",
              isDone && "text-muted-foreground line-through",
            )}
          >
            {task.title}
          </span>
          {due.variant !== "none" && (
            <span
              className={cn("text-xs", {
                "text-red-500 font-medium": due.variant === "overdue",
                "text-orange-500 font-medium": due.variant === "today",
                "text-yellow-600 dark:text-yellow-400": due.variant === "soon",
                "text-muted-foreground": due.variant === "normal",
              })}
            >
              {due.label}
            </span>
          )}
        </div>
        {task.description && (
          <p className="text-muted-foreground mt-0.5 text-sm leading-snug">{task.description}</p>
        )}
      </div>

      {/* Delete (visible on hover) */}
      <button
        type="button"
        onClick={handleDelete}
        disabled={deleting}
        className="text-muted-foreground/40 hover:text-destructive mt-0.5 shrink-0 opacity-0 transition-all group-hover:opacity-100"
        aria-label={`Delete "${task.title}"`}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Update TasksPage to manage sheet state**

Replace the full content of `apps/web/src/app/(app)/tasks/page.tsx`:

```typescript
"use client";

import type { Task } from "@honeydew/core";
import { Separator } from "@honeydew/ui";
import { useState } from "react";
import { useTasks } from "@/lib/db";
import { AddTaskSheet } from "./_components/add-task-sheet";
import { TaskDetailSheet } from "./_components/task-detail-sheet";
import { TaskRow } from "./_components/task-row";

export default function TasksPage() {
  const { data: tasks } = useTasks();
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const open = tasks
    .filter((t) => t.status === "todo" || t.status === "in_progress")
    .sort((a, b) => {
      const pOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
      const pDiff = pOrder[a.priority] - pOrder[b.priority];
      if (pDiff !== 0) return pDiff;
      if (a.dueDate && b.dueDate) return a.dueDate.getTime() - b.dueDate.getTime();
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });

  const done = tasks
    .filter((t) => t.status === "done" || t.status === "cancelled")
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .slice(0, 20);

  return (
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tasks</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {open.length} open{done.length > 0 ? ` · ${done.length} completed` : ""}
          </p>
        </div>
        <AddTaskSheet />
      </div>

      {tasks.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-16 text-center">
          <p className="text-sm">No tasks yet.</p>
          <p className="text-sm">Add something to get started.</p>
        </div>
      )}

      {open.length > 0 && (
        <div className="bg-card border-border mb-6 rounded-lg border px-4">
          {open.map((task, i) => (
            <div key={task.id}>
              {i > 0 && <Separator />}
              <TaskRow task={task} onClick={() => setSelectedTask(task)} />
            </div>
          ))}
        </div>
      )}

      {done.length > 0 && (
        <section>
          <h2 className="text-muted-foreground mb-2 text-xs font-semibold uppercase tracking-wider">
            Completed
          </h2>
          <div className="bg-card border-border rounded-lg border px-4">
            {done.map((task, i) => (
              <div key={task.id}>
                {i > 0 && <Separator />}
                <TaskRow task={task} onClick={() => setSelectedTask(task)} />
              </div>
            ))}
          </div>
        </section>
      )}

      {selectedTask && (
        <TaskDetailSheet
          task={selectedTask}
          open={!!selectedTask}
          onOpenChange={(o) => { if (!o) setSelectedTask(null); }}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 3: Typecheck + commit**

```bash
bun run typecheck
git add apps/web/src/app/\(app\)/tasks/_components/task-row.tsx apps/web/src/app/\(app\)/tasks/page.tsx
git commit -m "feat: wire task row and page to detail sheet"
```

---

## Task 9: Maintenance detail sheet

**Files:**
- Create: `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx`

- [ ] **Step 1: Create the component**

Create `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx`:

```typescript
"use client";

import type { MaintenanceItem } from "@honeydew/core";
import { Badge, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, X } from "lucide-react";
import { useState } from "react";
import { AttachCombobox } from "@/components/attach-combobox";
import { useDb } from "@/lib/db/provider";
import { formatDueDate, formatIntervalLabel } from "./relative-date";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string | Date;
};

type DocumentLink = {
  id: string;
  documentId: string;
  entityType: string;
  entityId: string;
  homeId: string;
  createdAt: string | Date;
};

type Props = {
  item: MaintenanceItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function MaintenanceDetailSheet({ item, open, onOpenChange }: Props) {
  const { homeId } = useDb();
  const queryClient = useQueryClient();
  const [linking, setLinking] = useState(false);

  const { data: links = [] } = useQuery<DocumentLink[]>({
    queryKey: ["document-links", "entity", "maintenance_item", item.id],
    queryFn: async () => {
      const res = await fetch(
        `/api/document-links?homeId=${homeId}&entityType=maintenance_item&entityId=${item.id}`,
      );
      if (!res.ok) throw new Error("Failed to load links");
      return res.json();
    },
    enabled: open,
  });

  const { data: allDocs = [] } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
    enabled: open,
  });

  const linkedDocIds = new Set(links.map((l) => l.documentId));

  const comboboxItems = allDocs
    .filter((d) => !linkedDocIds.has(d.id))
    .map((d) => ({ id: d.id, label: d.name }));

  const linkedDocs = links
    .map((link) => ({
      link,
      doc: allDocs.find((d) => d.id === link.documentId),
    }))
    .filter(({ doc }) => doc !== undefined);

  async function handleAttach(documentId: string) {
    setLinking(true);
    try {
      await fetch("/api/document-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId,
          entityType: "maintenance_item",
          entityId: item.id,
        }),
      });
      queryClient.invalidateQueries({
        queryKey: ["document-links", "entity", "maintenance_item", item.id],
      });
    } finally {
      setLinking(false);
    }
  }

  async function handleUnlink(linkId: string) {
    await fetch(`/api/document-links/${linkId}`, { method: "DELETE" });
    queryClient.invalidateQueries({
      queryKey: ["document-links", "entity", "maintenance_item", item.id],
    });
  }

  const intervalLabel = formatIntervalLabel(item.intervalType, item.intervalValue, item.season);
  const dueDateLabel = formatDueDate(item.nextDueAt);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="pr-6">{item.title}</SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Meta */}
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{intervalLabel}</Badge>
            {item.nextDueAt && (
              <Badge variant="outline">{dueDateLabel}</Badge>
            )}
            {item.lastCompletedAt && (
              <Badge variant="outline">
                Last done{" "}
                {item.lastCompletedAt.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </Badge>
            )}
          </div>

          {item.description && (
            <p className="text-muted-foreground text-sm">{item.description}</p>
          )}

          <Separator />

          {/* Documents */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Documents</h3>

            {linkedDocs.length === 0 ? (
              <p className="text-muted-foreground text-sm">No documents attached.</p>
            ) : (
              <ul className="space-y-1.5">
                {linkedDocs.map(({ link, doc }) => (
                  <li key={link.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm">{doc!.name}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={`/api/documents/${doc!.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-foreground"
                        aria-label="Open document"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleUnlink(link.id)}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                        aria-label="Remove document"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <AttachCombobox
              items={comboboxItems}
              onSelect={handleAttach}
              placeholder="Search documents…"
              disabled={linking}
              triggerLabel="Attach document"
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

- [ ] **Step 2: Typecheck + commit**

```bash
bun run typecheck
git add apps/web/src/app/\(app\)/maintenance/_components/maintenance-detail-sheet.tsx
git commit -m "feat: add MaintenanceDetailSheet with document linking"
```

---

## Task 10: Wire maintenance row and page

**Files:**
- Modify: `apps/web/src/app/(app)/maintenance/_components/maintenance-item-row.tsx`
- Modify: `apps/web/src/app/(app)/maintenance/page.tsx`

- [ ] **Step 1: Update MaintenanceItemRow to accept onClick**

Replace the full content of `apps/web/src/app/(app)/maintenance/_components/maintenance-item-row.tsx`:

```typescript
"use client";

import type { MaintenanceItem } from "@honeydew/core";
import { calculateNextDueAt } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { CheckCircle2, Circle } from "lucide-react";
import { useState } from "react";
import { useMaintenanceItems } from "@/lib/db";
import { formatDueDate, formatIntervalLabel } from "./relative-date";

type Props = {
  item: MaintenanceItem;
  isOverdue: boolean;
  onClick: () => void;
};

export function MaintenanceItemRow({ item, isOverdue, onClick }: Props) {
  const { collection } = useMaintenanceItems();
  const [completing, setCompleting] = useState(false);

  async function handleComplete(e: React.MouseEvent) {
    e.stopPropagation();
    if (completing) return;
    setCompleting(true);
    try {
      const now = new Date();
      const tx = collection.update(item.id, (draft) => {
        draft.lastCompletedAt = now;
        draft.updatedAt = now;
        draft.nextDueAt = calculateNextDueAt(
          draft.intervalType,
          draft.intervalValue,
          now,
          draft.season,
        );
      });
      await tx.isPersisted.promise;
    } finally {
      setCompleting(false);
    }
  }

  const intervalLabel = formatIntervalLabel(item.intervalType, item.intervalValue, item.season);
  const dueDateLabel = formatDueDate(item.nextDueAt);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className="group flex cursor-pointer items-start gap-3 py-3"
    >
      <button
        type="button"
        onClick={handleComplete}
        disabled={completing}
        className={cn(
          "mt-0.5 shrink-0 transition-colors",
          isOverdue
            ? "text-orange-500 hover:text-orange-600"
            : "text-muted-foreground hover:text-foreground",
          completing && "opacity-50",
        )}
        aria-label={`Mark "${item.title}" complete`}
      >
        {completing ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-medium leading-snug">{item.title}</span>
          <span
            className={cn(
              "text-xs",
              isOverdue ? "text-orange-500 font-medium" : "text-muted-foreground",
            )}
          >
            {dueDateLabel}
          </span>
        </div>
        {item.description && (
          <p className="text-muted-foreground mt-0.5 text-sm leading-snug">{item.description}</p>
        )}
      </div>

      <span className="text-muted-foreground mt-0.5 shrink-0 text-xs">{intervalLabel}</span>
    </div>
  );
}
```

- [ ] **Step 2: Update MaintenancePage to manage sheet state**

Replace the full content of `apps/web/src/app/(app)/maintenance/page.tsx`:

```typescript
"use client";

import type { MaintenanceItem } from "@honeydew/core";
import { Separator } from "@honeydew/ui";
import { useState } from "react";
import { useMaintenanceItems } from "@/lib/db";
import { AddItemSheet } from "./_components/add-item-sheet";
import { MaintenanceDetailSheet } from "./_components/maintenance-detail-sheet";
import { MaintenanceItemRow } from "./_components/maintenance-item-row";

const SOON_DAYS = 30;

export default function MaintenancePage() {
  const { data: items } = useMaintenanceItems();
  const [selectedItem, setSelectedItem] = useState<MaintenanceItem | null>(null);

  const now = new Date();
  const soonCutoff = new Date(now.getTime() + SOON_DAYS * 24 * 60 * 60 * 1000);

  const byDueDate = (a: { nextDueAt: Date | null }, b: { nextDueAt: Date | null }) =>
    (a.nextDueAt?.getTime() ?? 0) - (b.nextDueAt?.getTime() ?? 0);

  const overdue = items.filter((i) => i.nextDueAt !== null && i.nextDueAt < now).sort(byDueDate);
  const dueSoon = items
    .filter((i) => i.nextDueAt !== null && i.nextDueAt >= now && i.nextDueAt <= soonCutoff)
    .sort(byDueDate);
  const upcoming = items
    .filter((i) => i.nextDueAt === null || i.nextDueAt > soonCutoff)
    .sort((a, b) => {
      if (!a.nextDueAt) return 1;
      if (!b.nextDueAt) return -1;
      return a.nextDueAt.getTime() - b.nextDueAt.getTime();
    });

  return (
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Maintenance</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {items.length} items · {overdue.length} overdue
          </p>
        </div>
        <AddItemSheet />
      </div>

      {items.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-16 text-center">
          <p className="text-sm">No maintenance items yet.</p>
          <p className="text-sm">Add your first item to get started.</p>
        </div>
      )}

      {overdue.length > 0 && (
        <Section title="Overdue" count={overdue.length} variant="overdue">
          {overdue.map((item, i) => (
            <div key={item.id}>
              {i > 0 && <Separator />}
              <MaintenanceItemRow
                item={item}
                isOverdue
                onClick={() => setSelectedItem(item)}
              />
            </div>
          ))}
        </Section>
      )}

      {dueSoon.length > 0 && (
        <Section title="Due soon" count={dueSoon.length}>
          {dueSoon.map((item, i) => (
            <div key={item.id}>
              {i > 0 && <Separator />}
              <MaintenanceItemRow
                item={item}
                isOverdue={false}
                onClick={() => setSelectedItem(item)}
              />
            </div>
          ))}
        </Section>
      )}

      {upcoming.length > 0 && (
        <Section title="Upcoming">
          {upcoming.map((item, i) => (
            <div key={item.id}>
              {i > 0 && <Separator />}
              <MaintenanceItemRow
                item={item}
                isOverdue={false}
                onClick={() => setSelectedItem(item)}
              />
            </div>
          ))}
        </Section>
      )}

      {selectedItem && (
        <MaintenanceDetailSheet
          item={selectedItem}
          open={!!selectedItem}
          onOpenChange={(o) => { if (!o) setSelectedItem(null); }}
        />
      )}
    </div>
  );
}

function Section({
  title,
  count,
  variant,
  children,
}: {
  title: string;
  count?: number;
  variant?: "overdue";
  children: React.ReactNode;
}) {
  return (
    <section className="mb-8">
      <div className="mb-2 flex items-center gap-2">
        <h2
          className={`text-xs font-semibold uppercase tracking-wider ${
            variant === "overdue" ? "text-orange-500" : "text-muted-foreground"
          }`}
        >
          {title}
        </h2>
        {count !== undefined && (
          <span
            className={`rounded-full px-1.5 py-0.5 text-xs font-medium ${
              variant === "overdue"
                ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {count}
          </span>
        )}
      </div>
      <div className="bg-card border-border rounded-lg border px-4">{children}</div>
    </section>
  );
}
```

- [ ] **Step 3: Typecheck + commit**

```bash
bun run typecheck
git add apps/web/src/app/\(app\)/maintenance/_components/maintenance-item-row.tsx apps/web/src/app/\(app\)/maintenance/page.tsx
git commit -m "feat: wire maintenance row and page to detail sheet"
```

---

## Self-Review Checklist

**Spec coverage:**
- ✅ `document_links` polymorphic table with indexes — Task 1
- ✅ `POST /api/document-links` — Task 2
- ✅ `GET /api/document-links?documentId=xxx` — Task 2
- ✅ `GET /api/document-links?homeId&entityType&entityId` — Task 2
- ✅ `DELETE /api/document-links/[id]` — Task 3
- ✅ `AttachCombobox` shared component — Task 4
- ✅ Document detail sheet (links + attach from doc side) — Task 5
- ✅ Document rows open detail sheet — Task 6
- ✅ Task detail sheet (links + attach from task side) — Task 7
- ✅ Task rows open detail sheet — Task 8
- ✅ Maintenance detail sheet — Task 9
- ✅ Maintenance rows open detail sheet — Task 10
- ✅ Contractor stub in entity_type enum — Task 2 validation list
- ✅ Existing action buttons use `e.stopPropagation()` — Tasks 6, 8, 10
- ✅ Both directions: attach from entity sheet and from document sheet — Tasks 5, 7, 9

**Type consistency:**
- `DocumentLink` type defined identically in Tasks 5, 7, 9
- `DocumentRecord` type defined identically in Tasks 5, 7, 9 (matches existing page.tsx definition)
- `AttachCombobox` props defined in Task 4, consumed consistently in Tasks 5, 7, 9
- Query keys: `["document-links", "document", docId]` (Task 5) vs `["document-links", "entity", entityType, entityId]` (Tasks 7, 9) — no collisions
