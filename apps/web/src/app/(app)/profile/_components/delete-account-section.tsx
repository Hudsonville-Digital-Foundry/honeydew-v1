"use client";

import { Button, Card } from "@honeydew/ui";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useHomeContext } from "@/lib/providers/home-provider";
import { toastError } from "@/lib/toasts";

export function DeleteAccountSection() {
  const router = useRouter();
  const { userEmail } = useHomeContext();
  const [open, setOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matches = confirmEmail.trim().toLowerCase() === userEmail.toLowerCase();

  async function handleDelete() {
    if (!matches) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await authClient.deleteUser();
      if (res.error) {
        const msg = res.error.message ?? "Couldn't delete your account.";
        setError(msg);
        toastError(msg);
        setSubmitting(false);
        return;
      }
      // Account is gone — server-side hooks have torn down owned-only orgs
      // and their homes. Bounce to the login screen.
      router.push("/login");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Couldn't delete your account.";
      setError(msg);
      toastError(msg);
      setSubmitting(false);
    }
  }

  return (
    <Card className="border border-destructive/30 bg-destructive/5 p-6">
      <h2 className="text-sm font-medium text-destructive">Delete account</h2>
      <p className="mt-1 text-xs font-light text-muted-foreground">
        Permanently removes your account, your sessions, and any households where you are
        the sole member (along with all homes, tasks, and documents inside them). If you
        share a household with others, transfer ownership to another admin first — we
        won't delete an account that would orphan a shared household.
      </p>

      {!open ? (
        <div className="mt-4 flex justify-end">
          <Button
            type="button"
            variant="outline"
            className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setOpen(true)}
          >
            Delete my account
          </Button>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <label
            htmlFor="confirm-email"
            className="block text-xs font-medium text-muted-foreground tracking-[0.02em]"
          >
            Type <span className="font-mono text-foreground">{userEmail}</span> to confirm
          </label>
          <input
            id="confirm-email"
            type="email"
            autoComplete="off"
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            placeholder={userEmail}
            className="w-full border-0 border-b-2 border-border bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-destructive focus:outline-none transition-colors"
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setOpen(false);
                setConfirmEmail("");
                setError(null);
              }}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!matches || submitting}
              onClick={handleDelete}
            >
              {submitting ? "Deleting…" : "Permanently delete"}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
