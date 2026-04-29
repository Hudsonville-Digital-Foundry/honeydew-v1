"use client";

import { Button } from "@honeydew/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { organization } from "@/lib/auth-client";
import { useHomeContext } from "@/lib/providers/home-provider";
import { toastPromise } from "@/lib/toasts";

type Member = {
  id: string;
  userId: string;
  role: string;
  user?: { id: string; email?: string | null; name?: string | null } | null;
  createdAt: string | Date;
};

type Invitation = {
  id: string;
  email: string;
  role: string;
  status: string;
  organizationId: string;
};

const fullOrgKey = (organizationId: string) => ["org", "full", organizationId] as const;

export function MembersSection() {
  const { organizationId } = useHomeContext();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: fullOrgKey(organizationId),
    enabled: Boolean(organizationId),
    queryFn: async () => {
      const res = await organization.getFullOrganization({
        query: { organizationId },
      });
      if (res.error) throw new Error(res.error.message ?? "Could not load household");
      return res.data;
    },
  });

  const members: Member[] = (data?.members as Member[] | undefined) ?? [];
  const invitations: Invitation[] = (data?.invitations as Invitation[] | undefined) ?? [];
  const pendingInvites = invitations.filter((i) => i.status === "pending");

  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const target = email.trim();
    try {
      await toastPromise(
        (async () => {
          const res = await organization.inviteMember({
            email: target,
            role: "member",
            organizationId,
          });
          if (res.error) {
            console.error("[members] invite send failed:", res.error);
            throw new Error(res.error.message ?? "Could not send invite.");
          }
          return res.data;
        })(),
        {
          loading: `Inviting ${target}…`,
          success: `Invite sent to ${target}.`,
          error: (err) => (err instanceof Error ? err.message : "Could not send invite."),
        },
      );
      setEmail("");
      setShowForm(false);
      qc.invalidateQueries({ queryKey: fullOrgKey(organizationId) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevoke(invitationId: string) {
    try {
      await toastPromise(
        (async () => {
          const res = await organization.cancelInvitation({ invitationId });
          if (res.error) throw new Error(res.error.message ?? "Could not revoke invite.");
          return res.data;
        })(),
        {
          loading: "Revoking invite…",
          success: "Invite revoked.",
          error: (err) => (err instanceof Error ? err.message : "Could not revoke invite."),
        },
      );
      qc.invalidateQueries({ queryKey: fullOrgKey(organizationId) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke invite.");
    }
  }

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-medium text-muted-foreground tracking-[0.02em]">Members</h2>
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
            const name = m.user?.name?.trim() ?? "";
            const email = m.user?.email ?? "";
            const primary = name || email || `User ${m.userId.slice(0, 8)}`;
            const secondary = name && email ? email : "Active member";
            const initials = (name || email || m.userId).slice(0, 2).toUpperCase();
            return (
              <div key={m.id} className="flex items-center gap-3 py-4 first:pt-5 last:pb-5">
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
            No pending invites. Invite someone to share your household.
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
                onClick={() => handleRevoke(invite.id)}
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
            <Button variant="anchor" size="pill-sm" type="submit" disabled={submitting}>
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
