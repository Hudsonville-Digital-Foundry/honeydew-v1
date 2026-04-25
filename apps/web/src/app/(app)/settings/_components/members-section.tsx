"use client";

import { Button } from "@honeydew/ui";
import { Plus, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { useCreateInvite, useHomeMembers, useInvites, useRevokeInvite } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";

export function MembersSection() {
  const { homeId } = useDb();
  const { data: invites = [] } = useInvites(homeId);
  const { data: members = [] } = useHomeMembers(homeId);
  const createInvite = useCreateInvite(homeId);
  const revokeInvite = useRevokeInvite(homeId);

  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const pendingInvites = invites.filter((i) => i.status === "pending");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createInvite.mutateAsync({ email });
      setEmail("");
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-medium text-muted-foreground tracking-[0.02em]">Household</h2>
        <Button
          variant="whisper"
          size="pill-sm"
          type="button"
          onClick={() => {
            setShowForm((v) => !v);
            setError(null);
          }}
        >
          <Plus className="mr-1 h-3 w-3" />
          Invite someone
        </Button>
      </div>

      {members.length > 0 && (
        <div className="mb-4 rounded-2xl bg-card px-5 shadow-sm">
          {members.map((m) => {
            const primary = m.name?.trim() || m.email || `User ${m.userId.slice(0, 8)}`;
            const secondary = m.name?.trim() && m.email ? m.email : "Active member";
            const initials = (m.name?.trim() || m.email || m.userId).slice(0, 2).toUpperCase();
            return (
              <div
                key={`${m.homeId}-${m.userId}`}
                className="flex items-center gap-3 py-4 first:pt-5 last:pb-5"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-medium text-primary">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-normal text-foreground truncate">{primary}</p>
                  <p className="text-xs font-light text-muted-foreground truncate">{secondary}</p>
                </div>
                <span className="shrink-0 text-xs font-light text-muted-foreground capitalize">
                  {m.role}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded-2xl bg-card px-5 shadow-sm">
        {pendingInvites.length === 0 ? (
          <p className="py-5 text-sm font-light text-muted-foreground">
            No pending invites. Invite someone to share this home.
          </p>
        ) : (
          pendingInvites.map((invite) => (
            <div
              key={invite.id}
              className="group flex items-center gap-3 py-4 first:pt-5 last:pb-5"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-medium text-primary">
                ?
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-normal text-foreground truncate">{invite.email}</p>
                <p className="text-xs font-light text-muted-foreground">Invite pending</p>
              </div>
              <span className="shrink-0 text-xs font-light text-muted-foreground capitalize">
                {invite.role}
              </span>
              <button
                type="button"
                onClick={() => revokeInvite.mutate(invite.id)}
                className="shrink-0 text-muted opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-destructive transition-opacity"
                aria-label={`Revoke invite for ${invite.email}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="mt-4 rounded-2xl bg-card px-5 py-5 shadow-sm">
          <label
            htmlFor="invite-email"
            className="mb-1 block text-xs font-medium text-muted-foreground tracking-[0.02em]"
          >
            Their email
          </label>
          <div className="flex items-end gap-3">
            <input
              id="invite-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="partner@example.com"
              className="flex-1 border-0 border-b-2 border-border bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
            />
            <Button variant="anchor" size="pill-sm" type="submit" disabled={createInvite.isPending}>
              <Send className="mr-1 h-3 w-3" />
              Send
            </Button>
          </div>
          {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
        </form>
      )}
    </section>
  );
}
