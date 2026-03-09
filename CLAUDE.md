# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun dev          # Start development server at localhost:3000
bun build        # Production build
bun lint         # Run ESLint

bun db:generate  # Generate Drizzle migrations from schema changes
bun db:migrate   # Apply pending migrations to Neon database
bun db:studio    # Open Drizzle Studio (visual DB browser)
```

No test suite is configured yet.

## Architecture

**Honeydew** is a SaaS home management platform. The **home** (not the user) is the primary organizing entity — all data is scoped to a home, and users belong to homes via `home_members`.

Built with Next.js 16, React 19, TypeScript, Tailwind CSS v4, shadcn/ui (`radix-mira` style).

### Path alias

`@/*` maps to `src/`

### Route groups

- `src/app/(marketing)/` — Public marketing pages
- `src/app/(auth)/` — Login, register, magic link pages
- `src/app/(app)/` — Authenticated app (dashboard, tasks, maintenance, documents, contractors, settings)

All routes under `/dashboard`, `/tasks`, `/maintenance`, `/documents`, `/contractors`, `/settings`, `/onboarding` are protected by `middleware.ts`.

### Feature structure

Business logic lives in `src/features/<domain>/` (server actions, queries, types per domain).

### Database

- **Drizzle ORM** with `@neondatabase/serverless` (WebSockets driver)
- Schema files: `src/db/schema/` — one file per domain, exported from `src/db/schema/index.ts`
- Migrations: `src/db/migrations/`
- DB client: `src/db/index.ts`
- **Better Auth** manages its own tables (`user`, `session`, `account`, `verification`) — do NOT add these to Drizzle schema files

### Auth

Better Auth (`src/lib/auth.ts`) with email/password and magic link. Client-side: `src/lib/auth-client.ts`.

Every server action that needs authentication calls `requireAuth()` from `src/lib/require-auth.ts`, which returns `{ user, homeId, role }` or redirects.

### Key libraries

- **`src/lib/r2.ts`** — Cloudflare R2 client (`getUploadUrl`, `getDownloadUrl`, `deleteObject`)
- **`src/lib/email.ts`** — Resend client (`resend` export)
- **`src/lib/require-auth.ts`** — Auth + home-scoping guard for server actions

### UI stack

- **`radix-ui`** + **`@base-ui/react`** (Combobox) — two Radix-family libraries
- **`class-variance-authority`** for component variants
- **`lucide-react`** for icons — use `data-icon="inline-start"` / `data-icon="inline-end"` on SVGs inside buttons
- **Tailwind v4** — configured via `@import "tailwindcss"` in globals.css; no `tailwind.config` file; theme tokens in `globals.css` using `@theme inline`

### Adding shadcn components

```bash
bunx shadcn add <component>
```

Components land in `src/components/ui/` with `radix-mira` style.

### Environment variables

See `.env.example` for all required vars: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, R2 vars (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`), `RESEND_API_KEY`, `RESEND_FROM_EMAIL`.
