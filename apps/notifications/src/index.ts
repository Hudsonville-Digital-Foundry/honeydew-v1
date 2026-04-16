import { Hono } from "hono";
import { buildAllDigests } from "./digest";
import { sendDigestEmail } from "./email";
import type { Env } from "./types";

const app = new Hono<{ Bindings: Env }>();

app.get("/", (c) => {
  return c.json({ ok: true, service: "honeydew-notifications" });
});

app.post("/trigger", async (c) => {
  const result = await runDigest(c.env);
  return c.json(result);
});

async function runDigest(env: Env) {
  console.log("[notifications] Starting digest run");

  const { digests, skipped } = await buildAllDigests(env);

  console.log(
    `[notifications] Built ${digests.length} digests, skipped ${skipped}`,
  );

  let totalSent = 0;
  const allErrors: string[] = [];

  for (const digest of digests) {
    const { sent, errors } = await sendDigestEmail(
      digest,
      env.SENDGRID_API_KEY,
    );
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

export default {
  fetch: app.fetch,
  async scheduled(
    event: ScheduledEvent,
    env: Env,
    ctx: ExecutionContext,
  ) {
    ctx.waitUntil(runDigest(env));
  },
};
