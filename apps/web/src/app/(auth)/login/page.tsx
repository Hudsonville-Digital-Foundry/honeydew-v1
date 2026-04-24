"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn } from "@/lib/auth-client";

const ghostInputClass =
  "w-full border-0 border-b border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:border-b-2 focus:outline-none transition-colors";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error } = await signIn.email({ email, password });
    if (error) {
      setError(error.message ?? "We couldn't sign you in. Try again?");
      setLoading(false);
      return;
    }
    const redirect = new URLSearchParams(window.location.search).get("redirect") ?? "/dashboard";
    router.push(redirect);
  }

  return (
    <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Welcome back.
        </h1>
        <p className="mt-2 text-sm font-light text-muted-foreground">
          Sign in to keep the home in sync.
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

        <div className="flex flex-col gap-2">
          <label
            htmlFor="password"
            className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={ghostInputClass}
          />
        </div>

        {error && <p className="text-sm font-light text-destructive">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full rounded-full bg-primary px-6 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="mt-8 text-center text-sm font-light text-muted-foreground">
        New here?{" "}
        <Link
          href="/register"
          className="text-primary underline underline-offset-4 hover:text-primary/80"
        >
          Make a home
        </Link>
      </p>
    </div>
  );
}
