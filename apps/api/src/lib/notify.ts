import * as schema from "@honeydew/db";
import { eq } from "drizzle-orm";
import type { Env } from "../types";
import { getDb } from "./db";

export async function getOtherHouseholdMembers(
  env: Env,
  homeId: string,
  actorUserId: string,
): Promise<string[]> {
  const db = getDb(env.DB);
  const [home] = await db
    .select({ organizationId: schema.homes.organizationId })
    .from(schema.homes)
    .where(eq(schema.homes.id, homeId))
    .limit(1);
  if (!home) return [];

  const members = await db
    .select({ userId: schema.member.userId })
    .from(schema.member)
    .where(eq(schema.member.organizationId, home.organizationId));

  return members.map((m) => m.userId).filter((id) => id !== actorUserId);
}

export async function notifyMemberActivity(
  env: Env,
  args: {
    actorUserId: string;
    homeId: string;
    title: string;
    body?: string;
    link?: string;
  },
): Promise<void> {
  const recipients = await getOtherHouseholdMembers(env, args.homeId, args.actorUserId);
  // Cap fan-out — avoid blast in large orgs.
  if (recipients.length === 0 || recipients.length > 10) return;

  await Promise.all(
    recipients.map((userId) =>
      env.NOTIFICATIONS.enqueue({
        userId,
        homeId: args.homeId,
        category: "member_activity",
        title: args.title,
        body: args.body,
        link: args.link,
      }).catch(() => {
        // Notification failures must not break the user-facing write.
      }),
    ),
  );
}
