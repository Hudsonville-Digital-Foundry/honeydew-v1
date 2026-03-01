"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { randomUUID } from "crypto"
import { eq } from "drizzle-orm"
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
  address: string | undefined
  inviteEmails: string[]
}) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) redirect("/login")

  const validEmails = inviteEmails
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)

  // Collect invite tokens to send emails after the transaction
  const pendingEmails: { email: string; token: string; homeName: string }[] = []

  await db.transaction(async (tx) => {
    // 1. Create home
    const [home] = await tx
      .insert(homes)
      .values({
        name: name.trim(),
        address: address?.trim() || null,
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

    // 4. Insert invite records (no email sending here)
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

      pendingEmails.push({ email, token, homeName: home.name })
    }
  })

  // 5. Send emails after transaction commits (outside DB transaction)
  for (const { email, token, homeName } of pendingEmails) {
    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL!,
      to: email,
      subject: `${session.user.name} invited you to join their home on Honeydew`,
      html: `<p>${session.user.name} invited you to collaborate on <strong>${homeName}</strong> in Honeydew.</p><p><a href="${process.env.NEXT_PUBLIC_APP_URL}/invite/${token}">Accept invitation</a></p><p>This link expires in 7 days.</p>`,
    })
  }

  redirect("/dashboard")
}

export async function acceptInvite(token: string, _formData?: FormData) {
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
