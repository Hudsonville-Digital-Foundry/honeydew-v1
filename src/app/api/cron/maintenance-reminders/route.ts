import { NextRequest, NextResponse } from "next/server"
import { eq, and, lte, isNotNull, inArray } from "drizzle-orm"
import { db } from "@/db"
import {
  maintenanceItems,
  maintenanceRemindersSent,
  homeMembers,
  userPreferences,
  user,
} from "@/db/schema"
import { resend } from "@/lib/email"
import { createUnsubscribeToken } from "@/lib/unsubscribe"
import { MaintenanceDigestEmail } from "@/emails/maintenance-digest"

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) {
    return NextResponse.json({ error: "Server misconfigured" }, { status: 500 })
  }
  const authHeader = request.headers.get("authorization")
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const now = new Date()
  const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000)

  // 1. Get all maintenance items due within 3 days or overdue
  const dueItems = await db
    .select()
    .from(maintenanceItems)
    .where(
      and(
        isNotNull(maintenanceItems.nextDueAt),
        lte(maintenanceItems.nextDueAt, threeDaysFromNow)
      )
    )

  if (dueItems.length === 0) {
    return NextResponse.json({ sent: 0 })
  }

  // 2. Get already-sent reminders for these items only
  const dueItemIds = dueItems.map((i) => i.id)
  const alreadySent = await db
    .select()
    .from(maintenanceRemindersSent)
    .where(inArray(maintenanceRemindersSent.maintenanceItemId, dueItemIds))
  const sentSet = new Set(
    alreadySent.map((r) => `${r.maintenanceItemId}:${r.type}`)
  )

  // 3. Classify items and filter out already-sent
  type ItemWithType = {
    item: (typeof dueItems)[number]
    type: "upcoming" | "overdue"
  }

  const itemsToNotify: ItemWithType[] = []
  for (const item of dueItems) {
    const isOverdue = item.nextDueAt! < now
    if (isOverdue && !sentSet.has(`${item.id}:overdue`)) {
      itemsToNotify.push({ item, type: "overdue" })
    } else if (!isOverdue && !sentSet.has(`${item.id}:upcoming`)) {
      itemsToNotify.push({ item, type: "upcoming" })
    }
  }

  if (itemsToNotify.length === 0) {
    return NextResponse.json({ sent: 0 })
  }

  // 4. Batch-fetch home owners for items without assignees
  const homeIdsNeedingOwner = [
    ...new Set(
      itemsToNotify
        .filter(({ item }) => !item.assigneeId)
        .map(({ item }) => item.homeId)
    ),
  ]
  const ownerMap = new Map<string, string>()
  if (homeIdsNeedingOwner.length > 0) {
    const owners = await db
      .select()
      .from(homeMembers)
      .where(
        and(
          inArray(homeMembers.homeId, homeIdsNeedingOwner),
          eq(homeMembers.role, "owner")
        )
      )
    for (const owner of owners) {
      ownerMap.set(owner.homeId, owner.userId)
    }
  }

  // 5. Group by target user
  type UserDigest = {
    userId: string
    homeId: string
    email: string
    userName: string
    overdueItems: { title: string; dueLabel: string }[]
    upcomingItems: { title: string; dueLabel: string }[]
    sentRecords: { maintenanceItemId: string; type: "upcoming" | "overdue" }[]
  }

  const digestMap = new Map<string, UserDigest>()

  // Collect all target user IDs first, then batch-fetch user details
  const candidateItems: { item: (typeof dueItems)[number]; type: "upcoming" | "overdue"; targetUserId: string }[] = []
  for (const { item, type } of itemsToNotify) {
    const targetUserId = item.assigneeId ?? ownerMap.get(item.homeId)
    if (!targetUserId) continue
    candidateItems.push({ item, type, targetUserId })
  }

  if (candidateItems.length === 0) {
    return NextResponse.json({ sent: 0 })
  }

  // Scope unsubscribe check to only relevant homeIds
  const relevantHomeIds = [...new Set(candidateItems.map((c) => c.item.homeId))]
  const unsubPrefs = await db
    .select({ userId: userPreferences.userId, homeId: userPreferences.homeId })
    .from(userPreferences)
    .where(
      and(
        eq(userPreferences.notifyMaintenanceReminders, false),
        inArray(userPreferences.homeId, relevantHomeIds)
      )
    )
  const unsubscribedSet = new Set(unsubPrefs.map((p) => `${p.userId}:${p.homeId}`))

  const pendingItems = candidateItems.filter(
    ({ item, targetUserId }) => !unsubscribedSet.has(`${targetUserId}:${item.homeId}`)
  )

  // Batch-fetch user emails and names
  const uniqueUserIds = [...new Set(pendingItems.map((p) => p.targetUserId))]
  const userLookup = new Map<string, { email: string; name: string }>()
  if (uniqueUserIds.length > 0) {
    const users = await db
      .select({ id: user.id, email: user.email, name: user.name })
      .from(user)
      .where(inArray(user.id, uniqueUserIds))
    for (const u of users) {
      userLookup.set(u.id, { email: u.email, name: u.name })
    }
  }

  for (const { item, type, targetUserId } of pendingItems) {
    const user = userLookup.get(targetUserId)
    if (!user) continue

    const digestKey = `${targetUserId}:${item.homeId}`

    if (!digestMap.has(digestKey)) {
      digestMap.set(digestKey, {
        userId: targetUserId,
        homeId: item.homeId,
        email: user.email,
        userName: user.name,
        overdueItems: [],
        upcomingItems: [],
        sentRecords: [],
      })
    }

    const digest = digestMap.get(digestKey)!
    const daysUntil = Math.ceil(
      (item.nextDueAt!.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    )
    const dueLabel =
      daysUntil < 0
        ? `${Math.abs(daysUntil)} day${Math.abs(daysUntil) === 1 ? "" : "s"} overdue`
        : daysUntil === 0
          ? "Due today"
          : `Due in ${daysUntil} day${daysUntil === 1 ? "" : "s"}`

    if (type === "overdue") {
      digest.overdueItems.push({ title: item.title, dueLabel })
    } else {
      digest.upcomingItems.push({ title: item.title, dueLabel })
    }
    digest.sentRecords.push({ maintenanceItemId: item.id, type })
  }

  // 6. Send digest emails
  let sentCount = 0
  for (const digest of digestMap.values()) {
    if (
      digest.overdueItems.length === 0 &&
      digest.upcomingItems.length === 0
    )
      continue

    const unsubscribeToken = createUnsubscribeToken({
      userId: digest.userId,
      homeId: digest.homeId,
    })
    const unsubscribeUrl = `${process.env.NEXT_PUBLIC_APP_URL}/unsubscribe?token=${unsubscribeToken}`
    const totalItems = digest.overdueItems.length + digest.upcomingItems.length

    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL!,
      to: digest.email,
      subject: `Honeydew: ${totalItems} maintenance item${totalItems === 1 ? "" : "s"} need${totalItems === 1 ? "s" : ""} attention`,
      react: MaintenanceDigestEmail({
        userName: digest.userName?.split(" ")[0] ?? "there",
        overdueItems: digest.overdueItems,
        upcomingItems: digest.upcomingItems,
        unsubscribeUrl,
      }),
    })

    await db
      .insert(maintenanceRemindersSent)
      .values(digest.sentRecords.map((r) => ({
        maintenanceItemId: r.maintenanceItemId,
        type: r.type,
      })))
      .onConflictDoNothing()

    sentCount++
  }

  return NextResponse.json({ sent: sentCount })
}
