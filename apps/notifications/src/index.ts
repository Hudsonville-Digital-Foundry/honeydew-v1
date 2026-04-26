import { WorkerEntrypoint } from "cloudflare:workers";
import { renderEmail } from "@honeydew/email";
import { Hono } from "hono";
import { isLocalInboxEnabled, mountDevInbox } from "./dev-inbox";
import { buildAllDigests } from "./digest";
import { sendDigestEmail, sendRendered } from "./email";
import type {
  Env,
  SendDigestRunResult,
  SendEmailInput,
  SendMagicLinkInput,
  SendOrgInvitationInput,
} from "./types";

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

async function runDigest(env: Env): Promise<SendDigestRunResult> {
  console.log("[notifications] Starting digest run");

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

  override async scheduled(_event: ScheduledController): Promise<void> {
    this.ctx.waitUntil(runDigest(this.env));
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
    return { ok: true };
  }

  async sendWeeklyDigest(): Promise<SendDigestRunResult> {
    return runDigest(this.env);
  }

  async sendEmail(input: SendEmailInput): Promise<{ ok: true }> {
    await sendRendered(this.env, input);
    return { ok: true };
  }
}

export default NotificationsService;
