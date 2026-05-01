import { WorkerEntrypoint } from "cloudflare:workers";
import * as schema from "@honeydew/db";
import { renderEmail } from "@honeydew/email";
import { eq, lt } from "drizzle-orm";
import { Hono } from "hono";
import type { EnqueueInput, SenderResult } from "./channels";
import { getDb } from "./db";
import { isLocalInboxEnabled, mountDevInbox } from "./dev-inbox";
import { buildAllDigests } from "./digest";
import { sendDigestEmail, sendRendered } from "./email";
import { enqueue } from "./enqueue";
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

  console.log(`[notifications] Built ${digests.length} digests, skipped ${skipped}`);

  let totalSent = 0;
  const allErrors: string[] = [];

  for (const digest of digests) {
    const { sent, errors } = await sendDigestEmail(env, digest);
    totalSent += sent;
    if (errors.length > 0) {
      console.error(
        `[notifications] Errors for home ${digest.home.id} (${digest.home.name}):`,
        errors,
      );
      allErrors.push(...errors);
    }

    // Best-effort in-app row per recipient (respects each user's prefs).
    // userId comes from the org->member->user join in buildAllDigests, so the
    // notification can never land on a foreign user even if emails collide.
    for (const recipient of digest.members) {
      await enqueue(env, {
        userId: recipient.userId,
        homeId: digest.home.id,
        category: "weekly_digest",
        title: `Your week at ${digest.home.name}`,
        body: `${digest.openTasks.length} open tasks · ${digest.dueThisWeek.length} due this week`,
        link: "/",
      }).catch((err) => {
        console.error("[notifications] digest enqueue failed:", err);
      });
    }
  }

  return {
    homesProcessed: digests.length,
    homesSkipped: skipped,
    emailsSent: totalSent,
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
    const rendered = await renderEmail("magicLink", {
      email: input.email,
      url: input.url,
      expiresIn: input.expiresIn,
    });
    await sendRendered(this.env, {
      to: input.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
    return { ok: true };
  }

  async sendPasswordReset(input: SendPasswordResetInput): Promise<{ ok: true }> {
    const rendered = await renderEmail("passwordReset", {
      email: input.email,
      url: input.url,
      expiresIn: input.expiresIn,
    });
    await sendRendered(this.env, {
      to: input.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
    return { ok: true };
  }

  async sendOrgInvitation(input: SendOrgInvitationInput): Promise<{ ok: true }> {
    const rendered = await renderEmail("orgInvitation", {
      inviterName: input.inviterName,
      inviterEmail: input.inviterEmail,
      organizationName: input.organizationName,
      inviteUrl: input.inviteUrl,
      expiresAt: input.expiresAt,
      role: input.role,
    });
    await sendRendered(this.env, {
      to: input.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });

    // Best-effort in-app row when the invitee already has an account. New users
    // won't get one here — they'll see the invite via the acceptance link.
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
        console.error("[notifications] invitation enqueue failed:", err);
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
    await sendRendered(this.env, input);
    return { ok: true };
  }

  async enqueue(input: EnqueueInput): Promise<SenderResult[]> {
    return enqueue(this.env, input);
  }
}

export default NotificationsService;
