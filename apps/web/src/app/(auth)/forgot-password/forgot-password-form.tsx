"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error } = await authClient.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      setError(error.message ?? "We couldn't send the reset email. Try again?");
      setLoading(false);
      return;
    }
    setSent(true);
    setLoading(false);
  }

  if (sent) {
    return (
      <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Check your inbox.
        </h1>
        <p className="mt-2 text-sm font-light text-muted-foreground">
          If an account exists for this address, we just sent it a reset link:
        </p>
        <p className="mt-1 break-all text-sm font-medium text-foreground" title={email}>
          {email}
        </p>
        <p className="mt-3 text-xs font-light text-muted-foreground">
          The link expires in about an hour.
        </p>
        <Link
          href="/login"
          className="mt-8 inline-block text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Reset your password.
        </h1>
        <p className="mt-2 text-sm font-light text-muted-foreground">
          We'll email you a link to set a new one.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label
            htmlFor="email"
            className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
          >
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={ghostInputClass}
          />
        </div>

        {error && <p className="text-sm font-light text-destructive">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full rounded-full bg-primary px-6 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
        >
          {loading ? "Sending link…" : "Email me a reset link"}
        </button>
      </form>

      <p className="mt-8 text-center text-sm font-light text-muted-foreground">
        Remembered it?{" "}
        <Link
          href="/login"
          className="text-primary underline underline-offset-4 hover:text-primary/80"
        >
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
