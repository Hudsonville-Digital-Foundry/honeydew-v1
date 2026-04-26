import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_DEFAULTS,
  type NotificationCategory,
  type NotificationChannel,
} from "@honeydew/core";
import * as schema from "@honeydew/db";
import { and, eq } from "drizzle-orm";
import { type EnqueueInput, type SenderResult, senders } from "./channels";
import { getDb } from "./db";
import type { Env } from "./types";

export async function enqueue(env: Env, input: EnqueueInput): Promise<SenderResult[]> {
  const db = getDb(env.DB);

  const [recipient] = await db
    .select({ id: schema.user.id, email: schema.user.email, name: schema.user.name })
    .from(schema.user)
    .where(eq(schema.user.id, input.userId))
    .limit(1);

  if (!recipient) return [];

  const prefRows = await db
    .select()
    .from(schema.notificationPreferences)
    .where(
      and(
        eq(schema.notificationPreferences.userId, input.userId),
        eq(schema.notificationPreferences.category, input.category),
      ),
    );

  const defaults =
    NOTIFICATION_DEFAULTS[input.category as NotificationCategory] ??
    ({ in_app: true, push: false, email: false } satisfies Record<NotificationChannel, boolean>);

  const enabled: Record<NotificationChannel, boolean> = { ...defaults };
  for (const row of prefRows) {
    if ((NOTIFICATION_CHANNELS as readonly string[]).includes(row.channel)) {
      enabled[row.channel as NotificationChannel] = row.enabled;
    }
  }

  const ctx = {
    env,
    input,
    recipient: {
      userId: recipient.id,
      email: recipient.email,
      name: recipient.name ?? null,
    },
  };

  const results: SenderResult[] = [];
  for (const channel of NOTIFICATION_CHANNELS) {
    if (!enabled[channel]) continue;
    try {
      results.push(await senders[channel](ctx));
    } catch (err) {
      results.push({
        channel,
        ok: false,
        attempted: 1,
        succeeded: 0,
        failed: 1,
        errors: [err instanceof Error ? err.message : String(err)],
      });
    }
  }

  return results;
}
