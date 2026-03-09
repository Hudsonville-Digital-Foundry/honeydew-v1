import { NextRequest, NextResponse } from "next/server"
import { eq, and, lte, isNotNull, sql } from "drizzle-orm"
import { db } from "@/db"
import {
  maintenanceItems,
  maintenanceRemindersSent,
  homeMembers,
  userPreferences,
} from "@/db/schema"
import { resend } from "@/lib/email"
import { createUnsubscribeToken } from "@/lib/unsubscribe"
import { MaintenanceDigestEmail } from "@/emails/maintenance-digest"

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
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

  // 2. Get already-sent reminders to filter duplicates
  const alreadySent = await db.select().from(maintenanceRemindersSent)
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

  // 4. Get unsubscribed users
  const allPrefs = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.notifyMaintenanceReminders, false))
  const unsubscribedSet = new Set(
    allPrefs.map((p) => `${p.userId}:${p.homeId}`)
  )

  // 5. Group by target user (assignee or home owner)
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

  for (const { item, type } of itemsToNotify) {
    let targetUserId = item.assigneeId

    if (!targetUserId) {
      const owner = await db
        .select()
        .from(homeMembers)
        .where(
          and(
            eq(homeMembers.homeId, item.homeId),
            eq(homeMembers.role, "owner")
          )
        )
        .limit(1)
      if (!owner[0]) continue
      targetUserId = owner[0].userId
    }

    if (unsubscribedSet.has(`${targetUserId}:${item.homeId}`)) continue

    const digestKey = `${targetUserId}:${item.homeId}`

    if (!digestMap.has(digestKey)) {
      const [user] = await db.execute(
        sql`SELECT email, name FROM "user" WHERE id = ${targetUserId}`
      )
      if (!user) continue

      digestMap.set(digestKey, {
        userId: targetUserId,
        homeId: item.homeId,
        email: (user as { email: string; name: string }).email,
        userName: (user as { email: string; name: string }).name,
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

    for (const record of digest.sentRecords) {
      await db.insert(maintenanceRemindersSent).values({
        maintenanceItemId: record.maintenanceItemId,
        type: record.type,
      })
    }

    sentCount++
  }

  return NextResponse.json({ sent: sentCount })
}
