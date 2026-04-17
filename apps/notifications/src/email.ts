import type { HomeDigest } from "./types";

// Aether Mist palette
const COLOR_FOREST = "#1f3a2e";
const COLOR_MINT = "#7fb996";
const COLOR_MIST = "#f4f6f3";
const COLOR_TEXT = "#0e1410";
const COLOR_MUTED = "#5c6b62";
const COLOR_OVERDUE = "#c47a5b";

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
const APP_URL = "https://honeydewdone.app";
const FROM_EMAIL = "home@honeydewdone.app";
const FROM_NAME = "Honeydew";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Renders a section block: a title row followed by a 2-column item table.
 * `tableRows` is an array of [leftCell, rightCell] tuples (already escaped /
 * HTML-safe strings).
 */
function sectionBlock(
  title: string,
  tableRows: [string, string][],
  titleColor: string,
): string {
  const rowsHtml = tableRows
    .map(
      ([left, right]) => `
        <tr>
          <td style="padding:6px 12px 6px 0;font-size:14px;color:${COLOR_TEXT};font-family:${FONT_STACK};vertical-align:top;">${left}</td>
          <td style="padding:6px 0;font-size:14px;color:${COLOR_MUTED};font-family:${FONT_STACK};vertical-align:top;white-space:nowrap;">${right}</td>
        </tr>`,
    )
    .join("");

  return `
    <tr>
      <td style="padding:0 0 24px 0;">
        <p style="margin:0 0 10px 0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${titleColor};font-family:${FONT_STACK};">${escapeHtml(title)}</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </td>
    </tr>`;
}

// ---------------------------------------------------------------------------
// HTML builder
// ---------------------------------------------------------------------------

export function buildDigestHtml(digest: HomeDigest): string {
  const sections: string[] = [];

  // 1. Overdue section
  if (digest.overdue.length > 0) {
    const rows: [string, string][] = digest.overdue.map((item) => [
      `<span style="color:${COLOR_OVERDUE};font-weight:500;">${escapeHtml(item.title)}</span>`,
      `${item.daysOverdue}d overdue`,
    ]);
    sections.push(sectionBlock("Overdue", rows, COLOR_OVERDUE));
  }

  // 2. Due this week
  if (digest.dueThisWeek.length > 0) {
    const rows: [string, string][] = digest.dueThisWeek.map((item) => [
      escapeHtml(item.title),
      escapeHtml(item.dueDay),
    ]);
    sections.push(sectionBlock("Due This Week", rows, COLOR_FOREST));
  }

  // 3. Open tasks
  if (digest.openTasks.length > 0) {
    const rows: [string, string][] = digest.openTasks.map((item) => [
      escapeHtml(item.title),
      item.dueLabel ? escapeHtml(item.dueLabel) : "",
    ]);
    sections.push(sectionBlock("Open Tasks", rows, COLOR_FOREST));
  }

  // 4. Recent completions (last week)
  if (digest.recentCompletions.length > 0) {
    const rows: [string, string][] = digest.recentCompletions.map((item) => [
      `<span style="color:${COLOR_MINT};">&#10003;</span>&nbsp;&nbsp;${escapeHtml(item.title)}`,
      item.completedAt.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
    ]);
    sections.push(sectionBlock("Last Week", rows, COLOR_MINT));
  }

  // 5. Warranties
  if (digest.expiringWarranties.length > 0) {
    const rows: [string, string][] = digest.expiringWarranties.map((w) => {
      const label =
        w.daysUntil < 0
          ? `expired ${Math.abs(w.daysUntil)}d ago`
          : `expires in ${w.daysUntil}d`;
      const color = w.daysUntil <= 30 ? COLOR_OVERDUE : COLOR_MUTED;
      return [
        `${escapeHtml(w.itemName)} — ${escapeHtml(w.warrantyName)}`,
        `<span style="color:${color};">${label}</span>`,
      ];
    });
    sections.push(sectionBlock("Warranties", rows, COLOR_FOREST));
  }

  // 6. Seasonal tasks
  if (digest.seasonalTasks.length > 0) {
    const rows: [string, string][] = digest.seasonalTasks.flatMap((t) => [
      [
        `<span style="font-weight:500;">${escapeHtml(t.title)}</span>`,
        "",
      ] as [string, string],
      [
        `<span style="font-size:12px;color:${COLOR_MUTED};">${escapeHtml(t.description)}</span>`,
        "",
      ] as [string, string],
    ]);
    sections.push(sectionBlock("This season", rows, COLOR_MINT));
  }

  // 7. Stats line
  const statsHtml = `
    <tr>
      <td style="padding:0 0 24px 0;font-size:13px;color:${COLOR_MUTED};font-family:${FONT_STACK};">
        ${digest.stats.inventoryCount} inventory items &middot; ${digest.stats.maintenanceCount} maintenance schedules &middot; ${digest.stats.documentCount} documents
      </td>
    </tr>`;

  // 6. CTA button
  const ctaHtml = `
    <tr>
      <td style="padding:0 0 32px 0;">
        <a href="${APP_URL}/dashboard"
           style="display:inline-block;background-color:${COLOR_FOREST};color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 28px;border-radius:9999px;font-family:${FONT_STACK};">
          View your home &rarr;
        </a>
      </td>
    </tr>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>Your home this week &mdash; ${escapeHtml(digest.home.name)}</title>
</head>
<body style="margin:0;padding:0;background-color:${COLOR_MIST};font-family:${FONT_STACK};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
         style="background-color:${COLOR_MIST};padding:32px 16px;">
    <tbody>
      <tr>
        <td align="center">
          <!-- Card -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                 style="max-width:560px;background-color:#ffffff;border-radius:12px;overflow:hidden;">
            <tbody>
              <!-- Header -->
              <tr>
                <td style="padding:32px 36px 24px 36px;">
                  <p style="margin:0 0 16px 0;font-size:16px;font-weight:700;color:${COLOR_FOREST};font-family:${FONT_STACK};letter-spacing:-0.01em;">honeydew</p>
                  <h1 style="margin:0;font-size:28px;font-weight:300;color:${COLOR_TEXT};font-family:${FONT_STACK};line-height:1.2;">Your home this week.</h1>
                </td>
              </tr>

              <!-- Divider -->
              <tr>
                <td style="padding:0 36px;">
                  <hr style="border:none;border-top:1px solid ${COLOR_MIST};margin:0 0 24px 0;" />
                </td>
              </tr>

              <!-- Body sections -->
              <tr>
                <td style="padding:0 36px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tbody>
                      ${sections.join("")}
                      ${statsHtml}
                      ${ctaHtml}
                    </tbody>
                  </table>
                </td>
              </tr>
            </tbody>
          </table>

          <!-- Footer -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                 style="max-width:560px;">
            <tbody>
              <tr>
                <td style="padding:20px 36px;background-color:${COLOR_MIST};border-radius:0 0 12px 12px;">
                  <p style="margin:0;font-size:12px;color:${COLOR_MUTED};font-family:${FONT_STACK};line-height:1.5;">
                    You&rsquo;re receiving this because you&rsquo;re a member of ${escapeHtml(digest.home.name)} on Honeydew.
                  </p>
                </td>
              </tr>
            </tbody>
          </table>
        </td>
      </tr>
    </tbody>
  </table>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// SendGrid sender
// ---------------------------------------------------------------------------

export async function sendDigestEmail(
  digest: HomeDigest,
  apiKey: string,
): Promise<{ sent: number; errors: string[] }> {
  const subject = `Your home this week — ${digest.home.name}`;
  const html = buildDigestHtml(digest);

  let sent = 0;
  const errors: string[] = [];

  for (const member of digest.members) {
    if (!member.email) continue;

    const body = {
      personalizations: [
        {
          to: [{ email: member.email, name: member.name }],
        },
      ],
      from: { email: FROM_EMAIL, name: FROM_NAME },
      subject,
      content: [{ type: "text/html", value: html }],
    };

    try {
      const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
      });

      if (response.ok || response.status === 202) {
        sent++;
      } else {
        const text = await response.text().catch(() => "(unreadable body)");
        errors.push(
          `Failed to send to ${member.email}: HTTP ${response.status} — ${text}`,
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`Network error sending to ${member.email}: ${message}`);
    }
  }

  return { sent, errors };
}
