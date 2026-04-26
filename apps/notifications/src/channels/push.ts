import * as schema from "@honeydew/db";
import { eq } from "drizzle-orm";
import webpush from "web-push";
import { getDb } from "../db";
import type { ChannelSender } from "./types";

export const sendPushChannel: ChannelSender = async ({ env, input }) => {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
    return {
      channel: "push",
      ok: false,
      attempted: 0,
      succeeded: 0,
      failed: 0,
      errors: ["VAPID keys not configured"],
    };
  }

  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);

  const db = getDb(env.DB);
  const subs = await db
    .select()
    .from(schema.pushSubscriptions)
    .where(eq(schema.pushSubscriptions.userId, input.userId));

  if (subs.length === 0) {
    return { channel: "push", ok: true, attempted: 0, succeeded: 0, failed: 0 };
  }

  const payload = JSON.stringify({
    title: input.title,
    body: input.body ?? "",
    link: input.link ?? "/",
  });

  const errors: string[] = [];
  let succeeded = 0;
  let failed = 0;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload,
        );
        succeeded++;
      } catch (err) {
        failed++;
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await db
            .delete(schema.pushSubscriptions)
            .where(eq(schema.pushSubscriptions.id, sub.id))
            .catch(() => {});
        } else {
          errors.push(err instanceof Error ? err.message : String(err));
        }
      }
    }),
  );

  return {
    channel: "push",
    ok: failed === 0,
    attempted: subs.length,
    succeeded,
    failed,
    errors: errors.length ? errors : undefined,
  };
};
