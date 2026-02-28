# Onboarding Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a 3-step onboarding wizard that creates a user's home, seeds a default maintenance schedule, and optionally invites household members via email.

**Architecture:** Single client component at `/onboarding` with `step: 1 | 2 | 3` state. On "Finish setup" a single server action runs all DB writes in a Drizzle transaction and sends invite emails. Invited users follow a `/invite/[token]` link that auto-accepts if logged in or redirects to `/register?invite=[token]` if not.

**Tech Stack:** Next.js Server Actions, Drizzle ORM (Neon), Better Auth, Resend, shadcn/ui (radix-mira)

---

### Task 1: invites schema + migration

**Files:**
- Create: `src/db/schema/invites.ts`
- Modify: `src/db/schema/index.ts`

**Step 1: Create the invites schema**

```ts
// src/db/schema/invites.ts
import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core"
import { homes } from "./homes"

export const invites = pgTable("invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  homeId: uuid("home_id")
    .notNull()
    .references(() => homes.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  token: text("token").notNull().unique(),
  role: text("role", { enum: ["owner", "member", "guest"] })
    .notNull()
    .default("member"),
  expiresAt: timestamp("expires_at").notNull(),
  acceptedAt: timestamp("accepted_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})
```

**Step 2: Export from schema index**

Add `export * from "./invites"` to `src/db/schema/index.ts` alongside the existing exports.

**Step 3: Generate and run migration**

```bash
bun db:generate
bun db:migrate
```

Expected: new migration SQL file created and applied to Neon. Verify the `invites` table appears in Drizzle Studio (`bun db:studio`).

**Step 4: Commit**

```bash
git add src/db/schema/invites.ts src/db/schema/index.ts src/db/migrations/
git commit -m "feat(db): add invites schema and migration"
```

---

### Task 2: Default maintenance items

**Files:**
- Create: `src/features/home/default-maintenance.ts`

**Step 1: Create the default items array**

Note: `intervalType` must match the `maintenance_items` schema enum: `"days" | "months" | "seasonal"`. `season` must be `"spring" | "summer" | "fall" | "winter" | null`.

```ts
// src/features/home/default-maintenance.ts
export interface DefaultMaintenanceItem {
  title: string
  description: string | null
  intervalType: "days" | "months" | "seasonal"
  intervalValue: number | null
  season: "spring" | "summer" | "fall" | "winter" | null
}

export const DEFAULT_MAINTENANCE_ITEMS: DefaultMaintenanceItem[] = [
  {
    title: "Replace HVAC air filter",
    description: "Check monthly, replace every 1–3 months depending on filter type.",
    intervalType: "months",
    intervalValue: 3,
    season: null,
  },
  {
    title: "Test smoke & CO detectors",
    description: "Press test button on each unit.",
    intervalType: "months",
    intervalValue: 6,
    season: null,
  },
  {
    title: "Clean dryer vent",
    description: "A clogged dryer vent is a fire hazard.",
    intervalType: "months",
    intervalValue: 12,
    season: null,
  },
  {
    title: "Flush water heater",
    description: "Drain sediment to extend water heater life.",
    intervalType: "months",
    intervalValue: 12,
    season: null,
  },
  {
    title: "Deep clean refrigerator coils",
    description: "Dirty coils reduce efficiency and shorten appliance life.",
    intervalType: "months",
    intervalValue: 12,
    season: null,
  },
  {
    title: "Inspect roof",
    description: "Look for damaged shingles, flashing, or signs of leaks.",
    intervalType: "months",
    intervalValue: 12,
    season: null,
  },
  {
    title: "Service HVAC system",
    description: "Schedule a professional tune-up before peak season.",
    intervalType: "seasonal",
    intervalValue: null,
    season: "spring",
  },
  {
    title: "Clean gutters",
    description: "Remove leaves and debris to prevent water damage.",
    intervalType: "seasonal",
    intervalValue: null,
    season: "fall",
  },
  {
    title: "Check weatherstripping & caulking",
    description: "Inspect doors and windows for air leaks before winter.",
    intervalType: "seasonal",
    intervalValue: null,
    season: "fall",
  },
  {
    title: "Reverse ceiling fan direction",
    description: "Clockwise in winter pushes warm air down; counter-clockwise in summer.",
    intervalType: "seasonal",
    intervalValue: null,
    season: "winter",
  },
]
```

**Step 2: Commit**

```bash
git add src/features/home/default-maintenance.ts
git commit -m "feat(home): add default maintenance schedule items"
```

---

### Task 3: `completeOnboarding` server action

**Files:**
- Create: `src/features/home/actions.ts`

**Step 1: Create the actions file**

```ts
// src/features/home/actions.ts
"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { randomUUID } from "crypto"
import { auth } from "@/lib/auth"
import { db } from "@/db"
import { homes, homeMembers, maintenanceItems, invites } from "@/db/schema"
import { resend } from "@/lib/email"
import { DEFAULT_MAINTENANCE_ITEMS } from "./default-maintenance"

export async function completeOnboarding({
  name,
  address,
  inviteEmails,
}: {
  name: string
  address: string
  inviteEmails: string[]
}) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) redirect("/login")

  await db.transaction(async (tx) => {
    // 1. Create home
    const [home] = await tx
      .insert(homes)
      .values({
        name: name.trim(),
        address: address.trim() || null,
      })
      .returning()

    // 2. Add owner
    await tx.insert(homeMembers).values({
      homeId: home.id,
      userId: session.user.id,
      role: "owner",
    })

    // 3. Seed default maintenance items
    await tx.insert(maintenanceItems).values(
      DEFAULT_MAINTENANCE_ITEMS.map((item) => ({
        homeId: home.id,
        title: item.title,
        description: item.description,
        intervalType: item.intervalType,
        intervalValue: item.intervalValue,
        season: item.season,
      }))
    )

    // 4. Create invite records and send emails
    const validEmails = inviteEmails
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)

    for (const email of validEmails) {
      const token = randomUUID()
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

      await tx.insert(invites).values({
        homeId: home.id,
        email,
        token,
        role: "member",
        expiresAt,
      })

      await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL!,
        to: email,
        subject: `${session.user.name} invited you to join their home on Honeydew`,
        html: `<p>${session.user.name} invited you to collaborate on <strong>${home.name}</strong> in Honeydew.</p><p><a href="${process.env.NEXT_PUBLIC_APP_URL}/invite/${token}">Accept invitation</a></p><p>This link expires in 7 days.</p>`,
      })
    }
  })

  redirect("/dashboard")
}
```

**Step 2: Verify build**

```bash
bun run build
```

Expected: compiles without errors.

**Step 3: Commit**

```bash
git add src/features/home/actions.ts
git commit -m "feat(home): add completeOnboarding server action"
```

---

### Task 4: `acceptInvite` server action

**Files:**
- Modify: `src/features/home/actions.ts`

**Step 1: Add the acceptInvite action**

Append to `src/features/home/actions.ts` (add new imports at top too):

New imports needed at top of file:
```ts
import { eq } from "drizzle-orm"
```

Append this function:

```ts
export async function acceptInvite(token: string) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) redirect(`/register?invite=${token}`)

  const invite = await db.query.invites.findFirst({
    where: eq(invites.token, token),
  })

  if (!invite) redirect("/login?error=invalid-invite")
  if (invite.acceptedAt) redirect("/dashboard")
  if (invite.expiresAt < new Date()) redirect("/login?error=expired-invite")

  await db.transaction(async (tx) => {
    await tx.insert(homeMembers).values({
      homeId: invite.homeId,
      userId: session.user.id,
      role: invite.role as "owner" | "member" | "guest",
    })

    await tx
      .update(invites)
      .set({ acceptedAt: new Date() })
      .where(eq(invites.token, token))
  })

  redirect("/dashboard")
}
```

**Step 2: Verify build**

```bash
bun run build
```

**Step 3: Commit**

```bash
git add src/features/home/actions.ts
git commit -m "feat(home): add acceptInvite server action"
```

---

### Task 5: Onboarding wizard page

**Files:**
- Create: `src/app/(auth)/onboarding/page.tsx`

The `(auth)` layout wraps this in a centered card (`max-w-sm`). The page is already protected by `middleware.ts`. `requireAuth()` redirects here when a user has no `home_members` row.

**Step 1: Create the wizard**

```tsx
// src/app/(auth)/onboarding/page.tsx
"use client"

import { useState } from "react"
import { completeOnboarding } from "@/features/home/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel, FieldError } from "@/components/ui/field"
import { DEFAULT_MAINTENANCE_ITEMS } from "@/features/home/default-maintenance"

type Step = 1 | 2 | 3

export default function OnboardingPage() {
  const [step, setStep] = useState<Step>(1)
  const [name, setName] = useState("")
  const [address, setAddress] = useState("")
  const [inviteEmails, setInviteEmails] = useState<string[]>([""])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  function updateEmail(index: number, value: string) {
    const updated = [...inviteEmails]
    updated[index] = value
    setInviteEmails(updated)
  }

  async function finish(emails: string[]) {
    setLoading(true)
    setError("")
    try {
      await completeOnboarding({ name, address, inviteEmails: emails })
    } catch {
      setError("Something went wrong. Please try again.")
      setLoading(false)
    }
  }

  if (step === 1) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-1 text-center">
          <span className="text-2xl font-bold tracking-tight">🍈 Honeydew</span>
          <p className="text-muted-foreground text-sm mt-1">Step 1 of 3</p>
          <h1 className="text-lg font-semibold">Name your home</h1>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) setStep(2)
          }}
          className="flex flex-col gap-4"
        >
          <Field>
            <FieldLabel>Home name</FieldLabel>
            <Input
              type="text"
              placeholder="The Smith House"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </Field>

          <Field>
            <FieldLabel>
              Address{" "}
              <span className="text-muted-foreground font-normal">
                (optional)
              </span>
            </FieldLabel>
            <Input
              type="text"
              placeholder="123 Main St, Springfield, IL"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </Field>

          <Button type="submit" size="lg">
            Continue →
          </Button>
        </form>
      </div>
    )
  }

  if (step === 2) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-1 text-center">
          <span className="text-2xl font-bold tracking-tight">🍈 Honeydew</span>
          <p className="text-muted-foreground text-sm mt-1">Step 2 of 3</p>
          <h1 className="text-lg font-semibold">Your maintenance schedule</h1>
          <p className="text-muted-foreground text-sm">
            Here&apos;s what we&apos;ll set up for you
          </p>
        </div>

        <ul className="flex flex-col gap-2">
          {DEFAULT_MAINTENANCE_ITEMS.map((item) => (
            <li key={item.title} className="flex items-start gap-2 text-sm">
              <span className="text-muted-foreground mt-0.5 shrink-0">•</span>
              <span>
                <span className="font-medium">{item.title}</span>
                <span className="text-muted-foreground ml-1">
                  {item.intervalType === "seasonal"
                    ? `— every ${item.season}`
                    : `— every ${item.intervalValue} ${item.intervalType}`}
                </span>
              </span>
            </li>
          ))}
        </ul>

        <div className="flex gap-2">
          <Button
            variant="outline"
            size="lg"
            onClick={() => setStep(1)}
            className="flex-1"
          >
            ← Back
          </Button>
          <Button size="lg" onClick={() => setStep(3)} className="flex-1">
            Continue →
          </Button>
        </div>
      </div>
    )
  }

  // Step 3
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-1 text-center">
        <span className="text-2xl font-bold tracking-tight">🍈 Honeydew</span>
        <p className="text-muted-foreground text-sm mt-1">Step 3 of 3</p>
        <h1 className="text-lg font-semibold">Invite household members</h1>
        <p className="text-muted-foreground text-sm">
          Add collaborators to your home
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {inviteEmails.map((email, i) => (
          <Field key={i}>
            <FieldLabel>
              {i === 0 ? "Email address" : `Email address ${i + 1}`}
            </FieldLabel>
            <Input
              type="email"
              placeholder="partner@example.com"
              value={email}
              onChange={(e) => updateEmail(i, e.target.value)}
              autoFocus={i === 0}
            />
          </Field>
        ))}

        <button
          type="button"
          onClick={() => setInviteEmails([...inviteEmails, ""])}
          className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground transition-colors w-fit"
        >
          + Add another
        </button>
      </div>

      {error && <FieldError>{error}</FieldError>}

      <div className="flex flex-col gap-2">
        <Button
          size="lg"
          onClick={() => finish(inviteEmails)}
          disabled={loading}
        >
          {loading ? "Setting up your home..." : "Finish setup"}
        </Button>
        <button
          type="button"
          onClick={() => finish([])}
          disabled={loading}
          className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground transition-colors"
        >
          Skip for now
        </button>
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={() => setStep(2)}
          className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground transition-colors"
        >
          ← Back
        </button>
      </div>
    </div>
  )
}
```

**Step 2: Verify build and route**

```bash
bun run build
```

Expected: `/onboarding` appears in the route listing.

**Step 3: Commit**

```bash
git add src/app/\(auth\)/onboarding/
git commit -m "feat: add onboarding wizard (3-step: home, schedule preview, invites)"
```

---

### Task 6: `/invite/[token]` acceptance page

**Files:**
- Create: `src/app/invite/[token]/page.tsx`

This page does NOT use the `(auth)` layout — it has its own centered layout. It is NOT in the middleware protected list (unauthenticated users need to reach it).

**Step 1: Create the page**

```tsx
// src/app/invite/[token]/page.tsx
import { redirect } from "next/navigation"
import { eq } from "drizzle-orm"
import { headers } from "next/headers"
import { auth } from "@/lib/auth"
import { db } from "@/db"
import { invites, homes } from "@/db/schema"
import { acceptInvite } from "@/features/home/actions"
import { Button } from "@/components/ui/button"

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params

  const invite = await db.query.invites.findFirst({
    where: eq(invites.token, token),
  })

  if (!invite || invite.expiresAt < new Date()) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40">
        <div className="w-full max-w-sm flex flex-col gap-4 text-center p-4">
          <span className="text-2xl font-bold tracking-tight">🍈 Honeydew</span>
          <p className="text-sm text-muted-foreground">
            This invite link is invalid or has expired.
          </p>
        </div>
      </div>
    )
  }

  if (invite.acceptedAt) {
    redirect("/dashboard")
  }

  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) {
    redirect(`/register?invite=${token}`)
  }

  const home = await db.query.homes.findFirst({
    where: eq(homes.id, invite.homeId),
  })

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40">
      <div className="w-full max-w-sm flex flex-col gap-6 text-center p-4">
        <span className="text-2xl font-bold tracking-tight">🍈 Honeydew</span>
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-semibold">You&apos;ve been invited</h1>
          <p className="text-sm text-muted-foreground">
            Join <strong>{home?.name}</strong> on Honeydew
          </p>
        </div>
        <form action={acceptInvite.bind(null, token)}>
          <Button type="submit" size="lg" className="w-full">
            Accept invitation
          </Button>
        </form>
      </div>
    </div>
  )
}
```

Note: `acceptInvite.bind(null, token)` prepends `token` before the `FormData` arg. The current `acceptInvite(token: string)` signature needs a second `_formData: FormData` param to be used as a form action. Update the signature in `actions.ts`:

```ts
// Change:
export async function acceptInvite(token: string) {
// To:
export async function acceptInvite(token: string, _formData?: FormData) {
```

**Step 2: Verify build**

```bash
bun run build
```

Expected: `/invite/[token]` appears in the route listing.

**Step 3: Commit**

```bash
git add src/app/invite/ src/features/home/actions.ts
git commit -m "feat: add invite acceptance page and fix acceptInvite form action signature"
```

---

### Task 7: Update register page for invite token

**Files:**
- Modify: `src/app/(auth)/register/page.tsx`

When a user arrives at `/register?invite=[token]`, after successful sign-up they should automatically accept the invite and land on `/dashboard` instead of `/onboarding`.

**Step 1: Update the register page**

The page is already a client component. Add `useSearchParams` to read the token, and call `acceptInvite` after successful sign-up if a token is present.

Replace the full file content:

```tsx
"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { authClient } from "@/lib/auth-client"
import { acceptInvite } from "@/features/home/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel, FieldError } from "@/components/ui/field"

export default function RegisterPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const inviteToken = searchParams.get("invite")

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setLoading(true)

    const { error } = await authClient.signUp.email({
      name,
      email,
      password,
      callbackURL: inviteToken ? `/invite/${inviteToken}` : "/onboarding",
    })

    if (error) {
      setError(error.message ?? "Something went wrong")
      setLoading(false)
    } else if (inviteToken) {
      await acceptInvite(inviteToken)
    } else {
      router.push("/onboarding")
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-1 text-center">
        <span className="text-2xl font-bold tracking-tight">🍈 Honeydew</span>
        <h1 className="mt-1 text-lg font-semibold">Create your account</h1>
        <p className="text-muted-foreground text-sm">
          {inviteToken ? "Create an account to accept your invitation" : "Start organizing your home"}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field>
          <FieldLabel>Name</FieldLabel>
          <Input
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />
        </Field>

        <Field>
          <FieldLabel>Email</FieldLabel>
          <Input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>

        <Field>
          <FieldLabel>Password</FieldLabel>
          <Input
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />
        </Field>

        {error && <FieldError>{error}</FieldError>}

        <Button type="submit" size="lg" disabled={loading}>
          {loading ? "Creating account..." : "Create account"}
        </Button>
      </form>

      <div className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href={inviteToken ? `/login?callbackUrl=/invite/${inviteToken}` : "/login"}
          className="underline underline-offset-4 transition-colors hover:text-foreground"
        >
          Sign in
        </Link>
      </div>
    </div>
  )
}
```

**Step 2: Verify build**

```bash
bun run build
```

Expected: clean build, all routes present.

**Step 3: Commit and push**

```bash
git add src/app/\(auth\)/register/page.tsx
git commit -m "feat(auth): handle invite token on register page"
git push
```

---

## Summary

| Task | File(s) | What it does |
|---|---|---|
| 1 | `schema/invites.ts` | New invites table + migration |
| 2 | `features/home/default-maintenance.ts` | 10 default maintenance items |
| 3 | `features/home/actions.ts` | `completeOnboarding` server action |
| 4 | `features/home/actions.ts` | `acceptInvite` server action |
| 5 | `(auth)/onboarding/page.tsx` | 3-step wizard client component |
| 6 | `invite/[token]/page.tsx` | Invite acceptance page |
| 7 | `(auth)/register/page.tsx` | Handle `?invite` token on sign-up |
