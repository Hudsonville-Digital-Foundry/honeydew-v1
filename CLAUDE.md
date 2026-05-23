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
bun auth:generate    # Regenerate the Better Auth Drizzle schema from the auth
                     # config (writes packages/db/src/schema/auth.generated.ts).
                     # Run this whenever auth plugins or fields change — see
                     # "Auth schema codegen" below.

# From packages/db
bun db:generate      # Generate Drizzle migrations from schema changes
bun db:migrate       # ⚠️ Applies pending migrations to PRODUCTION D1 over HTTP.
                     # See "Database migrations" below for the local recipe.

# From apps/api
bun dev              # Start the api worker locally (Wrangler, port 8787)
bun deploy           # Deploy api to Cloudflare Workers

# From apps/web
bun dev              # Start Next.js dev server (port 3000) — bindings load via
                     # initOpenNextCloudflareForDev so the api service binding
                     # works as long as `apps/api` is also running.
bun preview          # Build + preview on Workers locally (slower, exact prod parity)
bun deploy           # Build + deploy to Cloudflare Workers via OpenNext

# From apps/notifications
bun dev              # Start notifications worker locally (cron triggers via --test-scheduled)
bun deploy           # Deploy notifications worker
```

No test suite is configured yet.

## Local development

Three workers and a Next.js app. The recommended local setup runs them in separate terminals:

```bash
# Terminal 1: api worker (D1, R2, rate limiter, Better Auth)
cd apps/api
cp .dev.vars.example .dev.vars                                # one-time
bunx wrangler d1 migrations apply honeydew-db --local         # one-time: create tables in local D1
bun dev                                                        # → http://localhost:8787

# Terminal 2: web app (Next.js dev server with Cloudflare bindings)
cd apps/web
cp .env.local.example .env.local  # one-time
bun dev                           # → http://localhost:3000
```

`apps/web/.env.local` and `apps/api/.dev.vars` are gitignored. Both default to production URLs if unset, so deploys keep working without any env config — local overrides only matter on your machine.

### Billing env setup (Polar)

Honeydew billing uses Polar through Better Auth (`@polar-sh/better-auth` + `@polar-sh/sdk`), with product IDs mapped to shared plan slugs in `packages/core/src/billing.ts`.

For local billing flows, set these in `apps/api/.dev.vars`:

```bash
POLAR_ACCESS_TOKEN=...
POLAR_WEBHOOK_SECRET=...
POLAR_SERVER=sandbox
POLAR_PRODUCT_FAMILY_MONTHLY=...
POLAR_PRODUCT_FAMILY_ANNUAL=...
POLAR_PRODUCT_FOUNDER_MONTHLY=...
POLAR_PRODUCT_FOUNDER_ANNUAL=...
```

Notes:
- If these are unset, auth still boots; checkout/portal/webhook billing flows are disabled.
- Plan slug ↔ env key mapping lives in `packages/core/src/billing.ts` (`POLAR_PRODUCT_ENV_KEYS`).
- In production, `POLAR_ACCESS_TOKEN` and `POLAR_WEBHOOK_SECRET` are worker secrets; `POLAR_SERVER` and product IDs are configured as environment vars in CI/deploy.

The notifications worker hosts the email service. Run it locally if you're testing magic-link / invitation emails or the weekly digest cron:

```bash
cd apps/notifications
bun dev                                                  # → http://localhost:8788
bunx wrangler dev --test-scheduled                       # to trigger the cron
```

Locally-sent emails are written to `apps/notifications/.wrangler/state/v3/local-mail/` as `.eml` files (see the Email section below).

### Troubleshooting: `local dev session for "NotificationsService"` errors

If magic-link or invite sends fail locally with errors like:

```
Cannot access "sendMagicLink" as we couldn't find a local dev session for the
"NotificationsService" entrypoint of service "honeydew-notifications" to proxy to.
```

…the api worker's `env.NOTIFICATIONS` service binding has lost its connection to the notifications worker. Wrangler dev's cross-process registry sometimes flaps when notifications hot-reloads (named-entrypoint service bindings are more brittle than default ones). Restart the api worker — `Ctrl+C` then `bun dev` in `apps/api` — once notifications is fully booted. Production deployments don't have this problem.

## Architecture

**Honeydew** is an offline-first home management platform. Each **organization** ("household") owns one or more **homes** ("properties"); users belong to organizations via Better Auth's organization plugin and access every home in their org.

### Monorepo structure (Turborepo + Bun workspaces)

```
apps/
  web/               # Next.js (App Router) — marketing site + authenticated dashboard
  api/               # Hono on Cloudflare Workers — REST API + Better Auth handler
  notifications/    # Cloudflare Worker — email service (magic links, invites, digest cron)
  mcp/               # Cloudflare Worker — Model Context Protocol server (mcp.honeydewdone.app)

packages/
  core/              # Shared types, enums, domain logic, scheduling utils
  db/                # Drizzle ORM (SQLite/D1) schema + migrations
  email/             # React Email templates + renderer (HTML + plaintext)
  ui/                # Shared React components, shadcn/ui, Tailwind theme
  tsconfig/          # Shared TypeScript configurations
```

### Key technology choices

- **Turborepo** for monorepo task orchestration
- **Bun** as package manager
- **Biome** for linting + formatting (replaces ESLint/Prettier)
- **TanStack Query** for data fetching/caching in the web app
- **Drizzle ORM** with SQLite dialect (targeting Cloudflare D1)
- **Hono + @hono/zod-openapi** on Cloudflare Workers for the api
- **Better Auth** with `magicLink`, `apiKey`, `bearer`, `organization`, `jwt`, and `@better-auth/oauth-provider` plugins (the OAuth Provider plugin makes the api worker an OAuth 2.1 + OIDC + PKCE provider for the mcp worker; JWTs are signed via the `jwt` plugin and validated locally on the mcp side against `/api/auth/jwks`)
- **OpenNext** for deploying Next.js to Cloudflare Workers
- **Service binding** from web → api (no public api calls from server components)
- **shadcn/ui** with `new-york` style, components live in `packages/ui/`
- **Tailwind CSS v4** — configured via `@import "tailwindcss"` in globals.css

### Path aliases

- `@/*` maps to `./src/*` in `apps/web`, `apps/api`, and `apps/notifications`
- `@honeydew/ui/*` maps to `../../packages/ui/src/*` in `apps/web`

### Adding shadcn components

```bash
# Run from apps/web — components install into packages/ui
cd apps/web && bunx shadcn add <component>
```

Components land in `packages/ui/src/components/` via the `components.json` alias config.

### Database

- **Drizzle ORM** with SQLite dialect (Cloudflare D1)
- Schema files: `packages/db/src/schema/` — one file per domain
- Migrations: `packages/db/migrations/` — consolidated into a single `0000_*.sql` after the auth-codegen cutover. Don't hand-edit; regenerate via `bun db:generate` (and `bun auth:generate` first if auth tables changed).
- All tables use text UUIDs as primary keys with `crypto.randomUUID()`
- Timestamps stored as integers (Unix epoch) via `{ mode: "timestamp" }`
- All feature tables include `homeId` FK with cascade delete
- Better Auth's `organization`/`member`/`invitation` tables are mirrored in the schema (read-only access for the notifications worker)

### Drizzle Studio (local)

```bash
# Make sure apps/api has run at least once so the local D1 file exists.
cd packages/db && bun db:studio
```

The launch.json `drizzle-studio` entry does the same. The preview pane will show 404 — Drizzle Studio's UI is hosted at `https://local.drizzle.studio` (open in a real browser) and it auto-connects to the local data plane on port 4983.

For the production database use `bun db:studio:prod` with `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_D1_TOKEN` exported.

### Auth schema codegen

The Drizzle schema for every Better Auth-managed table (user, session, account, verification, organization, member, invitation, apikey, plus `relations()`) is generated by Better Auth's CLI from the auth config — **do not edit `packages/db/src/schema/auth.generated.ts` by hand**. The generated file is the source of truth; the rest of the schema in `packages/db/src/schema/` is regular Drizzle.

Workflow whenever auth plugins or fields change in `apps/api/src/auth.ts`:

```bash
bun auth:generate                                              # regenerate schema
cd packages/db && bun db:generate                              # produce migration
cd ../../apps/api && bunx wrangler d1 migrations apply honeydew-db --local
```

The generator is wired through `apps/api/src/auth.codegen.ts`, a stub that calls `createAuth` with a stubbed D1 binding so the CLI can introspect plugin config without a runtime connection. That file is not imported from any runtime code.

### Database migrations

`bun db:migrate` from `packages/db` uses drizzle-kit's `d1-http` driver and **runs against the production database** — it requires `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_D1_TOKEN` in your shell.

For **local** D1, use Wrangler from `apps/api/`:

```bash
cd apps/api
bunx wrangler d1 migrations apply honeydew-db --local
```

A destructive reset script lives at `packages/db/reset-d1.sql` for cutover migrations:

```bash
# LOCAL
cd apps/api
bunx wrangler d1 execute honeydew-db --local --file=../../packages/db/reset-d1.sql
bunx wrangler d1 migrations apply honeydew-db --local

# REMOTE (wipes production)
bunx wrangler d1 execute honeydew-db --remote --file=../../packages/db/reset-d1.sql
bunx wrangler d1 migrations apply honeydew-db --remote
```

#### Migration 0011 — OAuth Provider cutover (one-time)

`0011_curvy_excalibur.sql` migrated from the legacy `better-auth/plugins/mcp` plugin to `@better-auth/oauth-provider`. It **unconditionally `DELETE FROM`s** `oauth_access_token` and `oauth_consent` rows up front (the legacy plugin's opaque tokens can't be honored by the new plugin) and drops the `oauth_application` table. New tables: `jwks`, `oauth_client`, `oauth_refresh_token` (and a rebuilt `oauth_access_token` / `oauth_consent` with FKs into `oauth_client`). Side effect: every live MCP session was invalidated and every registered MCP client was re-registered via DCR on next connect — users had to re-add their Claude.ai connector once. Has already been applied to prod; documented here for institutional memory if anyone wonders why old client_ids vanished.

### Auth + multi-home

- **Organization-as-household, home-as-property.** Every home has an `organizationId`. The user's organizations are surfaced via Better Auth's org plugin endpoints (`/api/auth/organization/*`).
- **Active home** is tracked in the `honeydew_active_home` cookie (httpOnly, set by `apps/web/src/app/api/active-home/route.ts`). `requireAuth` resolves: cookie → `userSettings.defaultHomeId` → single-home fallback → `/select-home`.
- **`/v1/me/context`** is the single-call endpoint the web's `requireAuth` uses to fetch user + orgs + accessible homes + default in one round trip.
- **Members + invites** are managed entirely via the org plugin (no custom tables). The settings members section uses `organization.getFullOrganization`, `inviteMember`, and `cancelInvitation` from `auth-client.ts`.

### Cloudflare platform

| Service | Purpose |
|---|---|
| **Workers (api)** | Hono REST API + Better Auth handler at `api.honeydewdone.app` |
| **Workers (web)** | Next.js via OpenNext at `honeydewdone.app` |
| **Workers (notifications)** | Email + push + in-app notifications service (RPC entrypoint `NotificationsService`) + weekly digest cron |
| **Workers (mcp)** | Model Context Protocol server at `mcp.honeydewdone.app` (Streamable HTTP `/mcp`); Better Auth issues OAuth tokens, mcp worker validates + forwards to api via service binding |
| **Service binding** | web → api (`env.API.fetch(...)`); mcp → api (same shape); api & web → notifications (`env.NOTIFICATIONS.sendMagicLink(...)` etc.) |
| **Email** | Cloudflare Email Service (`send_email` binding `EMAIL` on notifications) — see Email section |
| **D1** | Authoritative SQLite database (single `honeydew-db` shared across workers) |
| **R2** | File storage for documents (bound to api as `FILES`) |
| **Cron Triggers** | Weekly digest in notifications worker (Mon 8am UTC) |

### MCP server

The mcp worker (`apps/mcp`) exposes a Streamable HTTP MCP endpoint at the root (`POST mcp.honeydewdone.app/`) and serves `/.well-known/oauth-protected-resource` itself (RFC 9728 — the resource publishes its own metadata pointing at the authorization server). OAuth/OIDC discovery lives on the api worker and is mounted at **both** the root path (`/.well-known/oauth-authorization-server`) and the RFC 8414 § 3.1 path-suffixed form (`/.well-known/oauth-authorization-server/api/auth`); strict clients use the suffixed path because the OAuth issuer URL has a `/api/auth` path component. Same dual-mount for `/.well-known/openid-configuration`. Both are rendered by Better Auth's `oauthProviderAuthServerMetadata` / `oauthProviderOpenIdConfigMetadata` helpers.

- **Auth**: `@better-auth/oauth-provider` in `apps/api/src/auth.ts` makes the api worker an OAuth 2.1 + OIDC + PKCE provider. Endpoints live under `/api/auth/oauth2/*` (`authorize`, `token`, `register`, `consent`, `introspect`, `revoke`, `userinfo`). The `jwt()` plugin signs access tokens with **RS256** (not the plugin default EdDSA — Claude.ai and most OAuth clients support RS256 universally) and publishes the JWKS at `/api/auth/jwks`. `validAudiences` includes the mcp worker origin in both trailing-slash variants because Claude.ai sends `resource=https://mcp.honeydewdone.app/` (with slash) on `/authorize`.
- **Resource-default shim** (`apps/api/src/index.ts`): every `/oauth2/authorize` and `/oauth2/token` request flows through a shim that injects `resource=<mcp origin>` when the client doesn't send one. Without this, Better Auth would mint an opaque (non-JWT) token whose `aud` defaults to the issuer, and the mcp worker would reject every call.
- **RFC 9068 access-token rewriter** (`apps/api/src/index.ts` → `rewriteAccessTokenTyp`): Better Auth's signer doesn't emit `typ: "at+jwt"`, `client_id`, or `jti` claims that RFC 9068 mandates. The rewriter re-signs the access token with the same key from D1 (decrypted with `BETTER_AUTH_SECRET`), sets the proper header, mirrors `azp` → `client_id`, generates a `jti`, and strips the auto-injected userinfo URL from `aud`. Soft-fails to the original token on any error.
- **Token validation**: The mcp worker uses `oauthProviderResourceClient.verifyAccessToken` to validate JWTs **locally** against the JWKS — no HTTP callback per tool call. Expected `iss` is the **full** auth URL including `/api/auth` (Better Auth's baseURL is the auth handler mount, not the worker root). Expected audience accepts both slash variants of the mcp origin.
- **Service-trust forwarding**: After validating the JWT, the mcp worker forwards `X-Honeydew-MCP-Auth` (shared secret `MCP_SERVICE_SECRET`) + `X-Honeydew-MCP-User` (the `sub` claim) to the api worker over the `API` service binding. The api worker's `authMiddleware` short-circuits Better Auth when both headers match and acts as the named user. Tools never re-implement permission checks. The api-client throws loudly if `MCP_SERVICE_SECRET` is unset — there is intentionally no Bearer-forwarding fallback.
- **Consent**: First-time authorizations land on `${webOrigin}/consent` (`apps/web/src/app/(auth)/consent/page.tsx`), which renders a "Signed in as" chip from `/v1/me/context` and POSTs `{ accept, oauth_query }` to `/api/auth/oauth2/consent` (the `oauth_query` is the signed prefix of the authorize URL — everything through `&sig=`). Plugin returns `{ url }` for the redirect.
- **Connector icon**: served at `mcp.honeydewdone.app/favicon.ico` (and `/icon.svg`) — same brand mark as `apps/web/src/app/icon.svg`. Connector clients (Claude.ai, etc.) probe favicon-like paths at the resource origin.
- **Tool surface** (~50 tools): full CRUD for rooms, inventory, tasks, maintenance, plants, contractors, warranties, projects, panels; circuits CRUD nested under panels; list/delete documents; care-plan reads; report-link create/list/revoke; home read/update; default-home setting. See `apps/mcp/src/tools.ts` — entities that follow the standard `/v1/homes/{homeId}/{entity}/{id}` pattern use the `crud()` factory.
- **Local dev**: `apps/mcp/.dev.vars` sets `AUTH_URL=http://localhost:8787/api/auth`. With api + mcp workers running, `curl -X POST http://localhost:8789/ -d '{"jsonrpc":"2.0","id":1,"method":"initialize"}'` returns a 401 with `WWW-Authenticate: Bearer resource_metadata="…"`.

Connector setup for Claude.ai (after deploy):
- Connector URL: `https://mcp.honeydewdone.app`
- The OAuth dance is automatic; user signs in via Honeydew's `/login` and authorizes.

> **Cloudflare gotcha**: Anthropic's MCP backend connects from the `Claude-User` user agent on Google Cloud IPs. Cloudflare's "Block AI training bots" managed rule treats this as an AI crawler and 403s the request **before it reaches the worker** — symptom is the connector failing with "the integration rejected the credentials" while server logs show zero authenticated requests. Disable that rule (or allow `Claude-User` specifically) on the zone hosting `mcp.honeydewdone.app`: **Cloudflare → Security → Bots → Block AI bots → Off**.

### Email

All email goes through the **notifications worker** via Cloudflare's Email Service (`send_email` binding `EMAIL`). Other workers reach it through a service binding (`NOTIFICATIONS`) to the `NotificationsService` `WorkerEntrypoint` class:

```ts
await env.NOTIFICATIONS.sendMagicLink({ email, url });
await env.NOTIFICATIONS.sendOrgInvitation({ to, inviterName, inviterEmail, organizationName, inviteUrl, expiresAt, role });
await env.NOTIFICATIONS.sendWeeklyDigest();
await env.NOTIFICATIONS.sendEmail({ to, subject, html, text });
await env.NOTIFICATIONS.enqueue({ userId, category, title, body, link });
```

#### Queue architecture

Email sends are routed through Cloudflare Queues (DVFLW-289 PR1). The RPC entrypoints above are **producers** — they enqueue a typed message and return immediately. The notifications worker is also the consumer, dispatching by message `kind` to the existing `sendRendered` / `sendDigestEmail` helpers.

Two queues split by latency profile:

| Queue | Binding | Used for |
|---|---|---|
| `honeydew-notifications-transactional` | `NOTIFICATIONS_TRANSACTIONAL` | magic links, password resets, org invitations, raw email sends |
| `honeydew-notifications-bulk` | `NOTIFICATIONS_BULK` | per-home digest fan-out |

Message schema lives in `apps/notifications/src/queue-messages.ts` as a versioned discriminated union (`{ v: 1; kind: ...; payload: ... }`). Bump `CURRENT_SCHEMA_VERSION` when changing a payload shape non-additively — older queued messages are dropped with a structured warn log instead of crashing the consumer.

Retry policy: transactional queue gets 5 attempts (magic-link / invite — worth pushing harder), bulk gets 3. Both route to a shared DLQ (`honeydew-notifications-dlq`) on exhaustion. The DLQ consumer writes a row to `notification_failures` with the full payload + attempt count for inspection and replay.

`enqueue()` for in-app notification rows is a separate code path (single DB write, no external dependency) and stays synchronous — the queue is only for external email sends.

#### DLQ runbook

When messages land in the DLQ (`notification_failures` table), the typical workflow:

```bash
# Inspect the recent failures
bunx wrangler d1 execute honeydew-db --remote --command \
  "SELECT id, queue_name, kind, attempts, failed_at, replayed_at FROM notification_failures ORDER BY failed_at DESC LIMIT 20;"

# Pull the full payload for one row to decide replay vs. discard
bunx wrangler d1 execute honeydew-db --remote --command \
  "SELECT payload FROM notification_failures WHERE id = '<id>';"
```

To replay: re-enqueue the parsed payload to the original queue (`queue_name`) using a one-off worker invocation or the dashboard, then mark `replayed_at = now`. To discard: delete the row (or leave it for audit).

Cloudflare doesn't surface the originating error message to the DLQ batch, so `last_error` is intentionally null on automatic captures — diagnose via the Workers logs at the time `failed_at` was recorded.

Templates live in `packages/email/src/templates/` (React Email). The `renderEmail(name, props)` helper returns `{ subject, html, text }` — HTML via `@react-email/render`, plaintext via the same helper with `{ plainText: true }`.

Sender for all transactional mail is `noreply@honeydewdone.app` (enforced by `allowed_sender_addresses` in `apps/notifications/wrangler.jsonc`).

#### Local dev

`wrangler dev` simulates the `send_email` binding — emails are **not** delivered. They're logged to the worker's stdout and saved as `.eml` files under `apps/notifications/.wrangler/state/v3/local-mail/`. Open the files in any mail client (or `cat` them) to inspect rendered HTML, plaintext, and headers.

To preview templates in a browser while developing:

```bash
cd packages/email
bun email:dev      # → http://localhost:3001
```

#### Manual production setup

Before production sends work you must, in the Cloudflare dashboard:

1. Verify the `honeydewdone.app` domain under Email → Email Routing → Email Workers (or "Send Email").
2. Add the DKIM/SPF DNS records Cloudflare generates.
3. Confirm Email Sending is enabled for the account (currently a beta feature on the Workers Paid plan).

No worker secrets are required — the binding handles auth.
