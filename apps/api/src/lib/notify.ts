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

// User-supplied titles flow to lock screens via push — keep them short and
// don't surface arbitrary user input verbatim.
const MAX_TITLE_LEN = 80;
const MAX_BODY_LEN = 160;
// Cap fan-out so a 50-person org doesn't trigger 49 push round-trips per write.
// Recipients beyond the cap still see the activity in the weekly digest.
const MAX_RECIPIENTS = 25;

function clip(s: string | undefined, max: number): string | undefined {
  if (!s) return s;
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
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
  if (recipients.length === 0) return;

  const fanout = recipients.slice(0, MAX_RECIPIENTS);
  const title = clip(args.title, MAX_TITLE_LEN) ?? args.title;
  const body = clip(args.body, MAX_BODY_LEN);

  await Promise.all(
    fanout.map((userId) =>
      env.NOTIFICATIONS.enqueue({
        userId,
        homeId: args.homeId,
        category: "member_activity",
        title,
        body,
        link: args.link,
      }).catch(() => {
        // Notification failures must not break the user-facing write.
      }),
    ),
  );
}
