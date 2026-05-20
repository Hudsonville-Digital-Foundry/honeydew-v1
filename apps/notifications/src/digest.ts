import { getCurrentSeason, getSeasonalTasks } from "@honeydew/core";
import {
  documents,
  homes,
  inventoryItems,
  maintenanceCompletions,
  maintenanceItems,
  member,
  tasks,
  user,
  warranties,
} from "@honeydew/db";
import { and, count, eq, gte, inArray, isNotNull, lt, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { Env, HomeDigest, HomeDigestContent, UserDigest } from "./types";

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export async function buildAllDigests(
  env: Env,
): Promise<{ digests: HomeDigest[]; skipped: number }> {
  const db = drizzle(env.DB);
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 86400000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);

  const allHomes = await db
    .select({
      id: homes.id,
      name: homes.name,
      climateZone: homes.climateZone,
      organizationId: homes.organizationId,
    })
    .from(homes);

  const digests: HomeDigest[] = [];
  let skipped = 0;

  for (const home of allHomes) {
    // Members: org plugin's `member` table joins to `user` for the recipient
    // address. Every member of the home's organization receives the digest.
    const memberRows = await db
      .select({ userId: user.id, email: user.email, name: user.name })
      .from(member)
      .innerJoin(user, eq(member.userId, user.id))
      .where(eq(member.organizationId, home.organizationId));

    // Overdue maintenance: nextDueAt < now and nextDueAt is not null
    const overdueRows = await db
      .select({ title: maintenanceItems.title, nextDueAt: maintenanceItems.nextDueAt })
      .from(maintenanceItems)
      .where(
        and(
          eq(maintenanceItems.homeId, home.id),
          isNotNull(maintenanceItems.nextDueAt),
          lt(maintenanceItems.nextDueAt, now),
        ),
      );

    // Due this week: nextDueAt between now and now+7d
    const dueThisWeekRows = await db
      .select({ title: maintenanceItems.title, nextDueAt: maintenanceItems.nextDueAt })
      .from(maintenanceItems)
      .where(
        and(
          eq(maintenanceItems.homeId, home.id),
          isNotNull(maintenanceItems.nextDueAt),
          gte(maintenanceItems.nextDueAt, now),
          lte(maintenanceItems.nextDueAt, sevenDaysFromNow),
        ),
      );

    // Open tasks with due dates (status in ['todo','in_progress'], dueDate <= now+7d)
    const openTaskRows = await db
      .select({ title: tasks.title, dueDate: tasks.dueDate })
      .from(tasks)
      .where(
        and(
          eq(tasks.homeId, home.id),
          inArray(tasks.status, ["todo", "in_progress"]),
          isNotNull(tasks.dueDate),
          lte(tasks.dueDate, sevenDaysFromNow),
        ),
      );

    // Recent completions: last 7 days, join with maintenanceItems for title
    const recentCompletionRows = await db
      .select({
        title: maintenanceItems.title,
        completedAt: maintenanceCompletions.completedAt,
      })
      .from(maintenanceCompletions)
      .innerJoin(maintenanceItems, eq(maintenanceCompletions.itemId, maintenanceItems.id))
      .where(
        and(
          eq(maintenanceCompletions.homeId, home.id),
          gte(maintenanceCompletions.completedAt, sevenDaysAgo),
        ),
      );

    // Expiring warranties (next 90 days + expired last 30 days)
    const ninetyDaysFromNow = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const warrantyRows = await db
      .select({
        warrantyName: warranties.name,
        expiresAt: warranties.expiresAt,
        itemName: inventoryItems.name,
      })
      .from(warranties)
      .innerJoin(inventoryItems, eq(warranties.inventoryItemId, inventoryItems.id))
      .where(
        and(
          eq(warranties.homeId, home.id),
          gte(warranties.expiresAt, thirtyDaysAgo),
          lte(warranties.expiresAt, ninetyDaysFromNow),
        ),
      )
      .orderBy(warranties.expiresAt);

    const expiringWarranties = warrantyRows.map((w) => ({
      itemName: w.itemName,
      warrantyName: w.warrantyName,
      daysUntil: Math.round(((w.expiresAt as Date).getTime() - now.getTime()) / 86400000),
    }));

    // Stats
    const [inventoryCountRow] = await db
      .select({ value: count() })
      .from(inventoryItems)
      .where(eq(inventoryItems.homeId, home.id));

    const [maintenanceCountRow] = await db
      .select({ value: count() })
      .from(maintenanceItems)
      .where(eq(maintenanceItems.homeId, home.id));

    const [documentCountRow] = await db
      .select({ value: count() })
      .from(documents)
      .where(eq(documents.homeId, home.id));

    // Build typed arrays
    const overdue = overdueRows.map((row) => ({
      title: row.title,
      daysOverdue: Math.ceil((now.getTime() - (row.nextDueAt as Date).getTime()) / 86400000),
    }));

    const dueThisWeek = dueThisWeekRows.map((row) => ({
      title: row.title,
      dueDay: DAY_NAMES[(row.nextDueAt as Date).getDay()],
    }));

    const openTasks = openTaskRows.map((row) => {
      const dueDate = row.dueDate as Date;
      const dueLabel: string | null = dueDate < now ? "Overdue" : DAY_NAMES[dueDate.getDay()];
      return { title: row.title, dueLabel };
    });

    const recentCompletions = recentCompletionRows.map((row) => ({
      title: row.title,
      completedAt: row.completedAt as Date,
    }));

    // Seasonal tasks (only during first 3 weeks of season transition months)
    const seasonStartMonths = [2, 5, 8, 11]; // Mar, Jun, Sep, Dec (0-indexed)
    const currentMonth = now.getMonth();
    const dayOfMonth = now.getDate();
    const isSeasonTransition = seasonStartMonths.includes(currentMonth) && dayOfMonth <= 21;

    let seasonalTasks: { title: string; description: string }[] = [];
    if (isSeasonTransition && home.climateZone) {
      const season = getCurrentSeason();
      const seasonTasks = getSeasonalTasks(season, home.climateZone as string);
      seasonalTasks = seasonTasks
        .slice(0, 4)
        .map((t) => ({ title: t.title, description: t.description }));
    }

    // Skip homes where all five content arrays are empty
    if (
      overdue.length === 0 &&
      dueThisWeek.length === 0 &&
      openTasks.length === 0 &&
      recentCompletions.length === 0 &&
      expiringWarranties.length === 0
    ) {
      skipped++;
      continue;
    }

    digests.push({
      home: { id: home.id, name: home.name },
      members: memberRows,
      overdue,
      dueThisWeek,
      openTasks,
      recentCompletions,
      expiringWarranties,
      stats: {
        inventoryCount: inventoryCountRow?.value ?? 0,
        maintenanceCount: maintenanceCountRow?.value ?? 0,
        documentCount: documentCountRow?.value ?? 0,
      },
      seasonalTasks,
    });
  }

  return { digests, skipped };
}

/**
 * Pivot the per-home digests by recipient so each user gets a single email
 * bundling every home they belong to. A user in N homes used to get N emails;
 * after this they get one with N labeled sections.
 */
export function groupDigestsByUser(digests: HomeDigest[]): UserDigest[] {
  const byUser = new Map<string, UserDigest>();

  for (const digest of digests) {
    const content: HomeDigestContent = {
      home: digest.home,
      overdue: digest.overdue,
      dueThisWeek: digest.dueThisWeek,
      openTasks: digest.openTasks,
      recentCompletions: digest.recentCompletions,
      expiringWarranties: digest.expiringWarranties,
      stats: digest.stats,
      seasonalTasks: digest.seasonalTasks,
    };

    let recipientCount = 0;
    for (const member of digest.members) {
      if (!member.email) continue;
      recipientCount += 1;
      const existing = byUser.get(member.userId);
      if (existing) {
        existing.homes.push(content);
      } else {
        byUser.set(member.userId, {
          recipient: { userId: member.userId, email: member.email, name: member.name },
          homes: [content],
        });
      }
    }

    if (recipientCount === 0) {
      // Home has digest-worthy content but no emailable members — the digest
      // is built and then dropped. Visible via a structured log so it can be
      // alerted on (likely indicates a stale member row or missing user.email).
      console.warn(
        JSON.stringify({
          event: "digest.home.no_recipients",
          homeId: digest.home.id,
          homeName: digest.home.name,
          memberCount: digest.members.length,
        }),
      );
    }
  }

  return Array.from(byUser.values());
}

export async function buildUserDigests(
  env: Env,
): Promise<{ userDigests: UserDigest[]; homesProcessed: number; homesSkipped: number }> {
  const { digests, skipped } = await buildAllDigests(env);
  return {
    userDigests: groupDigestsByUser(digests),
    homesProcessed: digests.length,
    homesSkipped: skipped,
  };
}
