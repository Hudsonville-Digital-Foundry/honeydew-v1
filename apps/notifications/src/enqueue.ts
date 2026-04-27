import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_DEFAULTS,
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

  // Cast indirectly so a stray category from the DB (outside the TS enum) is
  // caught at runtime rather than silently forcing channels on.
  const defaults = (NOTIFICATION_DEFAULTS as Record<string, Record<NotificationChannel, boolean>>)[
    input.category
  ];
  if (!defaults) {
    throw new Error(`No NOTIFICATION_DEFAULTS entry for category: ${input.category}`);
  }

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
