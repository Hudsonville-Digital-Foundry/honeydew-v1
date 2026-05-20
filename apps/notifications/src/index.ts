import { WorkerEntrypoint } from "cloudflare:workers";
import * as schema from "@honeydew/db";
import { eq, lt } from "drizzle-orm";
import { Hono } from "hono";
import type { EnqueueInput, SenderResult } from "./channels";
import { getDb } from "./db";
import { isLocalInboxEnabled, mountDevInbox } from "./dev-inbox";
import { buildAllDigests, groupDigestsByUser } from "./digest";
import { enqueue } from "./enqueue";
import { DLQ_NAME, processQueueMessage, recordDeadLetter } from "./queue";
import { CURRENT_SCHEMA_VERSION, type NotificationQueueMessage } from "./queue-messages";
import { runTrialExpiry } from "./trial-expiry";
import type {
  Env,
  SendDigestRunResult,
  SendEmailInput,
  SendMagicLinkInput,
  SendOrgInvitationInput,
  SendPasswordResetInput,
  TrialExpiryRunResult,
} from "./types";

const TRIAL_EXPIRY_CRON = "0 9 * * *";

const app = new Hono<{ Bindings: Env }>();

app.get("/", (c) => {
  if (isLocalInboxEnabled(c.env)) return c.redirect("/__inbox");
  return c.json({ ok: true, service: "honeydew-notifications" });
});

mountDevInbox(app);

app.post("/trigger", async (c) => {
  const result = await runDigest(c.env);
  return c.json(result);
});

app.post("/trigger-trial-expiry", async (c) => {
  const result = await runTrialExpiry(c.env);
  return c.json(result);
});

// Internal endpoint — the api worker proxies the public VAPID key from here so
// the secret stays scoped to this worker.
app.get("/__vapid-public-key", (c) => c.json({ publicKey: c.env.VAPID_PUBLIC_KEY ?? "" }));

/**
 * Delete expired Better Auth session and verification rows. Both tables can
 * grow unbounded on their own (sessions are 30-day, verifications shorter)
 * since Better Auth doesn't prune. Folded into the weekly cron — once a week
 * is plenty for cleanup, and consolidating cron triggers keeps the Workers
 * config simple.
 */
async function pruneStaleAuthRows(env: Env): Promise<void> {
  const db = getDb(env.DB);
  const now = new Date();
  try {
    const sessionResult = await db.delete(schema.session).where(lt(schema.session.expiresAt, now));
    const verificationResult = await db
      .delete(schema.verification)
      .where(lt(schema.verification.expiresAt, now));
    console.log(
      JSON.stringify({
        event: "auth.prune",
        sessionsDeleted: (sessionResult as { meta?: { changes?: number } })?.meta?.changes ?? null,
        verificationsDeleted:
          (verificationResult as { meta?: { changes?: number } })?.meta?.changes ?? null,
      }),
    );
  } catch (err) {
    console.error("[notifications] auth prune failed:", err);
  }
}

async function runDigest(env: Env): Promise<SendDigestRunResult> {
  console.log("[notifications] Starting digest run");

  await pruneStaleAuthRows(env);

  const { digests, skipped } = await buildAllDigests(env);
  const userDigests = groupDigestsByUser(digests);

  console.log(
    `[notifications] Built ${digests.length} home digests → ${userDigests.length} user digests, skipped ${skipped}`,
  );

  let enqueued = 0;
  const allErrors: string[] = [];

  for (const userDigest of userDigests) {
    // One queue message per recipient — each carries every home that user
    // belongs to, so we send a single consolidated email instead of N.
    try {
      await env.NOTIFICATIONS_BULK.send({
        v: CURRENT_SCHEMA_VERSION,
        kind: "digest_user",
        payload: userDigest,
      });
      enqueued += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(
        `[notifications] digest enqueue failed for user ${userDigest.recipient.userId} (${userDigest.recipient.email}):`,
        msg,
      );
      allErrors.push(`enqueue ${userDigest.recipient.userId}: ${msg}`);
    }
  }

  // In-app rows still go per-home so the user sees one entry per home in the
  // in-app feed (the email rolls them up; the in-app feed shouldn't). Single
  // DB write per row with no external dependency, so this stays synchronous.
  for (const digest of digests) {
    for (const recipient of digest.members) {
      await enqueue(env, {
        userId: recipient.userId,
        homeId: digest.home.id,
        category: "weekly_digest",
        title: `Your week at ${digest.home.name}`,
        body: `${digest.openTasks.length} open tasks · ${digest.dueThisWeek.length} due this week`,
        link: "/",
      }).catch((err) => {
        console.error("[notifications] digest in-app enqueue failed:", err);
      });
    }
  }

  return {
    homesProcessed: digests.length,
    homesSkipped: skipped,
    // emailsSent reflects *enqueued* user-level digests (one per recipient).
    // Actual delivery happens asynchronously in the queue consumer.
    emailsSent: enqueued,
    errors: allErrors,
    timestamp: new Date().toISOString(),
  };
}

export class NotificationsService extends WorkerEntrypoint<Env> {
  override async fetch(request: Request): Promise<Response> {
    return app.fetch(request, this.env, this.ctx);
  }

  override async scheduled(event: ScheduledController): Promise<void> {
    // Dispatch by cron string. Wrap each run so a thrown error is logged
    // rather than swallowed silently by waitUntil — historically the only
    // signal a cron run failed was the absence of emails the next morning.
    const startedAt = Date.now();
    if (event.cron === TRIAL_EXPIRY_CRON) {
      console.log(
        JSON.stringify({
          event: "trial_expiry.cron.start",
          scheduledTime: event.scheduledTime,
          cron: event.cron,
        }),
      );
      this.ctx.waitUntil(
        runTrialExpiry(this.env)
          .then((result) => {
            console.log(
              JSON.stringify({
                event: "trial_expiry.cron.complete",
                durationMs: Date.now() - startedAt,
                candidates: result.candidates,
                flipped: result.flipped,
                emailsSent: result.emailsSent,
                errors: result.errors.length,
              }),
            );
          })
          .catch((err) => {
            console.error(
              JSON.stringify({
                event: "trial_expiry.cron.failed",
                durationMs: Date.now() - startedAt,
                error: err instanceof Error ? err.message : String(err),
              }),
            );
          }),
      );
      return;
    }

    console.log(
      JSON.stringify({
        event: "digest.cron.start",
        scheduledTime: event.scheduledTime,
        cron: event.cron,
      }),
    );
    this.ctx.waitUntil(
      runDigest(this.env)
        .then((result) => {
          console.log(
            JSON.stringify({
              event: "digest.cron.complete",
              durationMs: Date.now() - startedAt,
              homesProcessed: result.homesProcessed,
              homesSkipped: result.homesSkipped,
              emailsSent: result.emailsSent,
              errors: result.errors.length,
            }),
          );
        })
        .catch((err) => {
          console.error(
            JSON.stringify({
              event: "digest.cron.failed",
              durationMs: Date.now() - startedAt,
              error: err instanceof Error ? err.message : String(err),
            }),
          );
        }),
    );
  }

  async sendMagicLink(input: SendMagicLinkInput): Promise<{ ok: true }> {
    await this.env.NOTIFICATIONS_TRANSACTIONAL.send({
      v: CURRENT_SCHEMA_VERSION,
      kind: "magic_link",
      payload: input,
    });
    return { ok: true };
  }

  async sendPasswordReset(input: SendPasswordResetInput): Promise<{ ok: true }> {
    await this.env.NOTIFICATIONS_TRANSACTIONAL.send({
      v: CURRENT_SCHEMA_VERSION,
      kind: "password_reset",
      payload: input,
    });
    return { ok: true };
  }

  async sendOrgInvitation(input: SendOrgInvitationInput): Promise<{ ok: true }> {
    await this.env.NOTIFICATIONS_TRANSACTIONAL.send({
      v: CURRENT_SCHEMA_VERSION,
      kind: "org_invitation",
      payload: input,
    });

    // In-app row stays synchronous — it's a single DB write with no external
    // dependency, so queue overhead would be pure cost. Best-effort: only
    // fires when the invitee already has an account; new users see the
    // invite via the acceptance link.
    const db = getDb(this.env.DB);
    const [existingUser] = await db
      .select({ id: schema.user.id })
      .from(schema.user)
      .where(eq(schema.user.email, input.to))
      .limit(1);

    if (existingUser) {
      await enqueue(this.env, {
        userId: existingUser.id,
        category: "invitation",
        title: `${input.inviterName} invited you to ${input.organizationName}`,
        body: "Open the invite to accept and join the household.",
        link: input.inviteUrl,
      }).catch((err) => {
        console.error("[notifications] invitation in-app enqueue failed:", err);
      });
    }

    return { ok: true };
  }

  async sendWeeklyDigest(): Promise<SendDigestRunResult> {
    return runDigest(this.env);
  }

  async runTrialExpiry(): Promise<TrialExpiryRunResult> {
    return runTrialExpiry(this.env);
  }

  async sendEmail(input: SendEmailInput): Promise<{ ok: true }> {
    await this.env.NOTIFICATIONS_TRANSACTIONAL.send({
      v: CURRENT_SCHEMA_VERSION,
      kind: "raw_email",
      payload: input,
    });
    return { ok: true };
  }

  /**
   * Cloudflare Queues consumer entrypoint. Three queues route here:
   * transactional + bulk both run `processQueueMessage`; the DLQ runs
   * `recordDeadLetter` to persist poison messages to `notification_failures`
   * for later inspection and replay.
   *
   * Structured logs are emitted for every outcome (success / retry / DLQ
   * captured) so the prod observability dashboard can chart queue health
   * without a separate metrics layer.
   */
  override async queue(batch: MessageBatch<NotificationQueueMessage>): Promise<void> {
    if (batch.queue === DLQ_NAME) {
      for (const message of batch.messages) {
        try {
          await recordDeadLetter(this.env, message.body, message.attempts);
          console.warn(
            JSON.stringify({
              event: "queue.dlq.captured",
              kind: (message.body as { kind?: string })?.kind ?? "unknown",
              attempts: message.attempts,
            }),
          );
          message.ack();
        } catch (err) {
          // If we can't even persist the DLQ row, retry once (max_retries=1
          // on the DLQ) so a transient D1 blip doesn't lose the failure
          // record entirely. After that retry the message is gone — log the
          // raw body + attempts here so a poison-and-unpersistable message
          // still leaves a forensic trail.
          const msg = err instanceof Error ? err.message : String(err);
          let bodyPreview: string;
          try {
            bodyPreview = JSON.stringify(message.body).slice(0, 2000);
          } catch {
            bodyPreview = String(message.body).slice(0, 2000);
          }
          console.error(
            JSON.stringify({
              event: "queue.dlq.persist_failed",
              attempts: message.attempts,
              kind: (message.body as { kind?: string })?.kind ?? "unknown",
              bodyPreview,
              error: msg,
            }),
          );
          message.retry();
        }
      }
      return;
    }

    for (const message of batch.messages) {
      const kind = (message.body as { kind?: string })?.kind ?? "unknown";
      try {
        await processQueueMessage(this.env, message.body);
        console.log(
          JSON.stringify({
            event: "queue.message.sent",
            queue: batch.queue,
            kind,
            attempts: message.attempts,
          }),
        );
        message.ack();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(
          JSON.stringify({
            event: "queue.message.failed",
            queue: batch.queue,
            kind,
            attempts: message.attempts,
            error: msg,
          }),
        );
        message.retry();
      }
    }
  }

  async enqueue(input: EnqueueInput): Promise<SenderResult[]> {
    return enqueue(this.env, input);
  }
}

export default NotificationsService;
