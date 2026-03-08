# Settings Feature Design

**Goal:** Build a settings area with sub-pages for managing home details, members, user profile, and notification preferences.

## Layout

Sub-page routing under `/settings/` with a shared layout that renders a vertical nav linking to each section. Four sub-pages:

- `/settings` (redirects to `/settings/home`)
- `/settings/home`
- `/settings/members`
- `/settings/profile`
- `/settings/notifications`

The shared layout (`src/app/(app)/settings/layout.tsx`) renders a heading, a horizontal nav bar of links (styled like tabs), and an `{children}` slot below.

## Pages

### Home (`/settings/home`)

- **Name** — inline-editable Input, saves on blur via `updateHome` server action
- **Address** — inline-editable Input, saves on blur
- Non-owners see read-only text
- **Danger zone** (bottom, separated by border):
  - Owner: "Delete home" button with AlertDialog. Deletes home + all data via cascade, redirects to `/onboarding`
  - Non-owner: "Leave home" button with AlertDialog. Removes their `home_members` row, redirects to `/onboarding`

### Members (`/settings/members`)

- **Invite section** (owner only): email Input + role Select (member/guest) + "Send Invite" Button. Creates invite record, sends email via Resend.
- **Pending invites** (owner only): list with email, role badge, expiry, and "Revoke" button
- **Member list**: rows showing user name/email, role Badge, join date
  - Owner sees: role Select dropdown per member, "Remove" button (with AlertDialog)
  - Non-owners see: read-only list

### Profile (`/settings/profile`)

- **Name** — editable Input, saves on blur via Better Auth `updateUser`
- **Email** — read-only display
- **Change password** — Button that reveals current/new/confirm password fields + save Button. Calls Better Auth `changePassword`

### Notifications (`/settings/notifications`)

- Three Switch toggles, each saving immediately via `updateNotificationPreference` server action:
  - Task assignments
  - Maintenance reminders
  - Member activity
- Preferences row created lazily on first toggle (defaults: all true)

## Database

New `user_preferences` table in `src/db/schema/settings.ts`:

| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK, defaultRandom |
| user_id | text | References Better Auth user |
| home_id | uuid | References homes, cascade delete |
| notify_task_assignments | boolean | Default true |
| notify_maintenance_reminders | boolean | Default true |
| notify_member_activity | boolean | Default true |
| created_at | timestamp | defaultNow |
| updated_at | timestamp | defaultNow |

Unique constraint on `(user_id, home_id)`.

No context provider needed — preferences are queried server-side on the notifications page and passed down. Server actions upsert on toggle.

## Feature Structure

- `src/features/settings/queries.ts` — `getHome`, `getMembers`, `getPendingInvites`, `getUserPreferences`
- `src/features/settings/actions.ts` — `updateHome`, `deleteHome`, `leaveHome`, `inviteMember`, `revokeInvite`, `updateMemberRole`, `removeMember`, `updateProfile`, `changePassword`, `updateNotificationPreference`

## Permissions

- Home editing, member management, invite/revoke: **owner only**
- Profile and notifications: **any authenticated member**
- Danger zone: owner gets "Delete home", non-owners get "Leave home"

## Components

Each sub-page gets its own client component in `src/app/(app)/settings/<page>/_components/`:
- `home-settings.tsx`
- `member-list.tsx`, `invite-form.tsx`, `pending-invites.tsx`
- `profile-form.tsx`, `change-password-form.tsx`
- `notification-toggles.tsx`
