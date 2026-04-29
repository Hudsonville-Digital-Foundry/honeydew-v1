"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

type Row = { email: string; role: "member" | "admin"; error: string | null };

const blankRow = (): Row => ({ email: "", role: "member", error: null });

export function InviteStep({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([blankRow()]);
  const [submitting, setSubmitting] = useState(false);

  function update(i: number, patch: Partial<Row>) {
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }

  function remove(i: number) {
    setRows((rs) => (rs.length === 1 ? rs : rs.filter((_, idx) => idx !== i)));
  }

  function add() {
    setRows((rs) => [...rs, blankRow()]);
  }

  function finish() {
    router.push("/dashboard");
    router.refresh();
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const filled = rows
      .map((r, i) => ({ row: r, index: i, email: r.email.trim() }))
      .filter((r) => r.email.length > 0);

    if (filled.length === 0) {
      finish();
      return;
    }

    setSubmitting(true);
    let allOk = true;
    // Sequential — Better Auth's org plugin doesn't love concurrent invites
    // against the same org, and the volume here is tiny.
    for (const { row, index, email } of filled) {
      try {
        const res = await authClient.organization.inviteMember({
          email,
          role: row.role,
          organizationId,
        });
        if (res.error) {
          allOk = false;
          update(index, { error: res.error.message ?? "Couldn't send invite." });
        } else {
          update(index, { error: null });
        }
      } catch (err) {
        allOk = false;
        update(index, {
          error: err instanceof Error ? err.message : "Couldn't send invite.",
        });
      }
    }
    setSubmitting(false);

    if (allOk) finish();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {rows.map((row, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: rows are reordered only via remove(); index is stable enough for this short-lived list
          <div key={i} className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <input
                type="email"
                value={row.email}
                onChange={(e) => update(i, { email: e.target.value, error: null })}
                placeholder="someone@example.com"
                className={ghostInputClass}
                aria-label={`Invitee ${i + 1} email`}
              />
              <select
                value={row.role}
                onChange={(e) => update(i, { role: e.target.value as Row["role"] })}
                className="rounded-md border border-border/40 bg-transparent px-2 py-1 text-xs text-muted-foreground"
                aria-label={`Invitee ${i + 1} role`}
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={() => remove(i)}
                  className="text-xs font-light text-muted-foreground hover:text-destructive"
                  aria-label={`Remove invitee ${i + 1}`}
                >
                  Remove
                </button>
              )}
            </div>
            {row.error && <p className="text-xs font-light text-destructive">{row.error}</p>}
          </div>
        ))}

        <button
          type="button"
          onClick={add}
          className="self-start text-xs font-medium text-primary hover:underline"
        >
          + Add another
        </button>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={finish}
          disabled={submitting}
          className="flex-1 rounded-full border border-border/60 bg-transparent px-6 py-3 text-sm font-medium text-foreground transition hover:bg-muted disabled:opacity-50"
        >
          Skip for now
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 rounded-full bg-primary px-6 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
        >
          {submitting ? "Sending…" : "Send invites"}
        </button>
      </div>
    </form>
  );
}
