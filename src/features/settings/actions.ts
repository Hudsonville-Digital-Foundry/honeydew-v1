"use server"

import { redirect } from "next/navigation"
import { randomUUID } from "crypto"
import { eq, and } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/db"
import { homes, homeMembers, invites, userPreferences } from "@/db/schema"
import { requireAuth } from "@/lib/require-auth"
import { resend } from "@/lib/email"
import { verifyUnsubscribeToken } from "@/lib/unsubscribe"
import { InvitationEmail } from "@/emails/invitation"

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
    react: InvitationEmail({ inviterName: user.name, homeName: home.name, inviteUrl: `${process.env.NEXT_PUBLIC_APP_URL}/invite/${token}` }),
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

export async function unsubscribeFromReminders(token: string) {
  const payload = verifyUnsubscribeToken(token)
  if (!payload) throw new Error("Invalid or expired unsubscribe link")

  const existing = await db
    .select()
    .from(userPreferences)
    .where(
      and(
        eq(userPreferences.userId, payload.userId),
        eq(userPreferences.homeId, payload.homeId),
      )
    )
    .limit(1)

  if (existing[0]) {
    await db
      .update(userPreferences)
      .set({ notifyMaintenanceReminders: false, updatedAt: new Date() })
      .where(eq(userPreferences.id, existing[0].id))
  } else {
    await db.insert(userPreferences).values({
      userId: payload.userId,
      homeId: payload.homeId,
      notifyMaintenanceReminders: false,
    })
  }
}
