# Settings Feature Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a settings area with sub-pages for managing home details, members, user profile, and notification preferences.

**Architecture:** Sub-page routing under `/settings/` with a shared layout rendering a horizontal tab-style nav. Server actions with `requireAuth()` for all mutations. Better Auth client API for profile/password changes. New `user_preferences` table for notification toggles.

**Tech Stack:** Next.js 16 App Router, Drizzle ORM, Better Auth, shadcn/ui (radix-mira), Tailwind v4, Resend (invite emails)

---

### Task 1: Create `user_preferences` Schema

**Files:**
- Create: `src/db/schema/settings.ts`
- Modify: `src/db/schema/index.ts`

**Step 1: Create the schema file**

Create `src/db/schema/settings.ts`:

```ts
import { pgTable, uuid, text, boolean, timestamp, unique } from "drizzle-orm/pg-core"
import { homes } from "./homes"

export const userPreferences = pgTable(
  "user_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    homeId: uuid("home_id")
      .notNull()
      .references(() => homes.id, { onDelete: "cascade" }),
    notifyTaskAssignments: boolean("notify_task_assignments").notNull().default(true),
    notifyMaintenanceReminders: boolean("notify_maintenance_reminders").notNull().default(true),
    notifyMemberActivity: boolean("notify_member_activity").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [unique().on(t.userId, t.homeId)]
)
```

**Step 2: Export from schema index**

Add `export * from "./settings"` to `src/db/schema/index.ts`.

**Step 3: Commit**

```bash
git add src/db/schema/settings.ts src/db/schema/index.ts
git commit -m "feat: add user_preferences schema for notification settings"
```

---

### Task 2: Generate and Apply Migration

**Step 1: Generate migration**

```bash
bun db:generate
```

Verify a new migration file appears in `src/db/migrations/`.

**Step 2: Apply migration**

```bash
bun db:migrate
```

Verify it completes without errors.

**Step 3: Commit**

```bash
git add src/db/migrations/
git commit -m "feat: add user_preferences migration"
```

---

### Task 3: Create Settings Queries

**Files:**
- Create: `src/features/settings/queries.ts`

**Step 1: Create queries file**

Create `src/features/settings/queries.ts`:

```ts
import { eq, and, asc, isNull } from "drizzle-orm"
import { db } from "@/db"
import { homes, homeMembers, invites, userPreferences } from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"

export async function getHome() {
  const { homeId } = await requireAuth()

  const result = await db
    .select()
    .from(homes)
    .where(eq(homes.id, homeId))
    .limit(1)

  return result[0] ?? null
}

export async function getMembers() {
  const { homeId } = await requireAuth()

  return db
    .select()
    .from(homeMembers)
    .where(eq(homeMembers.homeId, homeId))
    .orderBy(asc(homeMembers.createdAt))
}

export async function getPendingInvites() {
  const { homeId } = await requireAuth()

  return db
    .select()
    .from(invites)
    .where(
      and(
        eq(invites.homeId, homeId),
        isNull(invites.acceptedAt),
      )
    )
    .orderBy(asc(invites.createdAt))
}

export async function getUserPreferences() {
  const { homeId, user } = await requireAuth()

  const result = await db
    .select()
    .from(userPreferences)
    .where(
      and(
        eq(userPreferences.userId, user.id),
        eq(userPreferences.homeId, homeId),
      )
    )
    .limit(1)

  return result[0] ?? null
}
```

**Step 2: Commit**

```bash
git add src/features/settings/queries.ts
git commit -m "feat: add settings queries for home, members, invites, preferences"
```

---

### Task 4: Create Settings Actions

**Files:**
- Create: `src/features/settings/actions.ts`

**Step 1: Create actions file**

Create `src/features/settings/actions.ts` with all server actions:

```ts
"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { randomUUID } from "crypto"
import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/db"
import { homes, homeMembers, invites, userPreferences } from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"
import { resend } from "@/lib/email"
import { auth } from "@/lib/auth"

// --- Home actions (owner only) ---

export async function updateHome(fields: { name?: string; address?: string | null }) {
  const { homeId, role } = await requireAuth()
  if (role !== "owner") throw new Error("Only the owner can edit home settings")

  if (fields.name !== undefined && fields.name.trim() === "") {
    throw new Error("Home name cannot be empty")
  }

  await db
    .update(homes)
    .set({
      ...(fields.name !== undefined && { name: fields.name.trim() }),
      ...(fields.address !== undefined && { address: fields.address?.trim() || null }),
    })
    .where(eq(homes.id, homeId))

  revalidatePath("/settings/home")
}

export async function deleteHome() {
  const { homeId, role } = await requireAuth()
  if (role !== "owner") throw new Error("Only the owner can delete the home")

  await db.delete(homes).where(eq(homes.id, homeId))

  redirect("/onboarding")
}

export async function leaveHome() {
  const { homeId, user, role } = await requireAuth()
  if (role === "owner") throw new Error("Owners cannot leave their home. Delete it instead.")

  await db
    .delete(homeMembers)
    .where(
      and(
        eq(homeMembers.homeId, homeId),
        eq(homeMembers.userId, user.id),
      )
    )

  redirect("/onboarding")
}

// --- Member actions (owner only) ---

export async function inviteMember(email: string, role: "member" | "guest") {
  const { homeId, role: currentRole, user } = await requireAuth()
  if (currentRole !== "owner") throw new Error("Only the owner can invite members")

  const trimmedEmail = email.trim().toLowerCase()
  if (!trimmedEmail) throw new Error("Email is required")

  const token = randomUUID()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

  const home = await db
    .select()
    .from(homes)
    .where(eq(homes.id, homeId))
    .limit(1)
    .then((rows) => rows[0])

  await db.insert(invites).values({
    homeId,
    email: trimmedEmail,
    token,
    role,
    expiresAt,
  })

  await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL!,
    to: trimmedEmail,
    subject: `${user.name} invited you to join their home on Honeydew`,
    html: `<p>${user.name} invited you to collaborate on <strong>${home.name}</strong> in Honeydew.</p><p><a href="${process.env.NEXT_PUBLIC_APP_URL}/invite/${token}">Accept invitation</a></p><p>This link expires in 7 days.</p>`,
  })

  revalidatePath("/settings/members")
}

export async function revokeInvite(inviteId: string) {
  const { homeId, role } = await requireAuth()
  if (role !== "owner") throw new Error("Only the owner can revoke invites")

  await db
    .delete(invites)
    .where(and(eq(invites.id, inviteId), eq(invites.homeId, homeId)))

  revalidatePath("/settings/members")
}

export async function updateMemberRole(userId: string, newRole: "member" | "guest") {
  const { homeId, role, user } = await requireAuth()
  if (role !== "owner") throw new Error("Only the owner can change roles")
  if (userId === user.id) throw new Error("Cannot change your own role")

  await db
    .update(homeMembers)
    .set({ role: newRole })
    .where(
      and(
        eq(homeMembers.homeId, homeId),
        eq(homeMembers.userId, userId),
      )
    )

  revalidatePath("/settings/members")
}

export async function removeMember(userId: string) {
  const { homeId, role, user } = await requireAuth()
  if (role !== "owner") throw new Error("Only the owner can remove members")
  if (userId === user.id) throw new Error("Cannot remove yourself")

  await db
    .delete(homeMembers)
    .where(
      and(
        eq(homeMembers.homeId, homeId),
        eq(homeMembers.userId, userId),
      )
    )

  revalidatePath("/settings/members")
}

// --- Notification preferences ---

export async function updateNotificationPreference(
  key: "notifyTaskAssignments" | "notifyMaintenanceReminders" | "notifyMemberActivity",
  value: boolean
) {
  const { homeId, user } = await requireAuth()

  const existing = await db
    .select()
    .from(userPreferences)
    .where(
      and(
        eq(userPreferences.userId, user.id),
        eq(userPreferences.homeId, homeId),
      )
    )
    .limit(1)

  if (existing[0]) {
    await db
      .update(userPreferences)
      .set({ [key]: value, updatedAt: new Date() })
      .where(eq(userPreferences.id, existing[0].id))
  } else {
    await db.insert(userPreferences).values({
      userId: user.id,
      homeId,
      [key]: value,
    })
  }

  revalidatePath("/settings/notifications")
}
```

**Step 2: Commit**

```bash
git add src/features/settings/actions.ts
git commit -m "feat: add settings server actions for home, members, and notifications"
```

---

### Task 5: Create Settings Layout with Sub-Page Nav

**Files:**
- Modify: `src/app/(app)/settings/page.tsx` (replace with redirect)
- Create: `src/app/(app)/settings/layout.tsx`

**Step 1: Replace the settings index page with a redirect**

Replace `src/app/(app)/settings/page.tsx`:

```tsx
import { redirect } from "next/navigation"

export default function SettingsPage() {
  redirect("/settings/home")
}
```

**Step 2: Create the shared settings layout**

Create `src/app/(app)/settings/layout.tsx`:

```tsx
import Link from "next/link"
import { SettingsNav } from "./_components/settings-nav"

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-muted-foreground mt-1">
          Manage your home and account settings.
        </p>
      </div>
      <SettingsNav />
      <div>{children}</div>
    </div>
  )
}
```

**Step 3: Create the nav component**

Create `src/app/(app)/settings/_components/settings-nav.tsx`:

```tsx
"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

const navItems = [
  { label: "Home", href: "/settings/home" },
  { label: "Members", href: "/settings/members" },
  { label: "Profile", href: "/settings/profile" },
  { label: "Notifications", href: "/settings/notifications" },
]

export function SettingsNav() {
  const pathname = usePathname()

  return (
    <nav className="flex gap-1 border-b">
      {navItems.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            "px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
            pathname === item.href
              ? "border-foreground text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  )
}
```

**Step 4: Commit**

```bash
git add src/app/(app)/settings/
git commit -m "feat: add settings layout with sub-page navigation"
```

---

### Task 6: Home Settings Page

**Files:**
- Create: `src/app/(app)/settings/home/page.tsx`
- Create: `src/app/(app)/settings/home/_components/home-settings.tsx`

**Step 1: Create the server page**

Create `src/app/(app)/settings/home/page.tsx`:

```tsx
import { requireAuth } from "@/lib/require-auth"
import { getHome } from "@/features/settings/queries"
import { HomeSettings } from "./_components/home-settings"

export default async function HomeSettingsPage() {
  const { role } = await requireAuth()
  const home = await getHome()

  if (!home) return null

  return <HomeSettings home={home} isOwner={role === "owner"} />
}
```

**Step 2: Create the client component**

Create `src/app/(app)/settings/home/_components/home-settings.tsx`:

```tsx
"use client"

import { useState, useTransition } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { updateHome, deleteHome, leaveHome } from "@/features/settings/actions"
import type { homes } from "@/db/schema"

type Home = typeof homes.$inferSelect

export function HomeSettings({
  home,
  isOwner,
}: {
  home: Home
  isOwner: boolean
}) {
  const [, startTransition] = useTransition()
  const [name, setName] = useState(home.name)
  const [address, setAddress] = useState(home.address ?? "")

  return (
    <div className="flex flex-col gap-6 max-w-lg">
      {/* Name */}
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Home name</label>
        {isOwner ? (
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => {
              if (name.trim() && name !== home.name) {
                startTransition(() => updateHome({ name }))
              }
            }}
          />
        ) : (
          <p className="text-sm">{home.name}</p>
        )}
      </div>

      {/* Address */}
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Address</label>
        {isOwner ? (
          <Input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onBlur={() => {
              if (address !== (home.address ?? "")) {
                startTransition(() =>
                  updateHome({ address: address || null })
                )
              }
            }}
            placeholder="Enter address"
          />
        ) : (
          <p className="text-sm">{home.address || "No address set"}</p>
        )}
      </div>

      {/* Danger zone */}
      <div className="border-t pt-6 mt-4">
        <h3 className="text-sm font-medium text-destructive mb-3">
          Danger zone
        </h3>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm">
              {isOwner ? "Delete home" : "Leave home"}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {isOwner
                  ? "Delete this home?"
                  : "Leave this home?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {isOwner
                  ? "This will permanently delete your home and all associated data including tasks, maintenance items, documents, and contractors. This cannot be undone."
                  : "You will lose access to this home and all its data. You can rejoin if you receive a new invite."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  startTransition(() =>
                    isOwner ? deleteHome() : leaveHome()
                  )
                }}
              >
                {isOwner ? "Delete" : "Leave"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}
```

**Step 3: Commit**

```bash
git add src/app/(app)/settings/home/
git commit -m "feat: add home settings page with inline editing and danger zone"
```

---

### Task 7: Members Settings Page

**Files:**
- Create: `src/app/(app)/settings/members/page.tsx`
- Create: `src/app/(app)/settings/members/_components/member-list.tsx`
- Create: `src/app/(app)/settings/members/_components/invite-form.tsx`
- Create: `src/app/(app)/settings/members/_components/pending-invites.tsx`

**Step 1: Create the server page**

Create `src/app/(app)/settings/members/page.tsx`:

```tsx
import { requireAuth } from "@/lib/require-auth"
import { getMembers, getPendingInvites } from "@/features/settings/queries"
import { MemberList } from "./_components/member-list"
import { InviteForm } from "./_components/invite-form"
import { PendingInvites } from "./_components/pending-invites"

export default async function MembersSettingsPage() {
  const { role, user } = await requireAuth()
  const isOwner = role === "owner"

  const [members, pendingInvites] = await Promise.all([
    getMembers(),
    isOwner ? getPendingInvites() : Promise.resolve([]),
  ])

  return (
    <div className="flex flex-col gap-8 max-w-lg">
      {isOwner && <InviteForm />}
      {isOwner && pendingInvites.length > 0 && (
        <PendingInvites invites={pendingInvites} />
      )}
      <MemberList
        members={members}
        isOwner={isOwner}
        currentUserId={user.id}
      />
    </div>
  )
}
```

**Step 2: Create InviteForm component**

Create `src/app/(app)/settings/members/_components/invite-form.tsx`:

```tsx
"use client"

import { useState, useTransition } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { inviteMember } from "@/features/settings/actions"

export function InviteForm() {
  const [, startTransition] = useTransition()
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<"member" | "guest">("member")

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    startTransition(async () => {
      await inviteMember(email, role)
      setEmail("")
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">Invite a member</h3>
      <div className="flex gap-2">
        <Input
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex-1"
        />
        <Select value={role} onValueChange={(v) => setRole(v as "member" | "guest")}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="member">Member</SelectItem>
            <SelectItem value="guest">Guest</SelectItem>
          </SelectContent>
        </Select>
        <Button type="submit" size="sm" disabled={!email.trim()}>
          Send Invite
        </Button>
      </div>
    </form>
  )
}
```

**Step 3: Create PendingInvites component**

Create `src/app/(app)/settings/members/_components/pending-invites.tsx`:

```tsx
"use client"

import { useTransition } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { revokeInvite } from "@/features/settings/actions"
import type { invites } from "@/db/schema"

type Invite = typeof invites.$inferSelect

export function PendingInvites({ invites: pendingInvites }: { invites: Invite[] }) {
  const [, startTransition] = useTransition()

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">Pending invites</h3>
      <div className="flex flex-col gap-2">
        {pendingInvites.map((invite) => {
          const expired = invite.expiresAt < new Date()
          return (
            <div
              key={invite.id}
              className="flex items-center justify-between rounded-md border px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm">{invite.email}</span>
                <Badge variant="secondary" className="text-xs">
                  {invite.role}
                </Badge>
                {expired && (
                  <Badge variant="destructive" className="text-xs">
                    Expired
                  </Badge>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  startTransition(() => revokeInvite(invite.id))
                }
              >
                Revoke
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
```

**Step 4: Create MemberList component**

Create `src/app/(app)/settings/members/_components/member-list.tsx`:

```tsx
"use client"

import { useTransition } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { updateMemberRole, removeMember } from "@/features/settings/actions"
import type { homeMembers } from "@/db/schema"

type Member = typeof homeMembers.$inferSelect

export function MemberList({
  members,
  isOwner,
  currentUserId,
}: {
  members: Member[]
  isOwner: boolean
  currentUserId: string
}) {
  const [, startTransition] = useTransition()

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-medium">Members</h3>
      <div className="flex flex-col gap-2">
        {members.map((member) => {
          const isCurrentUser = member.userId === currentUserId
          const isMemberOwner = member.role === "owner"

          return (
            <div
              key={member.userId}
              className="flex items-center justify-between rounded-md border px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm">{member.userId}</span>
                {isOwner && !isMemberOwner && !isCurrentUser ? (
                  <Select
                    value={member.role}
                    onValueChange={(v) =>
                      startTransition(() =>
                        updateMemberRole(member.userId, v as "member" | "guest")
                      )
                    }
                  >
                    <SelectTrigger className="h-7 w-24 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="member">Member</SelectItem>
                      <SelectItem value="guest">Guest</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Badge variant="secondary" className="text-xs">
                    {member.role}
                  </Badge>
                )}
                {isCurrentUser && (
                  <span className="text-xs text-muted-foreground">(you)</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  Joined{" "}
                  {new Intl.DateTimeFormat("en-US", {
                    month: "short",
                    day: "numeric",
                  }).format(new Date(member.createdAt))}
                </span>
                {isOwner && !isMemberOwner && !isCurrentUser && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm" className="text-destructive">
                        Remove
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Remove this member?</AlertDialogTitle>
                        <AlertDialogDescription>
                          They will lose access to this home. They can rejoin if you send a new invite.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() =>
                            startTransition(() => removeMember(member.userId))
                          }
                        >
                          Remove
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
```

**Note:** The member list currently displays `member.userId` instead of the member's name/email. This is because `homeMembers` only stores `userId` (a Better Auth user ID). To show names, we'd need to join against Better Auth's `user` table or look up user info separately. For now, display the userId. We can enhance this in a follow-up task if needed — Better Auth stores user records in a `user` table that can be queried via `db.query`.

**Step 5: Commit**

```bash
git add src/app/(app)/settings/members/
git commit -m "feat: add members settings page with invite, pending, and member list"
```

---

### Task 8: Enhance Member List to Show User Names

The `homeMembers` table only stores `userId`. We need to join against Better Auth's `user` table to display names and emails.

**Files:**
- Modify: `src/features/settings/queries.ts` (update `getMembers`)
- Modify: `src/app/(app)/settings/members/_components/member-list.tsx`

**Step 1: Check Better Auth's user table structure**

Better Auth stores users in a `user` table. Check `src/db/schema/auth.ts` to see if it's exported, or query it directly with raw SQL via Drizzle.

Look at `src/db/schema/auth.ts` for the exported `user` table. The table has at minimum: `id`, `name`, `email`.

**Step 2: Update getMembers query to join user data**

In `src/features/settings/queries.ts`, update `getMembers`:

```ts
import { user } from "@/db/schema" // Better Auth user table

export async function getMembers() {
  const { homeId } = await requireAuth()

  return db
    .select({
      userId: homeMembers.userId,
      role: homeMembers.role,
      createdAt: homeMembers.createdAt,
      homeId: homeMembers.homeId,
      userName: user.name,
      userEmail: user.email,
    })
    .from(homeMembers)
    .innerJoin(user, eq(homeMembers.userId, user.id))
    .where(eq(homeMembers.homeId, homeId))
    .orderBy(asc(homeMembers.createdAt))
}
```

If the `user` table isn't available in the schema, use Drizzle's `sql` helper to query it directly.

**Step 3: Update MemberList to display name and email**

Replace `member.userId` display with `member.userName` and show `member.userEmail` below it.

**Step 4: Commit**

```bash
git add src/features/settings/queries.ts src/app/(app)/settings/members/_components/member-list.tsx
git commit -m "feat: show member names and emails in member list"
```

---

### Task 9: Profile Settings Page

**Files:**
- Create: `src/app/(app)/settings/profile/page.tsx`
- Create: `src/app/(app)/settings/profile/_components/profile-form.tsx`
- Create: `src/app/(app)/settings/profile/_components/change-password-form.tsx`

**Step 1: Create the server page**

Create `src/app/(app)/settings/profile/page.tsx`:

```tsx
import { requireAuth } from "@/lib/require-auth"
import { ProfileForm } from "./_components/profile-form"
import { ChangePasswordForm } from "./_components/change-password-form"

export default async function ProfileSettingsPage() {
  const { user } = await requireAuth()

  return (
    <div className="flex flex-col gap-8 max-w-lg">
      <ProfileForm user={{ name: user.name, email: user.email }} />
      <ChangePasswordForm />
    </div>
  )
}
```

**Step 2: Create ProfileForm component**

Uses Better Auth's `authClient.updateUser()` on the client side.

Create `src/app/(app)/settings/profile/_components/profile-form.tsx`:

```tsx
"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { authClient } from "@/lib/auth-client"

export function ProfileForm({
  user,
}: {
  user: { name: string; email: string }
}) {
  const [name, setName] = useState(user.name)

  async function handleNameBlur() {
    if (name.trim() && name !== user.name) {
      await authClient.updateUser({ name: name.trim() })
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Name</label>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={handleNameBlur}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Email</label>
        <p className="text-sm text-muted-foreground">{user.email}</p>
      </div>
    </div>
  )
}
```

**Step 3: Create ChangePasswordForm component**

Uses Better Auth's `authClient.changePassword()` on the client side.

Create `src/app/(app)/settings/profile/_components/change-password-form.tsx`:

```tsx
"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth-client"

export function ChangePasswordForm() {
  const [open, setOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSuccess(false)

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match")
      return
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters")
      return
    }

    const { error: authError } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    })

    if (authError) {
      setError(authError.message ?? "Failed to change password")
    } else {
      setSuccess(true)
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setOpen(false)
    }
  }

  if (!open) {
    return (
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Password</label>
        <div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setOpen(true)}
          >
            Change password
          </Button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <label className="text-sm font-medium">Change password</label>
      <Input
        type="password"
        placeholder="Current password"
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
      />
      <Input
        type="password"
        placeholder="New password"
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
      />
      <Input
        type="password"
        placeholder="Confirm new password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      {success && (
        <p className="text-sm text-green-600">Password changed successfully</p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          Save password
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setOpen(false)
            setError("")
            setCurrentPassword("")
            setNewPassword("")
            setConfirmPassword("")
          }}
        >
          Cancel
        </Button>
      </div>
    </form>
  )
}
```

**Step 4: Commit**

```bash
git add src/app/(app)/settings/profile/
git commit -m "feat: add profile settings page with name editing and password change"
```

---

### Task 10: Notifications Settings Page

**Files:**
- Create: `src/app/(app)/settings/notifications/page.tsx`
- Create: `src/app/(app)/settings/notifications/_components/notification-toggles.tsx`

**Step 1: Ensure Switch component is available**

```bash
bunx shadcn add switch
```

**Step 2: Create the server page**

Create `src/app/(app)/settings/notifications/page.tsx`:

```tsx
import { getUserPreferences } from "@/features/settings/queries"
import { NotificationToggles } from "./_components/notification-toggles"

export default async function NotificationsSettingsPage() {
  const preferences = await getUserPreferences()

  return (
    <div className="max-w-lg">
      <NotificationToggles
        notifyTaskAssignments={preferences?.notifyTaskAssignments ?? true}
        notifyMaintenanceReminders={preferences?.notifyMaintenanceReminders ?? true}
        notifyMemberActivity={preferences?.notifyMemberActivity ?? true}
      />
    </div>
  )
}
```

**Step 3: Create NotificationToggles component**

Create `src/app/(app)/settings/notifications/_components/notification-toggles.tsx`:

```tsx
"use client"

import { useTransition } from "react"
import { Switch } from "@/components/ui/switch"
import { updateNotificationPreference } from "@/features/settings/actions"

const toggleItems = [
  {
    key: "notifyTaskAssignments" as const,
    label: "Task assignments",
    description: "Get notified when you are assigned a task",
  },
  {
    key: "notifyMaintenanceReminders" as const,
    label: "Maintenance reminders",
    description: "Get notified about upcoming maintenance",
  },
  {
    key: "notifyMemberActivity" as const,
    label: "Member activity",
    description: "Get notified when members join or make changes",
  },
]

export function NotificationToggles({
  notifyTaskAssignments,
  notifyMaintenanceReminders,
  notifyMemberActivity,
}: {
  notifyTaskAssignments: boolean
  notifyMaintenanceReminders: boolean
  notifyMemberActivity: boolean
}) {
  const [, startTransition] = useTransition()

  const values = {
    notifyTaskAssignments,
    notifyMaintenanceReminders,
    notifyMemberActivity,
  }

  return (
    <div className="flex flex-col gap-4">
      {toggleItems.map((item) => (
        <div
          key={item.key}
          className="flex items-center justify-between rounded-md border px-4 py-3"
        >
          <div>
            <p className="text-sm font-medium">{item.label}</p>
            <p className="text-xs text-muted-foreground">
              {item.description}
            </p>
          </div>
          <Switch
            checked={values[item.key]}
            onCheckedChange={(checked) =>
              startTransition(() =>
                updateNotificationPreference(item.key, checked)
              )
            }
          />
        </div>
      ))}
    </div>
  )
}
```

**Step 4: Commit**

```bash
git add src/app/(app)/settings/notifications/ src/components/ui/switch.tsx
git commit -m "feat: add notifications settings page with toggle switches"
```

---

### Task 11: Lint and Verify

**Step 1: Run linter**

```bash
bun lint
```

Fix any errors introduced by the new code.

**Step 2: Run build**

```bash
bun build
```

Fix any type errors.

**Step 3: Commit any fixes**

```bash
git add -A
git commit -m "fix: resolve lint and build errors in settings feature"
```

Only commit if there were fixes needed.
