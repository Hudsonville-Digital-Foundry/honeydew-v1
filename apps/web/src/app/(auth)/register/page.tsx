"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signUp } from "@/lib/auth-client";

const ghostInputClass =
  "w-full border-0 border-b border-aether-outline/40 bg-transparent px-0 py-2 text-sm text-aether-text placeholder:text-aether-text-muted focus:border-aether-mint focus:border-b-2 focus:outline-none transition-colors";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error } = await signUp.email({ name, email, password });
    if (error) {
      setError(error.message ?? "We couldn't create the account. Try again?");
      setLoading(false);
      return;
    }
    const redirect = new URLSearchParams(window.location.search).get("redirect") ?? "/onboarding";
    router.push(redirect);
  }

  return (
    <div className="w-full max-w-sm rounded-2xl bg-card p-10 quiet-shadow">
      <div className="mb-8">
        <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">Make a home.</h1>
        <p className="mt-2 text-sm font-light text-aether-text-muted">
          Honeydew is the quiet OS for the place you live.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <label htmlFor="name" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
            Your name
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={ghostInputClass}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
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
          <label htmlFor="password" className="text-xs font-medium text-aether-text-muted tracking-[0.02em]">
            Password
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
          <p className="text-xs font-light text-aether-text-muted">At least 8 characters.</p>
        </div>

        {error && <p className="text-sm font-light text-destructive">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full rounded-full bg-aether-forest px-6 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
        >
          {loading ? "Setting things up…" : "Continue"}
        </button>
      </form>

      <p className="mt-8 text-center text-sm font-light text-aether-text-muted">
        Already have an account?{" "}
        <Link href="/login" className="text-aether-forest underline underline-offset-4 hover:text-aether-mint">
          Sign in
        </Link>
      </p>
    </div>
  );
}
