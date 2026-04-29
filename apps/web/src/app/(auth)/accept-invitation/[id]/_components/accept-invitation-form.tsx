"use client";

import { Button } from "@honeydew/ui";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient, organization } from "@/lib/auth-client";
import { toastError, toastSuccess } from "@/lib/toasts";

type InvitationView = {
  id: string;
  email: string;
  role: string;
  status: string;
  organizationName: string;
  inviterEmail: string | null;
};

export function AcceptInvitationForm({ invitationId }: { invitationId: string }) {
  const router = useRouter();
  const session = authClient.useSession();
  const sessionEmail = session.data?.user.email ?? null;

  const [invite, setInvite] = useState<InvitationView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"accept" | "reject" | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await organization.getInvitation({ query: { id: invitationId } });
        if (cancelled) return;
        if (res.error) {
          setLoadError(res.error.message ?? "Invitation not found.");
          return;
        }
        const data = res.data as Record<string, unknown> | null;
        if (!data) {
          setLoadError("Invitation not found.");
          return;
        }
        setInvite({
          id: invitationId,
          email: String(data.email ?? ""),
          role: String(data.role ?? "member"),
          status: String(data.status ?? "pending"),
          organizationName: String(data.organizationName ?? "this household"),
          inviterEmail: (data.inviterEmail as string | null | undefined) ?? null,
        });
      } catch (err) {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : "Couldn't load this invitation.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [invitationId]);

  async function handleAccept() {
    if (!invite) return;
    setBusy("accept");
    try {
      const res = await organization.acceptInvitation({ invitationId: invite.id });
      if (res.error) throw new Error(res.error.message ?? "Couldn't accept the invitation.");
      toastSuccess(`You've joined ${invite.organizationName}.`);
      // The user now belongs to a new org with its own home(s). Let
      // requireAuth resolve where to land — it'll pick a home or send to
      // /select-home if there are multiple.
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      toastError("Couldn't accept the invitation.", err);
    } finally {
      setBusy(null);
    }
  }

  async function handleReject() {
    if (!invite) return;
    setBusy("reject");
    try {
      const res = await organization.rejectInvitation({ invitationId: invite.id });
      if (res.error) throw new Error(res.error.message ?? "Couldn't decline the invitation.");
      toastSuccess("Invitation declined.");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      toastError("Couldn't decline the invitation.", err);
    } finally {
      setBusy(null);
    }
  }

  if (loadError) {
    return (
      <div className="w-full max-w-md rounded-2xl bg-card p-10 shadow-sm text-center">
        <h1 className="font-serif text-2xl font-light text-foreground tracking-[-0.02em]">
          This invitation isn't available.
        </h1>
        <p className="mt-3 text-sm font-light text-muted-foreground">{loadError}</p>
      </div>
    );
  }

  if (!invite) {
    return (
      <div className="w-full max-w-md rounded-2xl bg-card p-10 shadow-sm text-center">
        <p className="text-sm font-light text-muted-foreground">Loading invitation…</p>
      </div>
    );
  }

  if (invite.status !== "pending") {
    return (
      <div className="w-full max-w-md rounded-2xl bg-card p-10 shadow-sm text-center">
        <h1 className="font-serif text-2xl font-light text-foreground tracking-[-0.02em]">
          This invitation has already been {invite.status}.
        </h1>
        <p className="mt-3 text-sm font-light text-muted-foreground">
          Ask whoever sent it to send a fresh one.
        </p>
      </div>
    );
  }

  // Better Auth scopes invitations to the recipient's email. If the signed-in
  // user has a different email, accepting will fail server-side — surface that
  // clearly before they click.
  const wrongAccount = sessionEmail && invite.email && sessionEmail !== invite.email;

  return (
    <div className="w-full max-w-md rounded-2xl bg-card p-10 shadow-sm">
      <div className="mb-8">
        <span className="text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">
          You've been invited
        </span>
        <h1 className="mt-3 font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Join {invite.organizationName}
        </h1>
        <p className="mt-3 text-sm font-light text-muted-foreground">
          {invite.inviterEmail ? `${invite.inviterEmail} added you ` : "You were added "}
          as a {invite.role}.
        </p>
      </div>

      {wrongAccount && (
        <div className="mb-6 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          This invitation was sent to <strong>{invite.email}</strong> but you're signed in as{" "}
          <strong>{sessionEmail}</strong>. Sign out and sign back in with the invited address to
          accept.
        </div>
      )}

      <div className="flex items-center gap-3">
        <Button
          type="button"
          onClick={handleAccept}
          disabled={busy !== null || Boolean(wrongAccount)}
          className="flex-1"
        >
          {busy === "accept" ? "Joining…" : "Accept"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={handleReject}
          disabled={busy !== null}
          className="flex-1"
        >
          {busy === "reject" ? "Declining…" : "Decline"}
        </Button>
      </div>
    </div>
  );
}
