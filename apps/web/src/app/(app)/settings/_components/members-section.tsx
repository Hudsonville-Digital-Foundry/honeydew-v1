"use client";

import { useState } from "react";
import { Plus, Send } from "lucide-react";
import { Button } from "@honeydew/ui";

type Member = {
  userId: string;
  role: string;
  userName: string;
  userEmail: string;
};

type PendingInvite = {
  id: string;
  email: string;
  role: string;
};

type Props = {
  members: Member[];
  pendingInvites: PendingInvite[];
  homeId: string;
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function MembersSection({ members, pendingInvites, homeId }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localInvites, setLocalInvites] = useState<PendingInvite[]>(pendingInvites);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ homeId, email }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError((data as { error?: string }).error ?? "Something went wrong. Please try again.");
        return;
      }

      const data = (await res.json()) as { id: string; email: string; role: string };
      setLocalInvites((prev) => [
        ...prev,
        { id: data.id, email: data.email, role: data.role },
      ]);
      setEmail("");
      setShowForm(false);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
          Household
        </h2>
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

      <div className="rounded-2xl bg-card px-5 whisper-lift">
        {members.map((member) => (
          <div
            key={member.userId}
            className="flex items-center gap-3 py-4 first:pt-5 last:pb-5"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-aether-mint-soft text-xs font-medium text-aether-forest-deep">
              {getInitials(member.userName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-normal text-aether-text truncate">{member.userName}</p>
              <p className="text-xs font-light text-aether-text-muted truncate">
                {member.userEmail}
              </p>
            </div>
            <span className="shrink-0 text-xs font-light text-aether-text-muted capitalize">
              {member.role}
            </span>
          </div>
        ))}

        {localInvites.map((invite) => (
          <div
            key={invite.id}
            className="flex items-center gap-3 py-4 first:pt-5 last:pb-5"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-aether-mint-soft text-xs font-medium text-aether-forest-deep">
              ?
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-normal text-aether-text truncate">{invite.email}</p>
              <p className="text-xs font-light text-aether-text-muted">Invite pending</p>
            </div>
            <span className="shrink-0 text-xs font-light text-aether-text-muted capitalize">
              {invite.role}
            </span>
          </div>
        ))}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="mt-4 rounded-2xl bg-card px-5 py-5 whisper-lift">
          <label
            htmlFor="invite-email"
            className="mb-1 block text-xs font-medium text-aether-text-muted tracking-[0.02em]"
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
              className="flex-1 border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text placeholder:text-aether-text-muted focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors"
            />
            <Button
              variant="anchor"
              size="pill-sm"
              type="submit"
              disabled={isSubmitting}
            >
              <Send className="mr-1 h-3 w-3" />
              Send
            </Button>
          </div>
          {error && (
            <p className="mt-2 text-xs text-red-500">{error}</p>
          )}
        </form>
      )}
    </section>
  );
}
