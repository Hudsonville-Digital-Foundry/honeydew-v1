import * as schema from "@honeydew/db";
import { renderEmail } from "@honeydew/email";
import { getDb } from "./db";
import { sendDigestEmail, sendRendered } from "./email";
import { CURRENT_SCHEMA_VERSION, type NotificationQueueMessage } from "./queue-messages";
import type { Env } from "./types";

export const DLQ_NAME = "honeydew-notifications-dlq";

/**
 * Process one queue message. Throws on transient failure so the platform
 * retries; on retry exhaustion the platform routes to the DLQ where
 * recordDeadLetter() persists the message for inspection.
 */
export async function processQueueMessage(
  env: Env,
  message: NotificationQueueMessage,
): Promise<void> {
  if (message.v !== CURRENT_SCHEMA_VERSION) {
    // Unknown schema version — ack and move on rather than retry forever. A
    // schema bump means the consumer was redeployed without draining the
    // queue; the producer was at the old version. Drop with a structured log
    // so it's visible in observability.
    console.warn(
      JSON.stringify({
        event: "queue.message.unsupported_version",
        kind: (message as { kind?: string }).kind ?? "unknown",
        version: (message as { v?: number }).v ?? null,
      }),
    );
    return;
  }

  switch (message.kind) {
    case "magic_link": {
      const { email, url, expiresIn } = message.payload;
      const rendered = await renderEmail("magicLink", { email, url, expiresIn });
      await sendRendered(env, {
        to: email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
      return;
    }
    case "password_reset": {
      const { email, url, expiresIn } = message.payload;
      const rendered = await renderEmail("passwordReset", { email, url, expiresIn });
      await sendRendered(env, {
        to: email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
      return;
    }
    case "org_invitation": {
      const p = message.payload;
      const rendered = await renderEmail("orgInvitation", {
        inviterName: p.inviterName,
        inviterEmail: p.inviterEmail,
        organizationName: p.organizationName,
        inviteUrl: p.inviteUrl,
        expiresAt: p.expiresAt,
        role: p.role,
      });
      await sendRendered(env, {
        to: p.to,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
      return;
    }
    case "raw_email": {
      await sendRendered(env, message.payload);
      return;
    }
    case "digest_home": {
      // sendDigestEmail does its own per-recipient try/catch so a single bad
      // address doesn't fail the whole digest. We only throw if the whole
      // batch failed (errors === recipients), so the platform retries the
      // entire home rather than re-sending to recipients who already got it.
      const result = await sendDigestEmail(env, message.payload);
      if (result.sent === 0 && result.errors.length > 0) {
        throw new Error(`digest_home all-recipient failure: ${result.errors.join("; ")}`);
      }
      return;
    }
  }
}

/**
 * Persist a poison message after retries are exhausted. The DLQ consumer
 * calls this for every message that lands in `honeydew-notifications-dlq`.
 *
 * The full payload is stored as JSON so an operator can inspect, replay
 * (re-enqueue to the original queue), or discard. Replay procedure is in
 * CLAUDE.md.
 */
export async function recordDeadLetter(
  env: Env,
  rawBody: unknown,
  attempts: number,
): Promise<void> {
  const body = rawBody as Partial<NotificationQueueMessage> | null;
  const kind =
    body && typeof body === "object" && typeof body.kind === "string" ? body.kind : "unknown";
  const schemaVersion = body && typeof body === "object" && typeof body.v === "number" ? body.v : 0;
  // We can't recover the originating queue name from the DLQ batch (Cloudflare
  // doesn't surface it), so derive from kind: only digest_home was bulk.
  const queueName =
    kind === "digest_home" ? "honeydew-notifications-bulk" : "honeydew-notifications-transactional";

  let payloadJson: string;
  try {
    payloadJson = JSON.stringify(body);
  } catch {
    payloadJson = JSON.stringify({ unserializable: String(body) });
  }

  const db = getDb(env.DB);
  await db.insert(schema.notificationFailures).values({
    queueName,
    kind,
    schemaVersion,
    payload: payloadJson,
    attempts,
    lastError: null, // Cloudflare doesn't surface the last error to the DLQ.
  });
}
