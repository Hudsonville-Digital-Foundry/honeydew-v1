import { renderEmail } from "@honeydew/email";
import { captureLocalMail, isLocalInboxEnabled } from "./dev-inbox";
import type { Env, SendEmailInput, UserDigest } from "./types";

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
  digest: UserDigest,
): Promise<{ sent: number; errors: string[] }> {
  if (!digest.recipient.email || digest.homes.length === 0) {
    return { sent: 0, errors: [] };
  }

  const rendered = await renderEmail("weeklyDigest", {
    recipientName: digest.recipient.name,
    homes: digest.homes,
  });

  try {
    await sendRendered(env, {
      to: { email: digest.recipient.email, name: digest.recipient.name },
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
    return { sent: 1, errors: [] };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { sent: 0, errors: [`Failed to send to ${digest.recipient.email}: ${message}`] };
  }
}
