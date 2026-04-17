# Multi-Home Support via Better Auth Organizations — Design Spec

**Goal:** Replace custom membership/invitation tables with Better Auth's organization plugin, add multi-home support, and establish the organization (household) → home (property) relationship that enables future home transfers.

**Key insight:** An organization represents the *household* (the people). A home represents the *property* (the building). These have different lifecycles — a family sells their house but they're still a family. The org persists across moves; homes transfer between orgs.

---

## Data Model

### Better Auth organization plugin (managed by Better Auth)

Adding the `organization` plugin to Better Auth auto-creates:

- `organization` — id, name, slug, logo, metadata, createdAt
- `member` — id, organizationId, userId, role, createdAt
- `invitation` — id, organizationId, email, role, status, inviterId, expiresAt

These replace our custom `homeMembers` and `homeInvites` tables.

### Modified: `homes` table

Add: `organizationId` (text, NOT NULL, FK → organization.id)

A home belongs to one organization. An organization can own multiple homes (vacation house, rental).

### New: `userSettings` table

| Column | Type | Notes |
|---|---|---|
| `userId` | text PK | |
| `defaultHomeId` | text | nullable FK → homes.id, SET NULL on delete |

Stores the user's preferred default home for the select-home bypass.

### Removed tables

- `homeMembers` — replaced by org plugin `member` table
- `homeInvites` — replaced by org plugin `invitation` table

### Feature tables unchanged

All existing FKs point to `homes.id`. The org is the auth/membership layer; the home is the domain data layer. No changes to inventory, maintenance, tasks, plants, documents, contractors, rooms, warranties, report links, completions.

---

## Fresh Migration

Since this is pre-production with no live data, we're doing a **complete migration reset**:

1. Delete all files in `packages/db/migrations/`
2. Drop all existing D1 tables before the first migration
3. Generate a single fresh migration from the complete schema (all tables as they are now, minus homeMembers/homeInvites, plus organizationId on homes + userSettings)
4. Better Auth creates its own tables (organization, member, invitation) via its migration system

---

## Auth Configuration

### Server: `apps/web/src/lib/auth.ts`

Add the organization plugin:

```typescript
import { organization } from "better-auth/plugins";

plugins: [
  magicLink({ ... }),
  organization({
    allowUserToCreateOrganization: true,
  }),
]
```

### Client: `apps/web/src/lib/auth-client.ts`

Add the organization client plugin:

```typescript
import { organizationClient } from "better-auth/client/plugins";

const authClient = createAuthClient({
  plugins: [magicLinkClient(), organizationClient()],
});

export const { signIn, signOut, signUp, useSession, useActiveOrganization } = authClient;
```

This gives us:
- `authClient.organization.create({ name, slug })`
- `authClient.organization.setActive({ organizationId })`
- `authClient.organization.list()`
- `authClient.organization.inviteMember({ email, role, organizationId })`
- `useActiveOrganization()` — reactive hook for the active org

### Sync engine: `apps/sync-engine/src/index.ts`

The sync engine auth middleware validates sessions. It also needs to validate org membership — the user must be a member of the org that owns the home they're syncing. Update the middleware to check org membership via Better Auth instead of the old `homeMembers` table.

---

## requireAuth Changes

New resolution chain:

```
1. Get session (existing)
2. Get active organization from session (org plugin header/session field)
3. If no active org:
   a. List user's org memberships via Better Auth
   b. If exactly 1 → set it active
   c. If multiple → check userSettings.defaultHomeId, resolve its org, set active
   d. If still ambiguous → redirect to /select-home
   e. If 0 orgs → redirect to /onboarding
4. Read homeId from cookie (honeydew_home_id)
5. If cookie set → validate home.organizationId matches active org → use it
6. If no cookie:
   a. Check userSettings.defaultHomeId in active org → use it, set cookie
   b. Query homes where organizationId = activeOrg
   c. If exactly 1 → auto-select, set cookie
   d. If multiple → redirect to /select-home
   e. If 0 → redirect to /setup-home (create a home in this org)
7. Return { user, organizationId, homeId, role }
```

---

## Onboarding Changes

Current flow: create home → insert homeMembers row → seed maintenance.

New flow:
1. Create Better Auth organization (name from form, slug auto-generated)
2. User is automatically the org owner (plugin handles this)
3. Set it as the active organization
4. Create a `home` with `organizationId` pointing to the new org
5. Set the `honeydew_home_id` cookie
6. Seed default maintenance items

---

## UI Changes

### Sidebar home switcher

The sidebar header (currently static `HomePulse + homeName`) becomes a dropdown:

- Shows current home name + chevron-down
- Dropdown content:
  - Homes in the active org (name + address snippet, checkmark on current)
  - If user belongs to multiple orgs: divider, then other orgs with their homes nested
  - Divider
  - "Add a home" → creates a new home within the active org
- Click a home in the same org → set cookie, refresh
- Click a home in a different org → set active org + set cookie, refresh

### `/select-home` page

Inside the `(auth)` layout. Shown when user has multiple homes/orgs and no default.

- H1: "Which home?"
- Homes grouped by org (org name as group header, home cards below)
- Each card: home name + address + role badge
- "Make this my default" toggle
- Click → sets active org + cookie + optional default → redirect to `/dashboard`

### Settings: Household section

The "Household" (Members) section updates to use Better Auth's org plugin:
- Member list queries org members instead of homeMembers
- Invite flow calls org plugin's invitation API instead of custom `/api/invites`
- Accept-invite uses org plugin's accept flow

### Settings: UserSettings default home

Add a small "Default home" indicator in the home switcher or in settings — "This is your default home" with a toggle.

---

## Removed Code

### Deleted files
- `packages/db/src/schema/home-invites.ts`
- `apps/web/src/app/api/invites/route.ts`
- `apps/web/src/app/api/invites/accept/route.ts`
- `apps/web/src/app/(auth)/accept-invite/page.tsx`

### Modified files (to remove homeMembers/homeInvites references)
- `packages/db/src/schema/homes.ts` — remove `homeMembers` table + relations, add `organizationId`
- `packages/db/src/schema/index.ts` — remove home-invites export
- `packages/core/src/types.ts` — remove `HomeMember`, `HomeInvite` types; add `UserSettings` type
- `apps/web/src/lib/require-auth.ts` — complete rewrite for org-based resolution
- `apps/web/src/app/(app)/layout.tsx` — update to new requireAuth return shape
- `apps/web/src/app/(app)/settings/page.tsx` — remove homeInvites/homeMembers queries
- `apps/web/src/app/(app)/settings/_components/members-section.tsx` — rewrite to use org plugin
- `apps/web/src/app/(auth)/onboarding/actions.ts` — rewrite to create org + home
- `apps/web/src/components/app-nav.tsx` — add home switcher dropdown
- `apps/sync-engine/src/index.ts` — update auth middleware for org membership check

---

## Cookie

`honeydew_home_id` — regular cookie (readable by client for optimistic UI), set via server action.
- Path: `/`
- Max-age: 365 days
- SameSite: lax
- Set by `requireAuth` auto-selection and by the home switcher action

---

## Voice

- Home switcher: shows home names, no labels needed
- Select-home page H1: "Which home?"
- Default toggle: "Make this my default"
- Empty org (no homes): "This household doesn't have a home yet. Create one to get started."
- Onboarding: unchanged voice, but now creates "household" (org) under the hood

---

## Out of scope

- Transfer protocol (Spec B — depends on this shipping)
- Org settings/renaming (households just use the home name for now)
- Org-level data (contractors belonging to the org rather than a specific home)
- Logo/branding per org
