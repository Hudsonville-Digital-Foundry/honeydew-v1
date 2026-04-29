"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

export default function ResetPasswordForm() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordInner />
    </Suspense>
  );
}

function ResetPasswordInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const errorParam = searchParams.get("error");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => router.push("/login"), 1500);
    return () => clearTimeout(id);
  }, [done, router]);

  if (errorParam || !token) {
    return (
      <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Link expired.
        </h1>
        <p className="mt-2 text-sm font-light text-muted-foreground">
          Reset links expire after about an hour and can only be used once.
        </p>
        <Link
          href="/forgot-password"
          className="mt-8 inline-block text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80"
        >
          Send a new link
        </Link>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }

    setLoading(true);
    const { error } = await authClient.resetPassword({
      newPassword: password,
      token: token ?? undefined,
    });
    if (error) {
      setError(error.message ?? "We couldn't reset your password. Try again?");
      setLoading(false);
      return;
    }
    setDone(true);
    setLoading(false);
  }

  if (done) {
    return (
      <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Password updated.
        </h1>
        <p className="mt-2 text-sm font-light text-muted-foreground">Redirecting you to sign in…</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Choose a new password.
        </h1>
        <p className="mt-2 text-sm font-light text-muted-foreground">Use at least 8 characters.</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label
            htmlFor="password"
            className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
          >
            New password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={ghostInputClass}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label
            htmlFor="confirm"
            className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
          >
            Confirm password
          </label>
          <input
            id="confirm"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={ghostInputClass}
          />
        </div>

        {error && <p className="text-sm font-light text-destructive">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full rounded-full bg-primary px-6 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
        >
          {loading ? "Updating…" : "Update password"}
        </button>
      </form>
    </div>
  );
}
