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
    case "digest_user": {
      const result = await sendDigestEmail(env, message.payload);
      if (result.sent === 0 && result.errors.length > 0) {
        throw new Error(`digest_user send failure: ${result.errors.join("; ")}`);
      }
      return;
    }
    default: {
      // Unknown kind — could be an in-flight message from a prior schema
      // (e.g. `digest_home` left over from a deploy). Throw so the platform
      // retries to exhaustion and DLQs the payload for inspection/replay,
      // rather than silently ack'ing and losing the data.
      const unknownKind = (message as { kind?: string }).kind ?? "unknown";
      throw new Error(`queue.message.unknown_kind: ${unknownKind}`);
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
  // doesn't surface it), so derive from kind. `digest_home` is the legacy
  // (pre-consolidation) kind — still mapped to bulk so any DLQ'd leftovers
  // replay to the correct queue.
  const bulkKinds = new Set(["digest_user", "digest_home"]);
  const queueName = bulkKinds.has(kind)
    ? "honeydew-notifications-bulk"
    : "honeydew-notifications-transactional";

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
