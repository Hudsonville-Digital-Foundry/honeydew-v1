import * as schema from "@honeydew/db";
import { renderEmail } from "@honeydew/email";
import { and, eq, lt } from "drizzle-orm";
import { getDb } from "./db";
import { sendRendered } from "./email";
import type { Env, TrialExpiryRunResult } from "./types";

const APP_URL_FALLBACK = "https://honeydewdone.app";

export async function runTrialExpiry(env: Env): Promise<TrialExpiryRunResult> {
  const db = getDb(env.DB);
  const now = new Date();
  const startedAt = Date.now();

  // Find every org that's still on `trialing` past its trialEndsAt.
  const expired = await db
    .select({
      organizationId: schema.orgBilling.organizationId,
      trialEndsAt: schema.orgBilling.trialEndsAt,
      organizationName: schema.organization.name,
    })
    .from(schema.orgBilling)
    .innerJoin(schema.organization, eq(schema.organization.id, schema.orgBilling.organizationId))
    .where(and(eq(schema.orgBilling.status, "trialing"), lt(schema.orgBilling.trialEndsAt, now)));

  let flipped = 0;
  let emailsSent = 0;
  const errors: string[] = [];
  const upgradeUrl = `${APP_URL_FALLBACK}/upgrade`;

  for (const row of expired) {
    try {
      // Flip status first; if email send fails, the row still reflects reality
      // and the user gets the over-limit banner immediately.
      const updated = await db
        .update(schema.orgBilling)
        .set({ status: "free", updatedAt: new Date() })
        .where(
          and(
            eq(schema.orgBilling.organizationId, row.organizationId),
            // Re-check status='trialing' inside the update so concurrent
            // webhook activations (Polar checkout completing right now) win.
            eq(schema.orgBilling.status, "trialing"),
          ),
        );
      const changes = (updated as { meta?: { changes?: number } })?.meta?.changes ?? 0;
      if (changes === 0) continue; // raced with a webhook — skip emailing.
      flipped += 1;

      // Email every member of the org so the message lands in front of someone
      // who can act. Households are small and these are infrequent — no need
      // to filter to owners only.
      const recipients = await db
        .select({ email: schema.user.email, name: schema.user.name })
        .from(schema.member)
        .innerJoin(schema.user, eq(schema.user.id, schema.member.userId))
        .where(eq(schema.member.organizationId, row.organizationId));

      const rendered = await renderEmail("trialEnded", {
        organizationName: row.organizationName,
        upgradeUrl,
      });

      // Email-only notification — the over-limit banner picks up the status
      // change on the next page load, so no in-app row needed.
      for (const recipient of recipients) {
        try {
          await sendRendered(env, {
            to: { email: recipient.email, name: recipient.name },
            subject: rendered.subject,
            html: rendered.html,
            text: rendered.text,
          });
          emailsSent += 1;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          errors.push(`email ${row.organizationId}/${recipient.email}: ${msg}`);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`org ${row.organizationId}: ${msg}`);
    }
  }

  const result: TrialExpiryRunResult = {
    candidates: expired.length,
    flipped,
    emailsSent,
    errors,
    durationMs: Date.now() - startedAt,
    timestamp: new Date().toISOString(),
  };

  console.log(JSON.stringify({ event: "trial_expiry.run", ...result, errors: errors.length }));
  return result;
}
