# Honeydew 🍈 — Project Brief (v2)

**The elevator pitch:** Honeydew is a SaaS platform that turns your home into an organized, transferable record — every task, document, contractor, and appliance in one place, built to outlast your time in the house.

---

## Platform Architecture

**Web App (Next.js)** — the primary interface for everything. Full-featured dashboard for managing tasks, projects, documents, and contacts. This is what users live in on desktop and tablet. A well-designed responsive layout means tablet users get the full experience without a separate build.

**Mobile Companion (React Native)** — added post-MVP. Scoped intentionally to quick-capture and consumption: log a completed task, snap a receipt, look up an appliance manual, respond to a reminder. Not feature parity with web — that's a feature, not a limitation.

**Backend & Sync** — cloud-first, always in sync across devices. No local-sync complexity. Data lives in the cloud and is accessible anywhere.

**Data Export** — a first-class feature, not an afterthought. Users can export their full home record (documents, tasks, contacts, history) at any time. This is the honest answer to the "what if the company disappears" concern and a meaningful trust signal.

---

## The Core Concept: Home as the Organizing Entity

The home — not the user account — is the persistent object everything attaches to. This is the idea that makes Honeydew distinct. Tasks, documents, contractors, and history belong to *the house*, which means they can be shared, scoped, and transferred in ways a traditional user-centric app can't support.

---

## Core Features

**Task & To-Do List** — the everyday workhorse for smaller maintenance items. Tags for categorization, lifecycle stages (waiting on supplies, in progress, completed), and linkability to contractors and documents. Think GitHub issues but for your house.

**Maintenance Schedule** — recurring reminders tied to seasons, last-completed dates, or manufacturer-recommended intervals. Honeydew ships with a sensible default schedule (filter changes, gutter cleaning, etc.) that users customize. Smart reminders are a key differentiator — they're informed by the data already in the system.

**Document Vault** — warranties, manuals, receipts, permits, inspection reports. Every document is linkable to other entities: a water heater warranty links to the plumber who installed it and the maintenance task it spawned. This is where long-term value accumulates — most homeowners have none of this organized.

**Projects Tracker** — for work too complex for a single task. A kitchen renovation has phases, a budget, multiple contractors, linked documents, and child tasks. A lightweight project management layer that sits above the task list without becoming a full-blown PM tool.

**Contractor Rolodex** — contact cards enriched with home context: trade/specialty, last service date, linked jobs and receipts. Solves the "who's your furnace guy?" problem permanently.

**Entity Linking** — the connective tissue of the whole system. A lawn care receipt links to the landscaping company. A water heater links to its warranty, its installer, and its maintenance schedule. This is what makes Honeydew feel like a unified system rather than a collection of lists.

---

## Subscription Model

**Free Tier** — single home, solo user, full access to core features. Generous enough to be genuinely useful and grow through word of mouth.

**Paid Tier** — unlocks the collaborative and transfer features that require the backend to shine:

- Multi-user access (share your home with a partner or co-owner)
- Guest/tenant mode — landlords hold the master record, tenants get a scoped view of what's relevant to them (appliance manuals, lightbulb specs, emergency contacts)
- Home transfer — hand off the complete home record to a new owner when you sell, which may be Honeydew's single most compelling long-term value prop
- Extended document storage
- Priority reminders and notifications

---

## Mobile Companion Scope (Post-MVP)

When React Native enters the picture, the guiding principle is that mobile is for *quick-capture and retrieval*, not for replicating the web experience. The specific jobs mobile does best:

- Completing or logging tasks on the go
- Photographing and uploading receipts or documents
- Looking something up quickly (which lightbulb, which filter size)
- Receiving and acting on reminders
- Guest/tenant access — this is the primary interface for tenants, who likely aren't sitting at a desktop

---

## MVP Scope (Web Only)

Before the brainstorm gets into the weeds, it's worth agreeing on what the MVP actually needs to prove. A reasonable MVP includes task management with tags and stages, the maintenance schedule with basic reminders, document storage with entity linking, and the contractor rolodex. Projects and the full subscription/sharing tier can follow once the core loop is solid.

The MVP question to answer: can a new homeowner set up their home, get organized, and feel like Honeydew is already earning its keep — before they've ever invited another user or sold a house?

---

## Open Questions for the Brainstorm

- **Data model** — how do home, task, project, document, contact, and link relate to each other? Getting this right early saves pain later.
- **Document storage backend** — self-hosted storage or delegate to S3/Cloudflare R2? How does this affect pricing math?
- **Free tier limits** — single home and solo user, but is there a document storage cap? A task history limit?
- **Onboarding hook** — the app is only as valuable as the data in it. What's the "useful in 10 minutes" flow that makes a new user feel the value immediately?
- **Default maintenance schedule** — how opinionated should Honeydew be out of the box? A curated starter template could be a major onboarding win.
- **Reminder delivery** — email to start, push notifications post-mobile, anything else?
