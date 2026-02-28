# Honeydew MVP Foundation Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Lay the complete infrastructure foundation for Honeydew — database, auth, file storage, email, route structure — before any feature work begins.

**Architecture:** Next.js 16 Server Actions with Neon Postgres + Drizzle ORM for data, Better Auth for sessions (email/password, magic link, passkeys), Cloudflare R2 for file uploads, and Resend for email. Feature code lives in `src/features/<domain>/`, shared UI in `src/components/ui/`, DB schema in `src/db/schema/`.

**Tech Stack:** Next.js 16, Drizzle ORM, @neondatabase/serverless, better-auth, @aws-sdk/client-s3, resend, zod

---

### Task 1: Install dependencies

**Files:**
- Modify: `package.json` (via bun add)

**Step 1: Install runtime dependencies**

```bash
bun add better-auth drizzle-orm @neondatabase/serverless @aws-sdk/client-s3 @aws-sdk/s3-request-presigner resend zod
```

**Step 2: Install dev dependencies**

```bash
bun add -d drizzle-kit dotenv
```

**Step 3: Verify**

```bash
bun run build
```

Expected: Build succeeds (no new code yet, just package additions).

**Step 4: Commit**

```bash
git add package.json bun.lock
git commit -m "chore: install foundation dependencies"
```

---

### Task 2: Create environment variable template

**Files:**
- Create: `.env.local` (gitignored — just for local dev, fill in real values)
- Create: `.env.example` (committed — documents required vars)

**Step 1: Create `.env.example`**

```bash
# Database
DATABASE_URL=postgresql://user:password@host/dbname

# Better Auth
BETTER_AUTH_SECRET=change-me-to-a-random-32-char-string
BETTER_AUTH_URL=http://localhost:3000

# Cloudflare R2
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=honeydew-documents
R2_PUBLIC_URL=

# Resend
RESEND_API_KEY=
RESEND_FROM_EMAIL=hello@yourdomain.com
```

**Step 2: Copy to `.env.local` and fill in your real `DATABASE_URL` and `BETTER_AUTH_SECRET`**

```bash
cp .env.example .env.local
```

Generate a secret:
```bash
openssl rand -base64 32
```

**Step 3: Verify `.env.local` is gitignored**

Check `.gitignore` — it should already contain `.env.local`. If not, add it.

**Step 4: Commit**

```bash
git add .env.example
git commit -m "chore: add environment variable template"
```

---

### Task 3: Drizzle config and database client

**Files:**
- Create: `drizzle.config.ts`
- Create: `src/db/index.ts`

**Step 1: Create `drizzle.config.ts`** (at project root)

```ts
import { defineConfig } from "drizzle-kit"
import { config } from "dotenv"

config({ path: ".env.local" })

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
})
```

**Step 2: Create `src/db/index.ts`**

```ts
import { drizzle } from "drizzle-orm/neon-http"
import { neon } from "@neondatabase/serverless"
import * as schema from "./schema"

const sql = neon(process.env.DATABASE_URL!)

export const db = drizzle(sql, { schema })
```

**Step 3: Verify TypeScript compiles**

```bash
bun run build
```

Expected: Build succeeds. (Schema import will fail until Task 9 creates the index — skip build until then, or create an empty `src/db/schema/index.ts` placeholder now.)

Create placeholder:
```ts
// src/db/schema/index.ts
// populated in Tasks 4-9
export {}
```

**Step 4: Commit**

```bash
git add drizzle.config.ts src/db/index.ts src/db/schema/index.ts
git commit -m "chore: add Drizzle config and DB client"
```

---

### Task 4: Schema — homes and home_members

**Files:**
- Create: `src/db/schema/homes.ts`

**Step 1: Create `src/db/schema/homes.ts`**

```ts
import { pgTable, uuid, text, timestamp, primaryKey } from "drizzle-orm/pg-core"

export const homes = pgTable("homes", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  address: text("address"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

export const homeMembers = pgTable(
  "home_members",
  {
    homeId: uuid("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(), // references Better Auth users.id
    role: text("role", { enum: ["owner", "member", "guest"] })
      .notNull()
      .default("member"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.homeId, t.userId] })]
)
```

**Step 2: Commit**

```bash
git add src/db/schema/homes.ts
git commit -m "feat(db): add homes and home_members schema"
```

---

### Task 5: Schema — tasks, task_tags, task_tag_map

**Files:**
- Create: `src/db/schema/tasks.ts`

**Step 1: Create `src/db/schema/tasks.ts`**

```ts
import { pgTable, uuid, text, timestamp, primaryKey } from "drizzle-orm/pg-core"
import { homes } from "./homes"

export const tasks = pgTable("tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  assigneeId: text("assignee_id"), // nullable — references Better Auth users.id
  title: text("title").notNull(),
  description: text("description"),
  status: text("status", {
    enum: ["todo", "in_progress", "waiting", "done"],
  })
    .notNull()
    .default("todo"),
  priority: text("priority", {
    enum: ["none", "low", "medium", "high"],
  })
    .notNull()
    .default("none"),
  dueDate: timestamp("due_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})

export const taskTags = pgTable("task_tags", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  color: text("color").notNull().default("#6b7280"),
})

export const taskTagMap = pgTable(
  "task_tag_map",
  {
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => taskTags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.taskId, t.tagId] })]
)
```

**Step 2: Commit**

```bash
git add src/db/schema/tasks.ts
git commit -m "feat(db): add tasks, task_tags, task_tag_map schema"
```

---

### Task 6: Schema — maintenance_items

**Files:**
- Create: `src/db/schema/maintenance.ts`

**Step 1: Create `src/db/schema/maintenance.ts`**

```ts
import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core"
import { homes } from "./homes"

export const maintenanceItems = pgTable("maintenance_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  assigneeId: text("assignee_id"), // nullable — references Better Auth users.id
  title: text("title").notNull(),
  description: text("description"),
  intervalType: text("interval_type", {
    enum: ["days", "months", "seasonal"],
  }).notNull(),
  intervalValue: integer("interval_value"), // null when intervalType is "seasonal"
  season: text("season", {
    enum: ["spring", "summer", "fall", "winter"],
  }), // null when intervalType is not "seasonal"
  lastCompletedAt: timestamp("last_completed_at"),
  nextDueAt: timestamp("next_due_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})
```

**Step 2: Commit**

```bash
git add src/db/schema/maintenance.ts
git commit -m "feat(db): add maintenance_items schema"
```

---

### Task 7: Schema — documents

**Files:**
- Create: `src/db/schema/documents.ts`

**Step 1: Create `src/db/schema/documents.ts`**

```ts
import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core"
import { homes } from "./homes"

export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  fileUrl: text("file_url").notNull(),
  fileSize: integer("file_size"), // bytes
  mimeType: text("mime_type"),
  category: text("category", {
    enum: ["warranty", "manual", "receipt", "permit", "other"],
  })
    .notNull()
    .default("other"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})
```

**Step 2: Commit**

```bash
git add src/db/schema/documents.ts
git commit -m "feat(db): add documents schema"
```

---

### Task 8: Schema — contractors

**Files:**
- Create: `src/db/schema/contractors.ts`

**Step 1: Create `src/db/schema/contractors.ts`**

```ts
import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core"
import { homes } from "./homes"

export const contractors = pgTable("contractors", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  company: text("company"),
  phone: text("phone"),
  email: text("email"),
  specialty: text("specialty"),
  notes: text("notes"),
  lastServiceDate: timestamp("last_service_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})
```

**Step 2: Commit**

```bash
git add src/db/schema/contractors.ts
git commit -m "feat(db): add contractors schema"
```

---

### Task 9: Schema — entity link tables and schema index

**Files:**
- Create: `src/db/schema/links.ts`
- Modify: `src/db/schema/index.ts`

**Step 1: Create `src/db/schema/links.ts`**

```ts
import { pgTable, uuid, primaryKey } from "drizzle-orm/pg-core"
import { tasks } from "./tasks"
import { documents } from "./documents"
import { contractors } from "./contractors"
import { maintenanceItems } from "./maintenance"

export const taskDocuments = pgTable(
  "task_documents",
  {
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.taskId, t.documentId] })]
)

export const taskContractors = pgTable(
  "task_contractors",
  {
    taskId: uuid("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    contractorId: uuid("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.taskId, t.contractorId] })]
)

export const maintenanceDocuments = pgTable(
  "maintenance_documents",
  {
    maintenanceItemId: uuid("maintenance_item_id")
      .notNull()
      .references(() => maintenanceItems.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.maintenanceItemId, t.documentId] })]
)

export const maintenanceContractors = pgTable(
  "maintenance_contractors",
  {
    maintenanceItemId: uuid("maintenance_item_id")
      .notNull()
      .references(() => maintenanceItems.id, { onDelete: "cascade" }),
    contractorId: uuid("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.maintenanceItemId, t.contractorId] })]
)

export const contractorDocuments = pgTable(
  "contractor_documents",
  {
    contractorId: uuid("contractor_id")
      .notNull()
      .references(() => contractors.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.contractorId, t.documentId] })]
)
```

**Step 2: Replace `src/db/schema/index.ts` with full exports**

```ts
export * from "./homes"
export * from "./tasks"
export * from "./maintenance"
export * from "./documents"
export * from "./contractors"
export * from "./links"
```

**Step 3: Verify TypeScript**

```bash
bun run build
```

Expected: Build succeeds with no type errors.

**Step 4: Commit**

```bash
git add src/db/schema/links.ts src/db/schema/index.ts
git commit -m "feat(db): add entity link tables and schema index"
```

---

### Task 10: Generate and run initial migration

**Files:**
- Create: `src/db/migrations/` (auto-generated by drizzle-kit)

**Step 1: Generate migration SQL**

```bash
bun drizzle-kit generate
```

Expected: Creates `src/db/migrations/0000_<name>.sql` with all CREATE TABLE statements.

**Step 2: Inspect the generated SQL**

```bash
cat src/db/migrations/0000_*.sql
```

Verify all expected tables are present: `homes`, `home_members`, `tasks`, `task_tags`, `task_tag_map`, `maintenance_items`, `documents`, `contractors`, `task_documents`, `task_contractors`, `maintenance_documents`, `maintenance_contractors`, `contractor_documents`.

**Step 3: Push migration to your Neon database**

```bash
bun drizzle-kit migrate
```

Expected: "All migrations applied successfully."

**Step 4: Commit**

```bash
git add src/db/migrations/
git commit -m "feat(db): initial schema migration"
```

---

### Task 11: Set up Better Auth

**Files:**
- Create: `src/lib/auth.ts`
- Create: `src/lib/auth-client.ts`

**Step 1: Create `src/lib/auth.ts`** (server-only)

```ts
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { passkey } from "better-auth/plugins/passkey"
import { magicLink } from "better-auth/plugins/magic-link"
import { db } from "@/db"
import { resend } from "@/lib/email"

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
  }),
  emailAndPassword: {
    enabled: true,
  },
  plugins: [
    passkey(),
    magicLink({
      sendMagicLink: async ({ email, url }) => {
        await resend.emails.send({
          from: process.env.RESEND_FROM_EMAIL!,
          to: email,
          subject: "Sign in to Honeydew",
          html: `<p>Click <a href="${url}">here</a> to sign in. Link expires in 10 minutes.</p>`,
        })
      },
    }),
  ],
  trustedOrigins: [process.env.BETTER_AUTH_URL!],
})
```

Note: `src/lib/email.ts` is created in Task 16. If building before that task, add a placeholder import.

**Step 2: Create `src/lib/auth-client.ts`** (client-safe)

```ts
import { createAuthClient } from "better-auth/react"
import { passkeyClient } from "better-auth/client/plugins"
import { magicLinkClient } from "better-auth/client/plugins"

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  plugins: [passkeyClient(), magicLinkClient()],
})
```

**Step 3: Add `NEXT_PUBLIC_APP_URL` to `.env.example` and `.env.local`**

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

**Step 4: Commit**

```bash
git add src/lib/auth.ts src/lib/auth-client.ts .env.example
git commit -m "feat(auth): set up Better Auth with email, magic link, and passkeys"
```

---

### Task 12: Better Auth API route

**Files:**
- Create: `src/app/api/auth/[...all]/route.ts`

**Step 1: Create the catch-all auth route**

```ts
import { auth } from "@/lib/auth"
import { toNextJsHandler } from "better-auth/next-js"

export const { GET, POST } = toNextJsHandler(auth)
```

**Step 2: Verify build**

```bash
bun run build
```

Expected: Builds successfully. (The auth DB tables — `user`, `session`, `account`, `verification` — will be auto-created by Better Auth on first run against Neon.)

**Step 3: Commit**

```bash
git add src/app/api/auth/
git commit -m "feat(auth): add Better Auth API route handler"
```

---

### Task 13: requireAuth helper

**Files:**
- Create: `src/lib/require-auth.ts`

**Step 1: Create `src/lib/require-auth.ts`**

This helper is used at the top of every server action and server component in the `(app)` route group. It returns the current user and their homeId, or redirects.

```ts
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { eq } from "drizzle-orm"
import { auth } from "@/lib/auth"
import { db } from "@/db"
import { homeMembers } from "@/db/schema"

export async function requireAuth() {
  const session = await auth.api.getSession({
    headers: await headers(),
  })

  if (!session) {
    redirect("/login")
  }

  const member = await db.query.homeMembers.findFirst({
    where: eq(homeMembers.userId, session.user.id),
  })

  if (!member) {
    redirect("/onboarding")
  }

  return {
    user: session.user,
    homeId: member.homeId,
    role: member.role,
  }
}
```

**Step 2: Verify build**

```bash
bun run build
```

Expected: Builds successfully.

**Step 3: Commit**

```bash
git add src/lib/require-auth.ts
git commit -m "feat(auth): add requireAuth helper for server actions"
```

---

### Task 14: Middleware — protect app routes

**Files:**
- Create: `middleware.ts` (at project root, alongside `next.config.ts`)

**Step 1: Create `middleware.ts`**

```ts
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { auth } from "@/lib/auth"

export async function middleware(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: request.headers,
  })

  if (!session) {
    const loginUrl = new URL("/login", request.url)
    loginUrl.searchParams.set("callbackUrl", request.nextUrl.pathname)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/tasks/:path*",
    "/maintenance/:path*",
    "/documents/:path*",
    "/contractors/:path*",
    "/settings/:path*",
    "/onboarding/:path*",
  ],
}
```

**Step 2: Verify build**

```bash
bun run build
```

Expected: Builds successfully.

**Step 3: Commit**

```bash
git add middleware.ts
git commit -m "feat(auth): add middleware to protect app routes"
```

---

### Task 15: Route group layouts

**Files:**
- Create: `src/app/(marketing)/layout.tsx`
- Create: `src/app/(auth)/layout.tsx`
- Create: `src/app/(app)/layout.tsx`
- Create: `src/app/(app)/dashboard/page.tsx` (placeholder)

**Step 1: Create `src/app/(marketing)/layout.tsx`**

```tsx
export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col">
      {/* TODO: public nav */}
      <main className="flex-1">{children}</main>
      {/* TODO: footer */}
    </div>
  )
}
```

**Step 2: Create `src/app/(auth)/layout.tsx`**

```tsx
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40">
      <div className="w-full max-w-sm">{children}</div>
    </div>
  )
}
```

**Step 3: Create `src/app/(app)/layout.tsx`**

```tsx
export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen">
      {/* TODO: sidebar nav */}
      <main className="flex-1 p-6">{children}</main>
    </div>
  )
}
```

**Step 4: Create placeholder dashboard page `src/app/(app)/dashboard/page.tsx`**

```tsx
export default function DashboardPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="text-muted-foreground mt-1">Welcome to Honeydew.</p>
    </div>
  )
}
```

**Step 5: Verify build**

```bash
bun run build
```

Expected: Builds successfully. Navigate to `/dashboard` in dev — middleware should redirect to `/login` (which 404s for now, that's fine).

**Step 6: Commit**

```bash
git add src/app/\(marketing\)/ src/app/\(auth\)/ src/app/\(app\)/
git commit -m "feat: add route group layouts (marketing, auth, app)"
```

---

### Task 16: Cloudflare R2 client

**Files:**
- Create: `src/lib/r2.ts`

**Step 1: Create `src/lib/r2.ts`**

```ts
import { S3Client } from "@aws-sdk/client-s3"

export const r2 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
})

export const R2_BUCKET = process.env.R2_BUCKET_NAME!
```

**Step 2: Verify build**

```bash
bun run build
```

Expected: Builds successfully.

**Step 3: Commit**

```bash
git add src/lib/r2.ts
git commit -m "feat: add Cloudflare R2 client"
```

---

### Task 17: Resend email client

**Files:**
- Create: `src/lib/email.ts`

**Step 1: Create `src/lib/email.ts`**

```ts
import { Resend } from "resend"

export const resend = new Resend(process.env.RESEND_API_KEY)
```

**Step 2: Verify build**

```bash
bun run build
```

Expected: Builds successfully.

**Step 3: Commit**

```bash
git add src/lib/email.ts
git commit -m "feat: add Resend email client"
```

---

### Task 18: Update CLAUDE.md

**Files:**
- Modify: `CLAUDE.md`

**Step 1: Add a `db:generate` and `db:migrate` script to `package.json`**

In `package.json`, add to `scripts`:
```json
"db:generate": "drizzle-kit generate",
"db:migrate": "drizzle-kit migrate",
"db:studio": "drizzle-kit studio"
```

**Step 2: Update `CLAUDE.md`**

Add to the Commands section:
```bash
bun db:generate   # Generate SQL migration from schema changes
bun db:migrate    # Apply pending migrations to Neon
bun db:studio     # Open Drizzle Studio (local DB browser)
```

Update the Architecture section to reflect the new structure:
- `src/db/schema/` — Drizzle schema files, one per domain
- `src/db/migrations/` — auto-generated SQL migrations
- `src/lib/auth.ts` — Better Auth server config
- `src/lib/auth-client.ts` — Better Auth client (for use in Client Components)
- `src/lib/require-auth.ts` — `requireAuth()` helper, call at the top of every server action
- `src/lib/r2.ts` — Cloudflare R2 S3 client
- `src/lib/email.ts` — Resend client
- `src/features/<domain>/` — feature modules (actions.ts, components/, types.ts)

Note that Better Auth auto-creates `user`, `session`, `account`, `verification` tables in Neon on first run — these are NOT in the Drizzle schema files.

**Step 3: Commit**

```bash
git add CLAUDE.md package.json
git commit -m "docs: update CLAUDE.md for MVP foundation"
```
