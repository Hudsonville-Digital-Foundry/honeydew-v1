# Honeydew Product Roadmap

**Date:** 2026-04-12
**Status:** Approved

---

## Context

Honeydew is an offline-first home management platform where the **home** (not the user) is the primary organizing entity. Tasks, documents, contractors, and history belong to the house — shareable, transferable, and persistent across ownership.

The v0 codebase proved the feature set (tasks, maintenance, documents, contractors, auth, onboarding, dashboard) on a cloud-first Next.js/Neon/Vercel stack. The new architecture is offline-first: Turborepo monorepo, Cloudflare Workers + Durable Objects for sync, D1 for persistence, R2 for file storage. The sync engine POC has validated the Durable Objects approach with field-level LWW conflict resolution and real-time WebSocket broadcast.

**Build strategy:** Sync layer first (Option B) — wire the local DB layer and sync client into the web app as the foundation, then build every feature on top so nothing needs retrofitting. Every feature is offline-capable on day one.

**Launch target:** Public soft launch — presentable to strangers, good onboarding, functional core loop, no rough edges.

---

## Milestones

### M0 — Foundation
*Non-negotiable plumbing. Nothing else builds until this is done.*

- Auth (Better Auth + D1 adapter, continuing v0 pattern on new stack)
- Home creation + onboarding flow (create home, set address, default maintenance schedule)
- Local DB layer — TanStack DB collections backed by OPFS/IndexedDB
- SyncClient wired to web app (push/pull mutations, online/offline detection, pending queue flush on reconnect)
- App shell with navigation (sidebar desktop, bottom tabs mobile)

### M1 — Core Loop
*The two features homeowners use every week.*

- Tasks — CRUD, status (todo → in_progress → waiting → done), priority, due dates, tags
- Maintenance schedule — recurring items, completions, next-due calculation (days/weeks/months/seasonal)
- Dashboard — summary cards (open tasks, overdue tasks, upcoming maintenance, overdue maintenance) + attention lists

### M2 — Document Vault
*Where long-term value accumulates.*

- File upload → Cloudflare R2 (presigned URLs, never routed through the server)
- Document categories (warranty, manual, receipt, permit, other)
- Entity linking — task ↔ document, maintenance ↔ document

### M3 — Connections
*The rolodex and plant care.*

- Contractor rolodex — contact cards (name, company, phone, email, specialty, notes, last service date)
- Contractor entity linking — contractor ↔ task, contractor ↔ maintenance, contractor ↔ document
- Plant care — plant profiles, care schedules, completions, harvest log

### M4 — Collaboration & Projects
*Multi-user and complex work management.*

- Multi-user access — share home with partner/co-owner, role-based permissions (owner/member)
- Guest/tenant mode — scoped view for tenants (appliance manuals, lightbulb specs, emergency contacts)
- Projects tracker — phases, budget tracking, linked tasks + documents, child task relationships

### M5 — Launch Prep
*Polish and infrastructure before going public.*

- Reminders + email notifications (SendGrid, daily cron on Cloudflare Workers Cron Triggers; migrate to Cloudflare Email Sending when available)
- Marketing site (landing page, pricing, about — reusing Next.js app router)
- Onboarding experience polish (default maintenance schedule, quick-start flow, "useful in 10 minutes")
- PWA manifest + offline UX (install prompt, offline indicator, service worker)

---

## Post-Launch Backlog

- **Home transfer** — hand off the complete home record to a new owner at sale (Honeydew's long-term killer feature)
- **Subscription + billing** — Stripe integration, paid tier unlock (multi-user, extended storage, priority reminders)
- **Mobile companion** — React Native, scoped to quick-capture + retrieval (not feature parity with web)
- **Amazon Associates integration** — curated consumables (filters, parts) linked to maintenance items, affiliate revenue for free tier

---

## Open Questions

- **Free tier document storage cap** — how many MB before upsell?
- **Reminder delivery** — email only at launch, or browser push notifications too?
- **Default maintenance schedule** — how opinionated at onboarding? (curated starter template is a major onboarding win)
- **Subscription pricing** — what's the paid tier price point?
