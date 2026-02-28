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
