import { renderEmail } from "@honeydew/email";
import { sendDigestEmail, sendRendered } from "./email";
import { CURRENT_SCHEMA_VERSION, type NotificationQueueMessage } from "./queue-messages";
import type { Env } from "./types";

/**
 * Process one queue message. Throws on transient failure so the platform
 * retries; throws-then-acks would lose the message. PR2 (DVFLW-315) adds the
 * explicit retry/DLQ policy and dead-letter handling — this PR1 implementation
 * relies on Cloudflare Queues' default retry behavior (3 attempts, exponential
 * backoff) so no message is silently dropped while we ship the producer side.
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
