import * as schema from "@honeydew/db";
import { getDb } from "../db";
import type { ChannelSender } from "./types";

const VALID_CATEGORIES = new Set([
  "task_due",
  "maintenance_due",
  "invitation",
  "weekly_digest",
  "member_activity",
]);

type StoredCategory =
  | "task_due"
  | "maintenance_due"
  | "invitation"
  | "weekly_digest"
  | "member_activity";

export const sendInAppChannel: ChannelSender = async ({ env, input }) => {
  if (!VALID_CATEGORIES.has(input.category)) {
    return {
      channel: "in_app",
      ok: false,
      attempted: 1,
      succeeded: 0,
      failed: 1,
      errors: [`Unknown category: ${input.category}`],
    };
  }

  try {
    const db = getDb(env.DB);
    await db.insert(schema.notifications).values({
      userId: input.userId,
      homeId: input.homeId ?? null,
      category: input.category as StoredCategory,
      title: input.title,
      body: input.body ?? null,
      link: input.link ?? null,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
    });
    return { channel: "in_app", ok: true, attempted: 1, succeeded: 1, failed: 0 };
  } catch (err) {
    return {
      channel: "in_app",
      ok: false,
      attempted: 1,
      succeeded: 0,
      failed: 1,
      errors: [err instanceof Error ? err.message : String(err)],
    };
  }
};
