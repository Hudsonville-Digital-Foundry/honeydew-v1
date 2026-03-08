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
