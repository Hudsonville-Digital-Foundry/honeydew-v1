import type { Hono } from "hono";
import type { Env, SendEmailInput } from "./types";

const TABLE_DDL = `
  CREATE TABLE IF NOT EXISTS dev_outbox (
    id TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    to_addr TEXT NOT NULL,
    from_addr TEXT NOT NULL,
    subject TEXT NOT NULL,
    html TEXT NOT NULL,
    text TEXT NOT NULL
  )
`;

let ddlPromise: Promise<unknown> | null = null;
function ensureTable(env: Env) {
  if (!ddlPromise) ddlPromise = env.DB.prepare(TABLE_DDL).run();
  return ddlPromise;
}

export function isLocalInboxEnabled(env: Env): boolean {
  return env.LOCAL_INBOX === "true" || env.LOCAL_INBOX === "1";
}

function addressString(value: SendEmailInput["to"] | SendEmailInput["from"]): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value.name ? `"${value.name}" <${value.email}>` : value.email;
}

export async function captureLocalMail(env: Env, input: SendEmailInput): Promise<void> {
  await ensureTable(env);
  await env.DB.prepare(
    "INSERT INTO dev_outbox (id, created_at, to_addr, from_addr, subject, html, text) VALUES (?,?,?,?,?,?,?)",
  )
    .bind(
      crypto.randomUUID(),
      Date.now(),
      addressString(input.to),
      addressString(input.from) || "noreply@honeydewdone.app",
      input.subject,
      input.html,
      input.text,
    )
    .run();
}

type Row = {
  id: string;
  created_at: number;
  to_addr: string;
  from_addr: string;
  subject: string;
  html: string;
  text: string;
};

const SHELL_STYLES = `
  :root {
    color-scheme: light dark;
    --bg: #faf9f5;
    --fg: #1f1d18;
    --muted: #7a7669;
    --border: rgba(0,0,0,0.08);
    --card: #ffffff;
    --accent: #4d6a3f;
  }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#1a1916; --fg:#ece8dd; --muted:#9a9587; --border:rgba(255,255,255,0.08); --card:#23211d; }
  }
  * { box-sizing: border-box; }
  body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--fg); }
  header { padding: 20px 32px; border-bottom: 1px solid var(--border); display:flex; align-items:center; justify-content:space-between; gap:16px; }
  header h1 { margin:0; font-size:18px; font-weight:500; letter-spacing:-0.01em; }
  header .meta { font-size:12px; color: var(--muted); }
  .live { display:inline-flex; align-items:center; gap:6px; }
  .live::before { content:""; width:6px; height:6px; border-radius:9999px; background: var(--accent); display:inline-block; animation: pulse 1.4s ease-in-out infinite; }
  @keyframes pulse { 0%,100% { opacity:0.4 } 50% { opacity:1 } }
  header form { margin:0; }
  header button { font: inherit; font-size:12px; padding:6px 12px; border-radius:9999px; border:1px solid var(--border); background:var(--card); color:var(--fg); cursor:pointer; }
  header button:hover { background: var(--bg); }
  main { padding: 24px 32px; }
  table { width:100%; border-collapse: collapse; }
  th { text-align:left; font-size:11px; font-weight:500; text-transform:uppercase; letter-spacing:0.05em; color:var(--muted); padding:8px 12px; border-bottom:1px solid var(--border); }
  td { padding:14px 12px; border-bottom:1px solid var(--border); font-size:13px; }
  tr:hover td { background: var(--card); }
  td a { color: var(--fg); text-decoration:none; }
  td a:hover { color: var(--accent); }
  .subject { font-weight: 500; }
  .empty { text-align:center; padding:64px 0; color: var(--muted); font-size:14px; }
  .back { font-size:13px; color: var(--muted); text-decoration:none; }
  .back:hover { color: var(--fg); }
  .headers { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:16px 20px; margin-bottom:16px; font-size:13px; }
  .headers dt { color:var(--muted); font-size:11px; text-transform:uppercase; letter-spacing:0.05em; margin-top:8px; }
  .headers dt:first-child { margin-top:0; }
  .headers dd { margin:2px 0 0; word-break: break-all; }
  .tabs { display:flex; gap:4px; margin-bottom:8px; }
  .tab { font: inherit; font-size:12px; padding:6px 14px; border-radius:9999px; border:1px solid var(--border); background:transparent; color:var(--muted); cursor:pointer; }
  .tab.active { background:var(--card); color:var(--fg); border-color:var(--border); }
  .body { background:var(--card); border:1px solid var(--border); border-radius:12px; overflow:hidden; }
  .body iframe { display:block; width:100%; height:75vh; border:0; background:white; }
  .body pre { margin:0; padding:20px; font-family: ui-monospace, SFMono-Regular, monospace; font-size:13px; white-space: pre-wrap; word-break: break-word; }
`;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shell(title: string, body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${SHELL_STYLES}</style></head><body>${body}</body></html>`;
}

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

function listView(rows: Row[]): string {
  const latestId = rows[0]?.id ?? "";
  const rowsHtml = rows.length
    ? `<table>
        <thead><tr><th>When</th><th>To</th><th>Subject</th></tr></thead>
        <tbody>
          ${rows
            .map(
              (r) => `<tr>
                <td><a href="/__inbox/${r.id}">${escapeHtml(relativeTime(r.created_at))}</a></td>
                <td><a href="/__inbox/${r.id}">${escapeHtml(r.to_addr)}</a></td>
                <td class="subject"><a href="/__inbox/${r.id}">${escapeHtml(r.subject)}</a></td>
              </tr>`,
            )
            .join("")}
        </tbody>
      </table>`
    : `<p class="empty">No messages yet. Send a magic link from /login to populate the inbox.</p>`;

  const body = `
    <header>
      <div>
        <h1>Local inbox</h1>
        <div class="meta"><span id="count">${rows.length}</span> message${rows.length === 1 ? "" : "s"} · <span class="live">live</span></div>
      </div>
      ${
        rows.length
          ? `<form method="post" action="/__inbox/clear" onsubmit="return confirm('Clear all local messages?')"><button type="submit">Clear all</button></form>`
          : ""
      }
    </header>
    <main>${rowsHtml}</main>
    <script>
      (function () {
        const initial = ${JSON.stringify(latestId)};
        async function poll() {
          try {
            const res = await fetch('/__inbox/latest.json', { cache: 'no-store' });
            if (!res.ok) return;
            const data = await res.json();
            if (data.latestId !== initial) {
              location.reload();
              return;
            }
          } catch {}
          setTimeout(poll, 2000);
        }
        setTimeout(poll, 2000);
      })();
    </script>
  `;
  return shell("Local inbox · Honeydew", body);
}

function detailView(row: Row): string {
  const body = `
    <header>
      <div>
        <h1>${escapeHtml(row.subject)}</h1>
        <div class="meta">${escapeHtml(relativeTime(row.created_at))}</div>
      </div>
      <a class="back" href="/__inbox">← Inbox</a>
    </header>
    <main>
      <div class="headers">
        <dl>
          <dt>From</dt><dd>${escapeHtml(row.from_addr)}</dd>
          <dt>To</dt><dd>${escapeHtml(row.to_addr)}</dd>
          <dt>Subject</dt><dd>${escapeHtml(row.subject)}</dd>
          <dt>Sent</dt><dd>${escapeHtml(new Date(row.created_at).toLocaleString())}</dd>
        </dl>
      </div>
      <div class="tabs">
        <button class="tab active" data-tab="html" onclick="showTab('html')">HTML</button>
        <button class="tab" data-tab="text" onclick="showTab('text')">Plain text</button>
      </div>
      <div class="body" id="html-pane">
        <iframe sandbox="allow-same-origin" srcdoc="${escapeHtml(row.html)}"></iframe>
      </div>
      <div class="body" id="text-pane" style="display:none"><pre>${escapeHtml(row.text)}</pre></div>
      <script>
        function showTab(name) {
          document.getElementById('html-pane').style.display = name === 'html' ? 'block' : 'none';
          document.getElementById('text-pane').style.display = name === 'text' ? 'block' : 'none';
          for (const el of document.querySelectorAll('.tab')) {
            el.classList.toggle('active', el.dataset.tab === name);
          }
        }
      </script>
    </main>
  `;
  return shell(`${row.subject} · Local inbox`, body);
}

export function mountDevInbox(app: Hono<{ Bindings: Env }>): void {
  app.get("/__inbox/latest.json", async (c) => {
    if (!isLocalInboxEnabled(c.env)) return c.notFound();
    await ensureTable(c.env);
    const row = await c.env.DB.prepare(
      "SELECT id FROM dev_outbox ORDER BY created_at DESC LIMIT 1",
    ).first<{ id: string }>();
    return c.json({ latestId: row?.id ?? "" });
  });

  app.get("/__inbox", async (c) => {
    if (!isLocalInboxEnabled(c.env)) return c.notFound();
    await ensureTable(c.env);
    const { results } = await c.env.DB.prepare(
      "SELECT id, created_at, to_addr, from_addr, subject, html, text FROM dev_outbox ORDER BY created_at DESC LIMIT 100",
    ).all<Row>();
    return c.html(listView(results));
  });

  app.get("/__inbox/:id", async (c) => {
    if (!isLocalInboxEnabled(c.env)) return c.notFound();
    await ensureTable(c.env);
    const row = await c.env.DB.prepare(
      "SELECT id, created_at, to_addr, from_addr, subject, html, text FROM dev_outbox WHERE id = ?",
    )
      .bind(c.req.param("id"))
      .first<Row>();
    if (!row) return c.notFound();
    return c.html(detailView(row));
  });

  app.post("/__inbox/clear", async (c) => {
    if (!isLocalInboxEnabled(c.env)) return c.notFound();
    await ensureTable(c.env);
    await c.env.DB.prepare("DELETE FROM dev_outbox").run();
    return c.redirect("/__inbox");
  });
}
