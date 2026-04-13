# Contractors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the M3 contractor rolodex with inline-editable contact cards and bidirectional entity linking, while refactoring `document_links` from REST to a TanStack DB collection for true offline-first support.

**Architecture:** Three new TanStack DB collections (`contractors`, `document_links`, `contractor_links`) follow the exact same pattern as existing `tasks` and `maintenance_items` — serialize/deserialize + pushMutation via the sync engine. The existing `/api/document-links` REST routes are deleted after all consumers are updated to use the collection. Contractors CRUD and all link operations are offline-capable and sync via the Durable Object.

**Tech Stack:** Drizzle ORM + D1, TanStack DB (`createCollection`), shadcn Sheet/Badge/Separator, Tailwind CSS v4, TypeScript, Biome lint.

---

## File Map

**Created:**
- `packages/core/src/types.ts` — add `Contractor`, `DocumentLink`, `ContractorLink` interfaces (modify existing)
- `packages/db/src/schema/contractors.ts` — Drizzle schema for `contractors` + `contractor_links`
- `packages/db/migrations/0004_add_contractors.sql`
- `packages/db/migrations/0005_add_contractor_links.sql`
- `apps/web/src/lib/db/collections/document-links.ts` — TanStack DB collection
- `apps/web/src/lib/db/collections/contractors.ts` — TanStack DB collection
- `apps/web/src/lib/db/collections/contractor-links.ts` — TanStack DB collection
- `apps/web/src/components/editable-field.tsx` — shared inline-edit component
- `apps/web/src/app/(app)/contractors/_components/contractor-row.tsx`
- `apps/web/src/app/(app)/contractors/_components/add-contractor-sheet.tsx`
- `apps/web/src/app/(app)/contractors/_components/contractor-detail-sheet.tsx`

**Modified:**
- `packages/db/src/schema/index.ts` — export new schema
- `apps/web/src/lib/db/collections/` — (three new files above)
- `apps/web/src/lib/db/hooks.ts` — add `useContractors`, `useDocumentLinks`, `useContractorLinks`
- `apps/web/src/lib/db/provider.tsx` — add three new collections to `DbCollections`
- `apps/web/src/lib/db/index.ts` — export new hooks and collection types
- `apps/web/src/app/(app)/contractors/page.tsx` — replace placeholder
- `apps/web/src/app/(app)/documents/_components/document-detail-sheet.tsx` — use collection, add contractors
- `apps/web/src/app/(app)/tasks/_components/task-detail-sheet.tsx` — use collection, add contractors section
- `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx` — use collection, add contractors section

**Deleted:**
- `apps/web/src/app/api/document-links/route.ts`
- `apps/web/src/app/api/document-links/[id]/route.ts`

---

## Task 1: Core types

**Files:**
- Modify: `packages/core/src/types.ts`

- [ ] **Step 1: Add Contractor, DocumentLink, ContractorLink interfaces**

Add these three interfaces to the end of `packages/core/src/types.ts` (after the `Harvest` interface, before the `Sync` section):

```typescript
// ─── Contractors ─────────────────────────────────────────────────────────────

export interface Contractor {
  id: string;
  homeId: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  specialty: string | null;
  notes: string | null;
  lastServiceDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DocumentLink {
  id: string;
  documentId: string;
  entityType: "task" | "maintenance_item" | "contractor";
  entityId: string;
  homeId: string;
  createdAt: Date;
}

export interface ContractorLink {
  id: string;
  contractorId: string;
  entityType: "task" | "maintenance_item";
  entityId: string;
  homeId: string;
  createdAt: Date;
}
```

- [ ] **Step 2: Typecheck**

```bash
cd /path/to/repo && bun run typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add packages/core/src/types.ts
git commit -m "feat: add Contractor, DocumentLink, ContractorLink types to core"
```

---

## Task 2: DB schema + migrations

**Files:**
- Create: `packages/db/src/schema/contractors.ts`
- Create: `packages/db/migrations/0004_add_contractors.sql`
- Create: `packages/db/migrations/0005_add_contractor_links.sql`
- Modify: `packages/db/src/schema/index.ts`

- [ ] **Step 1: Create `packages/db/src/schema/contractors.ts`**

```typescript
import { relations } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { homes } from "./homes";

export const contractors = sqliteTable("contractors", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  homeId: text("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  company: text("company"),
  phone: text("phone"),
  email: text("email"),
  specialty: text("specialty"),
  notes: text("notes"),
  lastServiceDate: integer("last_service_date", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date()),
});

export const contractorLinks = sqliteTable(
  "contractor_links",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    contractorId: text("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
    entityType: text("entity_type", { enum: ["task", "maintenance_item"] }).notNull(),
    entityId: text("entity_id").notNull(),
    homeId: text("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    uniqueIndex("contractor_links_uidx").on(
      table.contractorId,
      table.entityType,
      table.entityId,
    ),
  ],
);

export const contractorsRelations = relations(contractors, ({ one }) => ({
  home: one(homes, { fields: [contractors.homeId], references: [homes.id] }),
}));

export const contractorLinksRelations = relations(contractorLinks, ({ one }) => ({
  contractor: one(contractors, {
    fields: [contractorLinks.contractorId],
    references: [contractors.id],
  }),
  home: one(homes, { fields: [contractorLinks.homeId], references: [homes.id] }),
}));
```

- [ ] **Step 2: Create `packages/db/migrations/0004_add_contractors.sql`**

```sql
CREATE TABLE contractors (
  id TEXT PRIMARY KEY,
  home_id TEXT NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  company TEXT,
  phone TEXT,
  email TEXT,
  specialty TEXT,
  notes TEXT,
  last_service_date INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
```

- [ ] **Step 3: Create `packages/db/migrations/0005_add_contractor_links.sql`**

```sql
CREATE TABLE contractor_links (
  id TEXT PRIMARY KEY,
  contractor_id TEXT NOT NULL REFERENCES contractors(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  home_id TEXT NOT NULL REFERENCES homes(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
CREATE INDEX contractor_links_contractor_idx ON contractor_links (contractor_id);
CREATE INDEX contractor_links_entity_idx ON contractor_links (home_id, entity_type, entity_id);
CREATE UNIQUE INDEX contractor_links_uidx ON contractor_links (contractor_id, entity_type, entity_id);
```

- [ ] **Step 4: Apply migrations locally**

```bash
cd apps/web
bunx wrangler d1 execute honeydew-db --local --file=../../packages/db/migrations/0004_add_contractors.sql
bunx wrangler d1 execute honeydew-db --local --file=../../packages/db/migrations/0005_add_contractor_links.sql
```

If these fail (local D1 binding not configured), note it and continue — the migration files are committed and can be applied later.

- [ ] **Step 5: Update `packages/db/src/schema/index.ts`**

Add the export line (keep alphabetical order with existing exports):

```typescript
export * from "./contractors";
```

- [ ] **Step 6: Typecheck + commit**

```bash
cd /path/to/repo && bun run typecheck
git add packages/db/src/schema/contractors.ts \
  packages/db/migrations/0004_add_contractors.sql \
  packages/db/migrations/0005_add_contractor_links.sql \
  packages/db/src/schema/index.ts
git commit -m "feat: add contractors and contractor_links schema and migrations"
```

---

## Task 3: Three TanStack DB collections

**Files:**
- Create: `apps/web/src/lib/db/collections/document-links.ts`
- Create: `apps/web/src/lib/db/collections/contractors.ts`
- Create: `apps/web/src/lib/db/collections/contractor-links.ts`
- Modify: `apps/web/src/lib/db/provider.tsx`
- Modify: `apps/web/src/lib/db/hooks.ts`
- Modify: `apps/web/src/lib/db/index.ts`

These three collection files follow the same pattern as `apps/web/src/lib/db/collections/tasks.ts` exactly. Read that file first to understand the pattern before implementing.

- [ ] **Step 1: Create `apps/web/src/lib/db/collections/document-links.ts`**

`DocumentLink` has no `updatedAt` — links are insert/delete only. No `onUpdate` handler.

```typescript
import type { DocumentLink } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): DocumentLink {
  return {
    id: row.id as string,
    documentId: row.documentId as string,
    entityType: row.entityType as DocumentLink["entityType"],
    entityId: row.entityId as string,
    homeId: row.homeId as string,
    createdAt: fromTsRequired(row.createdAt),
  };
}

function serialize(link: Partial<DocumentLink>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (link.id !== undefined) out.id = link.id;
  if (link.documentId !== undefined) out.documentId = link.documentId;
  if (link.entityType !== undefined) out.entityType = link.entityType;
  if (link.entityId !== undefined) out.entityId = link.entityId;
  if (link.homeId !== undefined) out.homeId = link.homeId;
  if (link.createdAt !== undefined) out.createdAt = toTs(link.createdAt);
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createDocumentLinksCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "document_links", type, rowId, data);

  return createCollection<DocumentLink, string>({
    id: `document_links:${homeId}`,
    getKey: (link) => link.id,
    sync: createSyncAdapter<DocumentLink, string>({
      table: "document_links",
      client,
      syncEngineUrl,
      homeId,
      deserialize,
    }),
    onInsert: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("insert", m.key, serialize(m.modified));
      }
    },
    onDelete: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("delete", m.key, null);
      }
    },
  });
}

export type DocumentLinksCollection = ReturnType<typeof createDocumentLinksCollection>;
```

- [ ] **Step 2: Create `apps/web/src/lib/db/collections/contractors.ts`**

```typescript
import type { Contractor } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTs, fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): Contractor {
  return {
    id: row.id as string,
    homeId: row.homeId as string,
    name: row.name as string,
    company: (row.company as string | null) ?? null,
    phone: (row.phone as string | null) ?? null,
    email: (row.email as string | null) ?? null,
    specialty: (row.specialty as string | null) ?? null,
    notes: (row.notes as string | null) ?? null,
    lastServiceDate: fromTs(row.lastServiceDate),
    createdAt: fromTsRequired(row.createdAt),
    updatedAt: fromTsRequired(row.updatedAt),
  };
}

function serialize(contractor: Partial<Contractor>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (contractor.id !== undefined) out.id = contractor.id;
  if (contractor.homeId !== undefined) out.homeId = contractor.homeId;
  if (contractor.name !== undefined) out.name = contractor.name;
  if (contractor.company !== undefined) out.company = contractor.company ?? null;
  if (contractor.phone !== undefined) out.phone = contractor.phone ?? null;
  if (contractor.email !== undefined) out.email = contractor.email ?? null;
  if (contractor.specialty !== undefined) out.specialty = contractor.specialty ?? null;
  if (contractor.notes !== undefined) out.notes = contractor.notes ?? null;
  if (contractor.lastServiceDate !== undefined)
    out.lastServiceDate = toTs(contractor.lastServiceDate);
  if (contractor.createdAt !== undefined) out.createdAt = toTs(contractor.createdAt);
  if (contractor.updatedAt !== undefined) out.updatedAt = toTs(contractor.updatedAt);
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createContractorsCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "contractors", type, rowId, data);

  return createCollection<Contractor, string>({
    id: `contractors:${homeId}`,
    getKey: (contractor) => contractor.id,
    sync: createSyncAdapter<Contractor, string>({
      table: "contractors",
      client,
      syncEngineUrl,
      homeId,
      deserialize,
    }),
    onInsert: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("insert", m.key, serialize(m.modified));
      }
    },
    onUpdate: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("update", m.key, serialize(m.modified));
      }
    },
    onDelete: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("delete", m.key, null);
      }
    },
  });
}

export type ContractorsCollection = ReturnType<typeof createContractorsCollection>;
```

- [ ] **Step 3: Create `apps/web/src/lib/db/collections/contractor-links.ts`**

```typescript
import type { ContractorLink } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): ContractorLink {
  return {
    id: row.id as string,
    contractorId: row.contractorId as string,
    entityType: row.entityType as ContractorLink["entityType"],
    entityId: row.entityId as string,
    homeId: row.homeId as string,
    createdAt: fromTsRequired(row.createdAt),
  };
}

function serialize(link: Partial<ContractorLink>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (link.id !== undefined) out.id = link.id;
  if (link.contractorId !== undefined) out.contractorId = link.contractorId;
  if (link.entityType !== undefined) out.entityType = link.entityType;
  if (link.entityId !== undefined) out.entityId = link.entityId;
  if (link.homeId !== undefined) out.homeId = link.homeId;
  if (link.createdAt !== undefined) out.createdAt = toTs(link.createdAt);
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createContractorLinksCollection({
  homeId,
  clientId,
  syncEngineUrl,
  client,
}: Options) {
  const push = (
    type: "insert" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "contractor_links", type, rowId, data);

  return createCollection<ContractorLink, string>({
    id: `contractor_links:${homeId}`,
    getKey: (link) => link.id,
    sync: createSyncAdapter<ContractorLink, string>({
      table: "contractor_links",
      client,
      syncEngineUrl,
      homeId,
      deserialize,
    }),
    onInsert: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("insert", m.key, serialize(m.modified));
      }
    },
    onDelete: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("delete", m.key, null);
      }
    },
  });
}

export type ContractorLinksCollection = ReturnType<typeof createContractorLinksCollection>;
```

- [ ] **Step 4: Replace `apps/web/src/lib/db/provider.tsx`**

```typescript
"use client";

import { SyncClient } from "@honeydew/sync-client";
import { createContext, useContext, useEffect, useState } from "react";
import { getOrCreateClientId } from "./client-id";
import {
  createContractorLinksCollection,
  type ContractorLinksCollection,
} from "./collections/contractor-links";
import {
  createContractorsCollection,
  type ContractorsCollection,
} from "./collections/contractors";
import {
  createDocumentLinksCollection,
  type DocumentLinksCollection,
} from "./collections/document-links";
import {
  createMaintenanceCollection,
  type MaintenanceCollection,
} from "./collections/maintenance";
import { createTasksCollection, type TasksCollection } from "./collections/tasks";

type DbCollections = {
  homeId: string;
  tasks: TasksCollection;
  maintenanceItems: MaintenanceCollection;
  contractors: ContractorsCollection;
  documentLinks: DocumentLinksCollection;
  contractorLinks: ContractorLinksCollection;
  client: SyncClient;
};

const DbContext = createContext<DbCollections | null>(null);

export function useDb(): DbCollections {
  const ctx = useContext(DbContext);
  if (!ctx) throw new Error("useDb must be used within DbProvider");
  return ctx;
}

type Props = {
  homeId: string;
  children: React.ReactNode;
};

export function DbProvider({ homeId, children }: Props) {
  const [db] = useState<DbCollections>(() => {
    const clientId = getOrCreateClientId();
    const syncEngineUrl = process.env.NEXT_PUBLIC_SYNC_ENGINE_URL ?? "http://localhost:8787";
    const client = new SyncClient({ syncEngineUrl, homeId, clientId });
    const opts = { homeId, clientId, syncEngineUrl, client };

    return {
      homeId,
      client,
      tasks: createTasksCollection(opts),
      maintenanceItems: createMaintenanceCollection(opts),
      contractors: createContractorsCollection(opts),
      documentLinks: createDocumentLinksCollection(opts),
      contractorLinks: createContractorLinksCollection(opts),
    };
  });

  useEffect(() => {
    db.client.connect();
    return () => db.client.disconnect();
  }, [db.client]);

  return <DbContext.Provider value={db}>{children}</DbContext.Provider>;
}
```

- [ ] **Step 5: Replace `apps/web/src/lib/db/hooks.ts`**

```typescript
"use client";

import type {
  Contractor,
  ContractorLink,
  DocumentLink,
  MaintenanceItem,
  Task,
} from "@honeydew/core";
import { useEffect, useState } from "react";
import { useDb } from "./provider";

export function useTasks() {
  const { tasks } = useDb();
  const [items, setItems] = useState<Task[]>(() => Array.from(tasks.state.values()));

  useEffect(() => {
    setItems(Array.from(tasks.state.values()));
    const sub = tasks.subscribeChanges(() => {
      setItems(Array.from(tasks.state.values()));
    });
    return () => sub.unsubscribe();
  }, [tasks]);

  return { data: items, collection: tasks };
}

export function useMaintenanceItems() {
  const { maintenanceItems } = useDb();
  const [items, setItems] = useState<MaintenanceItem[]>(() =>
    Array.from(maintenanceItems.state.values()),
  );

  useEffect(() => {
    setItems(Array.from(maintenanceItems.state.values()));
    const sub = maintenanceItems.subscribeChanges(() => {
      setItems(Array.from(maintenanceItems.state.values()));
    });
    return () => sub.unsubscribe();
  }, [maintenanceItems]);

  return { data: items, collection: maintenanceItems };
}

export function useContractors() {
  const { contractors } = useDb();
  const [items, setItems] = useState<Contractor[]>(() =>
    Array.from(contractors.state.values()),
  );

  useEffect(() => {
    setItems(Array.from(contractors.state.values()));
    const sub = contractors.subscribeChanges(() => {
      setItems(Array.from(contractors.state.values()));
    });
    return () => sub.unsubscribe();
  }, [contractors]);

  return { data: items, collection: contractors };
}

export function useDocumentLinks() {
  const { documentLinks } = useDb();
  const [items, setItems] = useState<DocumentLink[]>(() =>
    Array.from(documentLinks.state.values()),
  );

  useEffect(() => {
    setItems(Array.from(documentLinks.state.values()));
    const sub = documentLinks.subscribeChanges(() => {
      setItems(Array.from(documentLinks.state.values()));
    });
    return () => sub.unsubscribe();
  }, [documentLinks]);

  return { data: items, collection: documentLinks };
}

export function useContractorLinks() {
  const { contractorLinks } = useDb();
  const [items, setItems] = useState<ContractorLink[]>(() =>
    Array.from(contractorLinks.state.values()),
  );

  useEffect(() => {
    setItems(Array.from(contractorLinks.state.values()));
    const sub = contractorLinks.subscribeChanges(() => {
      setItems(Array.from(contractorLinks.state.values()));
    });
    return () => sub.unsubscribe();
  }, [contractorLinks]);

  return { data: items, collection: contractorLinks };
}
```

- [ ] **Step 6: Replace `apps/web/src/lib/db/index.ts`**

```typescript
export type { ContractorLinksCollection } from "./collections/contractor-links";
export type { ContractorsCollection } from "./collections/contractors";
export type { DocumentLinksCollection } from "./collections/document-links";
export type { MaintenanceCollection } from "./collections/maintenance";
export type { TasksCollection } from "./collections/tasks";
export {
  useContractorLinks,
  useContractors,
  useDocumentLinks,
  useMaintenanceItems,
  useTasks,
} from "./hooks";
export { DbProvider, useDb } from "./provider";
```

- [ ] **Step 7: Typecheck + commit**

```bash
cd /path/to/repo && bun run typecheck
git add apps/web/src/lib/db/collections/document-links.ts \
  apps/web/src/lib/db/collections/contractors.ts \
  apps/web/src/lib/db/collections/contractor-links.ts \
  apps/web/src/lib/db/provider.tsx \
  apps/web/src/lib/db/hooks.ts \
  apps/web/src/lib/db/index.ts
git commit -m "feat: add document-links, contractors, contractor-links TanStack DB collections"
```

---

## Task 4: EditableField component

**Files:**
- Create: `apps/web/src/components/editable-field.tsx`

This is a shared inline-edit component. Click to edit, blur or Enter to save, Escape to cancel. Mutations against TanStack DB collections are synchronous and optimistic, so `onSave` is a plain (non-async) function.

- [ ] **Step 1: Create `apps/web/src/components/editable-field.tsx`**

```typescript
"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  value: string | null;
  onSave: (value: string) => void;
  placeholder?: string;
  type?: "text" | "textarea" | "date";
  className?: string;
};

export function EditableField({
  value,
  onSave,
  placeholder = "Click to edit",
  type = "text",
  className,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync draft when value changes externally (e.g. collection update arrives)
  useEffect(() => {
    if (!editing) setDraft(value ?? "");
  }, [value, editing]);

  // Auto-focus on enter edit mode
  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      textareaRef.current?.focus();
    }
  }, [editing]);

  function handleSave() {
    onSave(draft);
    setEditing(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && type !== "textarea") {
      e.preventDefault();
      handleSave();
    }
    if (e.key === "Escape") {
      setDraft(value ?? "");
      setEditing(false);
    }
  }

  const baseInputClass =
    "w-full rounded border border-input bg-background px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  if (editing) {
    if (type === "textarea") {
      return (
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          rows={3}
          className={`${baseInputClass} resize-none ${className ?? ""}`}
        />
      );
    }
    return (
      <input
        ref={inputRef}
        type={type}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        className={`${baseInputClass} ${className ?? ""}`}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className={`w-full rounded px-2 py-1 text-left text-sm transition-colors hover:bg-muted/50 ${
        value ? "" : "text-muted-foreground"
      } ${className ?? ""}`}
    >
      {value || placeholder}
    </button>
  );
}
```

- [ ] **Step 2: Typecheck + commit**

```bash
cd /path/to/repo && bun run typecheck
git add apps/web/src/components/editable-field.tsx
git commit -m "feat: add EditableField inline-edit component"
```

---

## Task 5: Refactor DocumentDetailSheet

**Files:**
- Modify: `apps/web/src/app/(app)/documents/_components/document-detail-sheet.tsx`

Replace the REST-based link fetching and mutations with the `useDocumentLinks()` collection hook. Add contractor support to the attach combobox. Remove `useQuery`, `useQueryClient`, `linking` state, and `error` state for link operations (collection mutations are optimistic — no error handling needed at this layer).

- [ ] **Step 1: Replace the full file**

```typescript
"use client";

import { Button, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { ExternalLink, File, FileImage, FileText, Trash2, X } from "lucide-react";
import { useState } from "react";
import { AttachCombobox } from "@/components/attach-combobox";
import {
  useContractors,
  useDb,
  useDocumentLinks,
  useMaintenanceItems,
  useTasks,
} from "@/lib/db";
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
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
};

export function DocumentDetailSheet({ doc, open, onOpenChange, onDeleted }: Props) {
  const { homeId } = useDb();
  const { data: tasks } = useTasks();
  const { data: maintenanceItems } = useMaintenanceItems();
  const { data: contractors } = useContractors();
  const { data: allLinks, collection: documentLinksCollection } = useDocumentLinks();
  const [deleting, setDeleting] = useState(false);

  const links = allLinks.filter((l) => l.documentId === doc.id);
  const linkedEntityIds = new Set(links.map((l) => l.entityId));

  const comboboxItems = [
    ...tasks
      .filter((t) => !linkedEntityIds.has(t.id))
      .map((t) => ({ id: `task::${t.id}`, label: `Task: ${t.title}` })),
    ...maintenanceItems
      .filter((m) => !linkedEntityIds.has(m.id))
      .map((m) => ({ id: `maintenance_item::${m.id}`, label: `Maintenance: ${m.title}` })),
    ...contractors
      .filter((c) => !linkedEntityIds.has(c.id))
      .map((c) => ({ id: `contractor::${c.id}`, label: `Contractor: ${c.name}` })),
  ];

  function handleAttach(compositeId: string) {
    const sep = compositeId.indexOf("::");
    if (sep === -1) return;
    const entityType = compositeId.slice(0, sep) as DocumentLink["entityType"];
    const entityId = compositeId.slice(sep + 2);
    documentLinksCollection.insert({
      id: crypto.randomUUID(),
      documentId: doc.id,
      entityType,
      entityId,
      homeId,
      createdAt: new Date(),
    });
  }

  function handleUnlink(linkId: string) {
    documentLinksCollection.delete(linkId);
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

  function getLinkLabel(link: { entityType: string; entityId: string }): string {
    if (link.entityType === "task") {
      const task = tasks.find((t) => t.id === link.entityId);
      return task ? `Task: ${task.title}` : "Task (deleted)";
    }
    if (link.entityType === "maintenance_item") {
      const item = maintenanceItems.find((m) => m.id === link.entityId);
      return item ? `Maintenance: ${item.title}` : "Maintenance (deleted)";
    }
    if (link.entityType === "contractor") {
      const contractor = contractors.find((c) => c.id === link.entityId);
      return contractor ? `Contractor: ${contractor.name}` : "Contractor (deleted)";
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
            <p>
              {fileTypeLabel(doc.mimeType)} · {formatFileSize(doc.size)}
            </p>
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
              placeholder="Search tasks, maintenance, contractors…"
              triggerLabel="Link to entity"
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

Note: `DocumentLink` is now imported from `@honeydew/core` via `useDocumentLinks()` — the local `type DocumentLink` definition is removed.

There is a TypeScript issue in the above: `DocumentLink["entityType"]` references the imported type from the collection. Since we didn't import `DocumentLink` directly in the file, add:

```typescript
import type { DocumentLink } from "@honeydew/core";
```

Add this import at the top alongside the other imports.

- [ ] **Step 2: Typecheck + Biome check**

```bash
cd /path/to/repo && bun run typecheck && bun check
```

Fix any issues. Common Biome issue: unused imports. The local `type DocumentLink` and `type DocumentRecord` definitions are still needed — `DocumentRecord` is still a local type (documents aren't in the collection).

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(app\)/documents/_components/document-detail-sheet.tsx
git commit -m "refactor: DocumentDetailSheet use document-links collection, add contractor linking"
```

---

## Task 6: Refactor TaskDetailSheet

**Files:**
- Modify: `apps/web/src/app/(app)/tasks/_components/task-detail-sheet.tsx`

Replace REST link operations with collection hooks. Add a Contractors section. Documents are still fetched via REST (`useQuery`) since the documents list is not in a local collection — only the links themselves move to the collection.

- [ ] **Step 1: Replace the full file**

```typescript
"use client";

import type { DocumentLink, Task } from "@honeydew/core";
import { Badge, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, X } from "lucide-react";
import { AttachCombobox } from "@/components/attach-combobox";
import {
  useContractorLinks,
  useContractors,
  useDb,
  useDocumentLinks,
} from "@/lib/db";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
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
  const { data: allDocLinks, collection: documentLinksCollection } = useDocumentLinks();
  const { data: allContractorLinks, collection: contractorLinksCollection } = useContractorLinks();
  const { data: contractors } = useContractors();

  const { data: allDocs = [] } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
    enabled: open,
  });

  // Document links for this task
  const docLinks = allDocLinks.filter(
    (l) => l.entityType === "task" && l.entityId === task.id,
  );
  const linkedDocIds = new Set(docLinks.map((l) => l.documentId));
  const docComboboxItems = allDocs
    .filter((d) => !linkedDocIds.has(d.id))
    .map((d) => ({ id: d.id, label: d.name }));

  // Contractor links for this task
  const contractorLinks = allContractorLinks.filter(
    (l) => l.entityType === "task" && l.entityId === task.id,
  );
  const linkedContractorIds = new Set(contractorLinks.map((l) => l.contractorId));
  const contractorComboboxItems = contractors
    .filter((c) => !linkedContractorIds.has(c.id))
    .map((c) => ({ id: c.id, label: c.name }));

  function handleAttachDoc(documentId: string) {
    documentLinksCollection.insert({
      id: crypto.randomUUID(),
      documentId,
      entityType: "task",
      entityId: task.id,
      homeId,
      createdAt: new Date(),
    } satisfies DocumentLink);
  }

  function handleUnlinkDoc(linkId: string) {
    documentLinksCollection.delete(linkId);
  }

  function handleAttachContractor(contractorId: string) {
    contractorLinksCollection.insert({
      id: crypto.randomUUID(),
      contractorId,
      entityType: "task",
      entityId: task.id,
      homeId,
      createdAt: new Date(),
    });
  }

  function handleUnlinkContractor(linkId: string) {
    contractorLinksCollection.delete(linkId);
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

            {docLinks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No documents attached.</p>
            ) : (
              <ul className="space-y-1.5">
                {docLinks.map((link) => {
                  const doc = allDocs.find((d) => d.id === link.documentId);
                  if (!doc) return null;
                  return (
                    <li key={link.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{doc.name}</span>
                      <div className="flex shrink-0 items-center gap-1">
                        <a
                          href={`/api/documents/${doc.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-foreground"
                          aria-label="Open document"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleUnlinkDoc(link.id)}
                          className="text-muted-foreground hover:text-destructive transition-colors"
                          aria-label="Remove document"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <AttachCombobox
              items={docComboboxItems}
              onSelect={handleAttachDoc}
              placeholder="Search documents…"
              triggerLabel="Attach document"
            />
          </div>

          <Separator />

          {/* Contractors */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Contractors</h3>

            {contractorLinks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No contractors linked.</p>
            ) : (
              <ul className="space-y-1.5">
                {contractorLinks.map((link) => {
                  const contractor = contractors.find((c) => c.id === link.contractorId);
                  if (!contractor) return null;
                  return (
                    <li key={link.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{contractor.name}</span>
                      <button
                        type="button"
                        onClick={() => handleUnlinkContractor(link.id)}
                        className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                        aria-label="Remove contractor"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <AttachCombobox
              items={contractorComboboxItems}
              onSelect={handleAttachContractor}
              placeholder="Search contractors…"
              triggerLabel="Link contractor"
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

- [ ] **Step 2: Typecheck + Biome check**

```bash
cd /path/to/repo && bun run typecheck && bun check
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(app\)/tasks/_components/task-detail-sheet.tsx
git commit -m "refactor: TaskDetailSheet use collections, add Contractors section"
```

---

## Task 7: Refactor MaintenanceDetailSheet

**Files:**
- Modify: `apps/web/src/app/(app)/maintenance/_components/maintenance-detail-sheet.tsx`

Same pattern as Task 6. Replace REST link ops with collections, add Contractors section.

- [ ] **Step 1: Replace the full file**

```typescript
"use client";

import type { ContractorLink, DocumentLink, MaintenanceItem } from "@honeydew/core";
import { Badge, Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, X } from "lucide-react";
import { AttachCombobox } from "@/components/attach-combobox";
import {
  useContractorLinks,
  useContractors,
  useDb,
  useDocumentLinks,
} from "@/lib/db";
import { formatDueDate, formatIntervalLabel } from "./relative-date";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string | Date;
};

type Props = {
  item: MaintenanceItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function MaintenanceDetailSheet({ item, open, onOpenChange }: Props) {
  const { homeId } = useDb();
  const { data: allDocLinks, collection: documentLinksCollection } = useDocumentLinks();
  const { data: allContractorLinks, collection: contractorLinksCollection } = useContractorLinks();
  const { data: contractors } = useContractors();

  const { data: allDocs = [] } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
    enabled: open,
  });

  // Document links for this maintenance item
  const docLinks = allDocLinks.filter(
    (l) => l.entityType === "maintenance_item" && l.entityId === item.id,
  );
  const linkedDocIds = new Set(docLinks.map((l) => l.documentId));
  const docComboboxItems = allDocs
    .filter((d) => !linkedDocIds.has(d.id))
    .map((d) => ({ id: d.id, label: d.name }));

  // Contractor links for this maintenance item
  const contractorLinks = allContractorLinks.filter(
    (l) => l.entityType === "maintenance_item" && l.entityId === item.id,
  );
  const linkedContractorIds = new Set(contractorLinks.map((l) => l.contractorId));
  const contractorComboboxItems = contractors
    .filter((c) => !linkedContractorIds.has(c.id))
    .map((c) => ({ id: c.id, label: c.name }));

  function handleAttachDoc(documentId: string) {
    documentLinksCollection.insert({
      id: crypto.randomUUID(),
      documentId,
      entityType: "maintenance_item",
      entityId: item.id,
      homeId,
      createdAt: new Date(),
    } satisfies DocumentLink);
  }

  function handleUnlinkDoc(linkId: string) {
    documentLinksCollection.delete(linkId);
  }

  function handleAttachContractor(contractorId: string) {
    contractorLinksCollection.insert({
      id: crypto.randomUUID(),
      contractorId,
      entityType: "maintenance_item",
      entityId: item.id,
      homeId,
      createdAt: new Date(),
    } satisfies ContractorLink);
  }

  function handleUnlinkContractor(linkId: string) {
    contractorLinksCollection.delete(linkId);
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
            {item.nextDueAt && <Badge variant="outline">{dueDateLabel}</Badge>}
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

            {docLinks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No documents attached.</p>
            ) : (
              <ul className="space-y-1.5">
                {docLinks.map((link) => {
                  const doc = allDocs.find((d) => d.id === link.documentId);
                  if (!doc) return null;
                  return (
                    <li key={link.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{doc.name}</span>
                      <div className="flex shrink-0 items-center gap-1">
                        <a
                          href={`/api/documents/${doc.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-foreground"
                          aria-label="Open document"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleUnlinkDoc(link.id)}
                          className="text-muted-foreground hover:text-destructive transition-colors"
                          aria-label="Remove document"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <AttachCombobox
              items={docComboboxItems}
              onSelect={handleAttachDoc}
              placeholder="Search documents…"
              triggerLabel="Attach document"
            />
          </div>

          <Separator />

          {/* Contractors */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Contractors</h3>

            {contractorLinks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No contractors linked.</p>
            ) : (
              <ul className="space-y-1.5">
                {contractorLinks.map((link) => {
                  const contractor = contractors.find((c) => c.id === link.contractorId);
                  if (!contractor) return null;
                  return (
                    <li key={link.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{contractor.name}</span>
                      <button
                        type="button"
                        onClick={() => handleUnlinkContractor(link.id)}
                        className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                        aria-label="Remove contractor"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <AttachCombobox
              items={contractorComboboxItems}
              onSelect={handleAttachContractor}
              placeholder="Search contractors…"
              triggerLabel="Link contractor"
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

- [ ] **Step 2: Typecheck + Biome check**

```bash
cd /path/to/repo && bun run typecheck && bun check
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(app\)/maintenance/_components/maintenance-detail-sheet.tsx
git commit -m "refactor: MaintenanceDetailSheet use collections, add Contractors section"
```

---

## Task 8: Delete old document-links REST routes

**Files:**
- Delete: `apps/web/src/app/api/document-links/route.ts`
- Delete: `apps/web/src/app/api/document-links/[id]/route.ts`

Only do this after Tasks 5, 6, and 7 are committed — all consumers must be updated first.

- [ ] **Step 1: Verify no remaining imports**

```bash
grep -r "document-links" apps/web/src --include="*.ts" --include="*.tsx" | grep -v "api/document-links"
```

Expected: no results (all usages removed in Tasks 5–7).

- [ ] **Step 2: Delete the route files**

```bash
rm apps/web/src/app/api/document-links/route.ts
rm apps/web/src/app/api/document-links/\[id\]/route.ts
```

- [ ] **Step 3: Typecheck**

```bash
cd /path/to/repo && bun run typecheck
```

- [ ] **Step 4: Commit**

```bash
git add -A apps/web/src/app/api/document-links/
git commit -m "remove: delete document-links REST routes (replaced by TanStack DB collection)"
```

---

## Task 9: ContractorRow + AddContractorSheet

**Files:**
- Create: `apps/web/src/app/(app)/contractors/_components/contractor-row.tsx`
- Create: `apps/web/src/app/(app)/contractors/_components/add-contractor-sheet.tsx`

- [ ] **Step 1: Create `contractor-row.tsx`**

```typescript
"use client";

import type { Contractor } from "@honeydew/core";
import { cn } from "@honeydew/ui";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useContractors } from "@/lib/db";

type Props = {
  contractor: Contractor;
  onClick: () => void;
  onDeleted: () => void;
};

export function ContractorRow({ contractor, onClick, onDeleted }: Props) {
  const { collection } = useContractors();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation();
    if (deleting) return;
    if (!confirm(`Remove "${contractor.name}"?`)) return;
    setDeleting(true);
    try {
      const tx = collection.delete(contractor.id);
      await tx.isPersisted.promise;
      onDeleted();
    } finally {
      setDeleting(false);
    }
  }

  const subtext = [contractor.specialty, contractor.company].filter(Boolean).join(" · ");

  const lastService = contractor.lastServiceDate
    ? new Date(contractor.lastServiceDate).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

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
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{contractor.name}</p>
        {subtext && (
          <p className="text-muted-foreground truncate text-xs">{subtext}</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {lastService && (
          <span className="text-muted-foreground text-xs">{lastService}</span>
        )}
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          className="text-muted-foreground hover:text-destructive rounded p-1 opacity-0 transition-colors group-hover:opacity-100"
          aria-label="Delete contractor"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `add-contractor-sheet.tsx`**

```typescript
"use client";

import { Button, Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@honeydew/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useContractors, useDb } from "@/lib/db";

export function AddContractorSheet() {
  const { homeId } = useDb();
  const { collection } = useContractors();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    setSaving(true);
    try {
      const now = new Date();
      const tx = collection.insert({
        id: crypto.randomUUID(),
        homeId,
        name: name.trim(),
        company: company.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        specialty: specialty.trim() || null,
        notes: null,
        lastServiceDate: null,
        createdAt: now,
        updatedAt: now,
      });
      await tx.isPersisted.promise;
      setName("");
      setCompany("");
      setPhone("");
      setEmail("");
      setSpecialty("");
      setOpen(false);
    } catch {
      setError("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button size="sm">
          <Plus className="mr-1.5 h-4 w-4" />
          Add contractor
        </Button>
      </SheetTrigger>

      <SheetContent>
        <SheetHeader>
          <SheetTitle>Add contractor</SheetTitle>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="contractor-name" className="text-sm font-medium">
              Name <span className="text-destructive">*</span>
            </label>
            <input
              id="contractor-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mike's Plumbing"
              className={inputClass}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="contractor-specialty" className="text-sm font-medium">
              Specialty
            </label>
            <input
              id="contractor-specialty"
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="e.g. Plumbing"
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="contractor-company" className="text-sm font-medium">
              Company
            </label>
            <input
              id="contractor-company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g. Mike's Services LLC"
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="contractor-phone" className="text-sm font-medium">
              Phone
            </label>
            <input
              id="contractor-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. (555) 867-5309"
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="contractor-email" className="text-sm font-medium">
              Email
            </label>
            <input
              id="contractor-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. mike@example.com"
              className={inputClass}
            />
          </div>

          {error && <p className="text-destructive text-sm">{error}</p>}

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving || !name.trim()} className="flex-1">
              {saving ? "Saving…" : "Add contractor"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
```

- [ ] **Step 3: Typecheck + Biome + commit**

```bash
cd /path/to/repo && bun run typecheck && bun check
git add apps/web/src/app/\(app\)/contractors/_components/contractor-row.tsx \
  apps/web/src/app/\(app\)/contractors/_components/add-contractor-sheet.tsx
git commit -m "feat: add ContractorRow and AddContractorSheet"
```

---

## Task 10: ContractorDetailSheet

**Files:**
- Create: `apps/web/src/app/(app)/contractors/_components/contractor-detail-sheet.tsx`

This is the main interaction surface for contractors. Inline-editable fields using `EditableField`. Three linked-entity sections: Tasks, Maintenance, Documents. Derived "last linked service" from maintenance completions.

- [ ] **Step 1: Create `contractor-detail-sheet.tsx`**

```typescript
"use client";

import type { Contractor, ContractorLink, DocumentLink } from "@honeydew/core";
import { Separator, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Trash2, X } from "lucide-react";
import { AttachCombobox } from "@/components/attach-combobox";
import { EditableField } from "@/components/editable-field";
import {
  useContractorLinks,
  useContractors,
  useDb,
  useDocumentLinks,
  useMaintenanceItems,
  useTasks,
} from "@/lib/db";

type DocumentRecord = {
  id: string;
  name: string;
  mimeType: string;
  createdAt: string | Date;
};

type Props = {
  contractor: Contractor;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
};

export function ContractorDetailSheet({
  contractor,
  open,
  onOpenChange,
  onDeleted,
}: Props) {
  const { homeId } = useDb();
  const { collection: contractorsCollection } = useContractors();
  const { data: tasks } = useTasks();
  const { data: maintenanceItems } = useMaintenanceItems();
  const { data: allDocLinks, collection: documentLinksCollection } = useDocumentLinks();
  const { data: allContractorLinks, collection: contractorLinksCollection } =
    useContractorLinks();

  const { data: allDocs = [] } = useQuery<DocumentRecord[]>({
    queryKey: ["documents", homeId],
    queryFn: async () => {
      const res = await fetch(`/api/documents?homeId=${homeId}`);
      if (!res.ok) throw new Error("Failed to load documents");
      return res.json();
    },
    enabled: open,
  });

  // Contractor's task + maintenance links
  const contractorLinks = allContractorLinks.filter(
    (l) => l.contractorId === contractor.id,
  );
  const linkedTaskLinks = contractorLinks.filter((l) => l.entityType === "task");
  const linkedMaintenanceLinks = contractorLinks.filter(
    (l) => l.entityType === "maintenance_item",
  );
  const linkedTaskIds = new Set(linkedTaskLinks.map((l) => l.entityId));
  const linkedMaintenanceIds = new Set(linkedMaintenanceLinks.map((l) => l.entityId));

  // Document links for this contractor (via document_links table)
  const docLinks = allDocLinks.filter(
    (l) => l.entityType === "contractor" && l.entityId === contractor.id,
  );
  const linkedDocIds = new Set(docLinks.map((l) => l.documentId));

  // Combobox items
  const taskComboboxItems = tasks
    .filter((t) => !linkedTaskIds.has(t.id))
    .map((t) => ({ id: t.id, label: t.title }));
  const maintenanceComboboxItems = maintenanceItems
    .filter((m) => !linkedMaintenanceIds.has(m.id))
    .map((m) => ({ id: m.id, label: m.title }));
  const docComboboxItems = allDocs
    .filter((d) => !linkedDocIds.has(d.id))
    .map((d) => ({ id: d.id, label: d.name }));

  // Derived: most recent linked maintenance completion
  const linkedMaintenanceWithCompletion = linkedMaintenanceLinks
    .map((l) => maintenanceItems.find((m) => m.id === l.entityId))
    .filter((m): m is NonNullable<typeof m> => m !== undefined && m.lastCompletedAt !== null);
  const lastLinkedService =
    linkedMaintenanceWithCompletion.length > 0
      ? linkedMaintenanceWithCompletion
          .map((m) => m.lastCompletedAt as Date)
          .sort((a, b) => b.getTime() - a.getTime())[0]
      : null;

  // Field save handler — updates one field at a time
  function saveField(field: keyof Contractor, value: string) {
    const now = new Date();
    contractorsCollection.update(contractor.id, (draft) => {
      (draft as Record<string, unknown>)[field] =
        value.trim() || null;
      draft.updatedAt = now;
    });
  }

  function saveDateField(value: string) {
    const now = new Date();
    contractorsCollection.update(contractor.id, (draft) => {
      draft.lastServiceDate = value ? new Date(value) : null;
      draft.updatedAt = now;
    });
  }

  // Link/unlink handlers
  function handleLinkTask(taskId: string) {
    contractorLinksCollection.insert({
      id: crypto.randomUUID(),
      contractorId: contractor.id,
      entityType: "task",
      entityId: taskId,
      homeId,
      createdAt: new Date(),
    } satisfies ContractorLink);
  }

  function handleLinkMaintenance(maintenanceId: string) {
    contractorLinksCollection.insert({
      id: crypto.randomUUID(),
      contractorId: contractor.id,
      entityType: "maintenance_item",
      entityId: maintenanceId,
      homeId,
      createdAt: new Date(),
    } satisfies ContractorLink);
  }

  function handleLinkDoc(documentId: string) {
    documentLinksCollection.insert({
      id: crypto.randomUUID(),
      documentId,
      entityType: "contractor",
      entityId: contractor.id,
      homeId,
      createdAt: new Date(),
    } satisfies DocumentLink);
  }

  function handleUnlink(collection: "contractor" | "document", linkId: string) {
    if (collection === "contractor") {
      contractorLinksCollection.delete(linkId);
    } else {
      documentLinksCollection.delete(linkId);
    }
  }

  async function handleDelete() {
    if (!confirm(`Remove "${contractor.name}"?`)) return;
    const tx = contractorsCollection.delete(contractor.id);
    await tx.isPersisted.promise;
    onDeleted();
    onOpenChange(false);
  }

  const lastServiceDateValue = contractor.lastServiceDate
    ? new Date(contractor.lastServiceDate).toISOString().split("T")[0]
    : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="pr-6">{contractor.name}</SheetTitle>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Inline-editable fields */}
          <div className="space-y-2">
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Name</span>
              <EditableField
                value={contractor.name}
                onSave={(v) => saveField("name", v)}
                placeholder="Name"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Specialty</span>
              <EditableField
                value={contractor.specialty}
                onSave={(v) => saveField("specialty", v)}
                placeholder="e.g. Plumbing"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Company</span>
              <EditableField
                value={contractor.company}
                onSave={(v) => saveField("company", v)}
                placeholder="Company name"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Phone</span>
              <EditableField
                value={contractor.phone}
                onSave={(v) => saveField("phone", v)}
                placeholder="Phone number"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Email</span>
              <EditableField
                value={contractor.email}
                onSave={(v) => saveField("email", v)}
                placeholder="Email address"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-start gap-2 text-sm">
              <span className="text-muted-foreground pt-1">Notes</span>
              <EditableField
                value={contractor.notes}
                onSave={(v) => saveField("notes", v)}
                placeholder="Notes"
                type="textarea"
              />
            </div>
            <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
              <span className="text-muted-foreground">Last service</span>
              <EditableField
                value={lastServiceDateValue}
                onSave={saveDateField}
                placeholder="Set date"
                type="date"
              />
            </div>
            {lastLinkedService && (
              <div className="grid grid-cols-[80px_1fr] items-center gap-2 text-sm">
                <span className="text-muted-foreground">Last linked</span>
                <span className="text-muted-foreground px-2 py-1 text-sm">
                  {lastLinkedService.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </div>
            )}
          </div>

          <Separator />

          {/* Tasks */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Tasks</h3>
            {linkedTaskLinks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No tasks linked.</p>
            ) : (
              <ul className="space-y-1.5">
                {linkedTaskLinks.map((link) => {
                  const task = tasks.find((t) => t.id === link.entityId);
                  if (!task) return null;
                  return (
                    <li key={link.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{task.title}</span>
                      <button
                        type="button"
                        onClick={() => handleUnlink("contractor", link.id)}
                        className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                        aria-label="Remove task"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <AttachCombobox
              items={taskComboboxItems}
              onSelect={handleLinkTask}
              placeholder="Search tasks…"
              triggerLabel="Link task"
            />
          </div>

          <Separator />

          {/* Maintenance */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Maintenance</h3>
            {linkedMaintenanceLinks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No maintenance items linked.</p>
            ) : (
              <ul className="space-y-1.5">
                {linkedMaintenanceLinks.map((link) => {
                  const item = maintenanceItems.find((m) => m.id === link.entityId);
                  if (!item) return null;
                  return (
                    <li key={link.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{item.title}</span>
                      <button
                        type="button"
                        onClick={() => handleUnlink("contractor", link.id)}
                        className="text-muted-foreground hover:text-destructive shrink-0 transition-colors"
                        aria-label="Remove maintenance item"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <AttachCombobox
              items={maintenanceComboboxItems}
              onSelect={handleLinkMaintenance}
              placeholder="Search maintenance items…"
              triggerLabel="Link maintenance item"
            />
          </div>

          <Separator />

          {/* Documents */}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Documents</h3>
            {docLinks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No documents attached.</p>
            ) : (
              <ul className="space-y-1.5">
                {docLinks.map((link) => {
                  const doc = allDocs.find((d) => d.id === link.documentId);
                  if (!doc) return null;
                  return (
                    <li key={link.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{doc.name}</span>
                      <div className="flex shrink-0 items-center gap-1">
                        <a
                          href={`/api/documents/${doc.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-foreground"
                          aria-label="Open document"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleUnlink("document", link.id)}
                          className="text-muted-foreground hover:text-destructive transition-colors"
                          aria-label="Remove document"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <AttachCombobox
              items={docComboboxItems}
              onSelect={handleLinkDoc}
              placeholder="Search documents…"
              triggerLabel="Attach document"
            />
          </div>

          <Separator />

          {/* Delete */}
          <button
            type="button"
            onClick={handleDelete}
            className="text-destructive hover:text-destructive/80 flex items-center gap-1.5 text-sm transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            Delete contractor
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
```

- [ ] **Step 2: Typecheck + Biome + commit**

```bash
cd /path/to/repo && bun run typecheck && bun check
git add apps/web/src/app/\(app\)/contractors/_components/contractor-detail-sheet.tsx
git commit -m "feat: add ContractorDetailSheet with inline editing and entity linking"
```

---

## Task 11: Contractors page

**Files:**
- Modify: `apps/web/src/app/(app)/contractors/page.tsx`

Replace the placeholder with the full page using `useContractors()`. Same structure as the documents page: header with Add button, loading skeleton, empty state, scrollable list.

- [ ] **Step 1: Replace the full file**

```typescript
"use client";

import type { Contractor } from "@honeydew/core";
import { Separator } from "@honeydew/ui";
import { Users } from "lucide-react";
import { useState } from "react";
import { useContractors } from "@/lib/db";
import { AddContractorSheet } from "./_components/add-contractor-sheet";
import { ContractorDetailSheet } from "./_components/contractor-detail-sheet";
import { ContractorRow } from "./_components/contractor-row";

export default function ContractorsPage() {
  const { data: contractors } = useContractors();
  const [selected, setSelected] = useState<Contractor | null>(null);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Contractors</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Service providers for your home.
          </p>
        </div>
        <AddContractorSheet />
      </div>

      {contractors.length === 0 ? (
        <div className="border rounded-lg px-6 py-12 text-center">
          <Users className="text-muted-foreground mx-auto mb-3 h-8 w-8" />
          <p className="text-sm font-medium">No contractors yet</p>
          <p className="text-muted-foreground mt-1 text-xs">
            Add a contractor above to get started.
          </p>
        </div>
      ) : (
        <div className="bg-card border rounded-lg px-4">
          {contractors.map((contractor, i) => (
            <div key={contractor.id}>
              {i > 0 && <Separator />}
              <ContractorRow
                contractor={contractor}
                onClick={() => setSelected(contractor)}
                onDeleted={() => {
                  if (selected?.id === contractor.id) setSelected(null);
                }}
              />
            </div>
          ))}
        </div>
      )}

      {selected && (
        <ContractorDetailSheet
          contractor={selected}
          open={!!selected}
          onOpenChange={(o) => {
            if (!o) setSelected(null);
          }}
          onDeleted={() => setSelected(null)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Typecheck + Biome + commit**

```bash
cd /path/to/repo && bun run typecheck && bun check
git add apps/web/src/app/\(app\)/contractors/page.tsx
git commit -m "feat: implement contractors page with list and detail sheet"
```

---

## Self-Review Checklist

**Spec coverage:**
- ✅ `contractors` table schema + migration — Task 2
- ✅ `contractor_links` table schema + migration — Task 2
- ✅ `document_links` refactored to TanStack DB collection — Tasks 3, 5, 6, 7, 8
- ✅ `contractors` TanStack DB collection — Task 3
- ✅ `contractor_links` TanStack DB collection — Task 3
- ✅ `Contractor`, `DocumentLink`, `ContractorLink` types — Task 1
- ✅ `useContractors`, `useDocumentLinks`, `useContractorLinks` hooks — Task 3
- ✅ `EditableField` shared component — Task 4
- ✅ `DocumentDetailSheet` uses collection, adds contractor linking — Task 5
- ✅ `TaskDetailSheet` uses collection, adds Contractors section — Task 6
- ✅ `MaintenanceDetailSheet` uses collection, adds Contractors section — Task 7
- ✅ Old REST routes deleted — Task 8
- ✅ `ContractorRow` with delete — Task 9
- ✅ `AddContractorSheet` — Task 9
- ✅ `ContractorDetailSheet` with inline editing + all three linked-entity sections — Task 10
- ✅ `ContractorDetailSheet` derived "last linked service" — Task 10
- ✅ Contractors page — Task 11
- ✅ Contractor delete from page (row) and from detail sheet — Tasks 9, 10

**Type consistency:**
- `Contractor` defined in Task 1, used by collections (Task 3), ContractorRow/AddContractorSheet (Task 9), ContractorDetailSheet (Task 10), page (Task 11)
- `DocumentLink["entityType"]` includes `"contractor"` — used in DocumentDetailSheet (Task 5) for the composite ID split
- `ContractorLink` defined in Task 1, used in collection (Task 3), detail sheets (Tasks 6, 7, 10)
- `contractorLinksCollection.insert(...)` always includes `entityType: "task" | "maintenance_item"` — never `"contractor"` (contractor ↔ document goes through `document_links`)
- `documentLinksCollection.insert(...)` may have `entityType: "contractor"` — handled in DocumentDetailSheet and ContractorDetailSheet
