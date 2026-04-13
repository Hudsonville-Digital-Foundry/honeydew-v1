# CLAUDE.md

This file provides guidance to Claude Code when working with this repository.

## Commands

```bash
# From repo root (via Turborepo)
bun dev              # Start all dev servers
bun build            # Production build all apps
bun lint             # Lint all packages (Biome)
bun check            # Biome check (lint + format)
bun check:fix        # Biome auto-fix
bun typecheck        # TypeScript check all packages

# From packages/db
bun db:generate      # Generate Drizzle migrations from schema changes
bun db:migrate       # Apply pending migrations

# From apps/sync-engine
bun dev              # Start Wrangler dev server (Workers + DO)
bun deploy           # Deploy to Cloudflare Workers

# From apps/web
bun dev              # Start Next.js dev server
bun preview          # Build + preview on Workers locally
bun deploy           # Build + deploy to Cloudflare Workers via OpenNext
```

No test suite is configured yet.

## Architecture

**Honeydew** is an offline-first home management platform. The **home** (not the user) is the primary organizing entity — all data is scoped to a home, and users belong to homes via `home_members`.

### Monorepo structure (Turborepo + Bun workspaces)

```
apps/
  web/               # Next.js — marketing site + authenticated dashboard
  sync-engine/       # Hono on Cloudflare Workers — sync API + Durable Objects

packages/
  core/              # Shared types, enums, domain logic, scheduling utils
  db/                # Drizzle ORM (SQLite/D1) schema + migrations
  ui/                # Shared React components, shadcn/ui, Tailwind theme
  sync-client/       # Client-side sync protocol (used by web, future native apps)
  tsconfig/          # Shared TypeScript configurations
```

### Key technology choices

- **Turborepo** for monorepo task orchestration
- **Bun** as package manager
- **Biome** for linting + formatting (replaces ESLint/Prettier)
- **TanStack Query** for data fetching/caching in the web app
- **TanStack Store** for client-side state management
- **Drizzle ORM** with SQLite dialect (targeting Cloudflare D1)
- **Hono** on Cloudflare Workers for the sync engine API
- **Cloudflare Durable Objects** for per-home sync state + conflict resolution
- **OpenNext** for deploying Next.js to Cloudflare Workers
- **shadcn/ui** with `new-york` style, components live in `packages/ui/`
- **Tailwind CSS v4** — configured via `@import "tailwindcss"` in globals.css

### Path aliases

- `@/*` maps to `./src/*` in both `apps/web` and `apps/sync-engine`
- `@honeydew/ui/*` maps to `../../packages/ui/src/*` in `apps/web`

### Adding shadcn components

```bash
# Run from apps/web — components install into packages/ui
cd apps/web && bunx shadcn add <component>
```

Components land in `packages/ui/src/components/` via the `components.json` alias config.

### Database

- **Drizzle ORM** with SQLite dialect (for Cloudflare D1)
- Schema files: `packages/db/src/schema/` — one file per domain
- Migrations: `packages/db/migrations/`
- All tables use text UUIDs as primary keys with `crypto.randomUUID()`
- Timestamps stored as integers (Unix epoch) via `{ mode: "timestamp" }`
- All feature tables include `homeId` FK with cascade delete

### Sync engine (Durable Objects)

- Each "home" gets its own `HomeSyncDO` Durable Object instance
- Sync uses field-level last-write-wins (LWW) conflict resolution
- Clients push/pull mutations via HTTP or connect via WebSocket for real-time
- DO storage keys: `entity:{table}:{rowId}` for state, `meta:{table}:{rowId}` for field timestamps, `log:{timestamp}:{id}` for mutation replay

### Cloudflare platform

| Service | Purpose |
|---|---|
| **Workers** | Hosts both the web app (OpenNext) and sync engine (Hono) |
| **Durable Objects** | Per-home sync state + conflict resolution |
| **D1** | Authoritative SQLite database |
| **R2** | File storage (documents, photos) |
| **Cron Triggers** | Scheduled reminders, sync garbage collection |
