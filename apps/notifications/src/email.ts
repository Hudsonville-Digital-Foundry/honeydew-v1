import { renderEmail } from "@honeydew/email";
import { captureLocalMail, isLocalInboxEnabled } from "./dev-inbox";
import type { Env, HomeDigest, SendEmailInput } from "./types";

const FROM_EMAIL = "noreply@honeydewdone.app";
const FROM_NAME = "Honeydew";

function normalizeAddress(value: string | { email: string; name?: string }): {
  email: string;
  name?: string;
} {
  return typeof value === "string" ? { email: value } : value;
}

function formatAddress(value: { email: string; name?: string }): string {
  return value.name ? `"${value.name}" <${value.email}>` : value.email;
}

export async function sendRendered(env: Env, input: SendEmailInput): Promise<void> {
  const to = normalizeAddress(input.to);
  const from = normalizeAddress(input.from ?? { email: FROM_EMAIL, name: FROM_NAME });

  if (isLocalInboxEnabled(env)) {
    await captureLocalMail(env, { ...input, to, from });
    return;
  }

  await env.EMAIL.send({
    from: from.name ? { email: from.email, name: from.name } : from.email,
    to: formatAddress(to),
    subject: input.subject,
    html: input.html,
    text: input.text,
    ...(input.replyTo ? { replyTo: input.replyTo } : {}),
  });
}

export async function sendDigestEmail(
  env: Env,
  digest: HomeDigest,
): Promise<{ sent: number; errors: string[] }> {
  const rendered = await renderEmail("weeklyDigest", {
    home: digest.home,
    overdue: digest.overdue,
    dueThisWeek: digest.dueThisWeek,
    openTasks: digest.openTasks,
    recentCompletions: digest.recentCompletions,
    expiringWarranties: digest.expiringWarranties,
    seasonalTasks: digest.seasonalTasks,
    stats: digest.stats,
  });

  let sent = 0;
  const errors: string[] = [];

  for (const member of digest.members) {
    if (!member.email) continue;
    try {
      await sendRendered(env, {
        to: { email: member.email, name: member.name },
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
      sent++;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`Failed to send to ${member.email}: ${message}`);
    }
  }

  return { sent, errors };
}
