"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn, signUp } from "@/lib/auth-client";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

type Mode = "magic" | "password";

export default function RegisterForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("magic");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);

  function getRedirect() {
    const path = new URLSearchParams(window.location.search).get("redirect") ?? "/onboarding";
    return `${window.location.origin}${path}`;
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error } = await signIn.magicLink({
      email,
      name,
      callbackURL: getRedirect(),
    });
    if (error) {
      console.error("[register] magic link send failed:", error);
      setError(error.message ?? "We couldn't send the link. Try again?");
      setLoading(false);
      return;
    }
    setMagicLinkSent(true);
    setLoading(false);
  }

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error } = await signUp.email({ name, email, password });
    if (error) {
      setError(error.message ?? "We couldn't create the account. Try again?");
      setLoading(false);
      return;
    }
    router.push(getRedirect());
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setMagicLinkSent(false);
  }

  if (magicLinkSent) {
    return (
      <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Check your inbox.
        </h1>
        <p className="mt-2 text-sm font-light text-muted-foreground">We sent a sign-in link to:</p>
        <p className="mt-1 break-all text-sm font-medium text-foreground" title={email}>
          {email}
        </p>
        <p className="mt-3 text-xs font-light text-muted-foreground">
          Open it from this device to finish setting up your home.
        </p>
        <button
          type="button"
          onClick={() => {
            setMagicLinkSent(false);
            setEmail("");
          }}
          className="mt-8 text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80"
        >
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Make a home.
        </h1>
        <p className="mt-2 text-sm font-light text-muted-foreground">
          Honeydew is the quiet OS for the place you live.
        </p>
      </div>

      <SocialSignInRow />

      {mode === "magic" ? (
        <form onSubmit={handleMagicLink} className="flex flex-col gap-6">
          <NameField value={name} onChange={setName} />
          <EmailField value={email} onChange={setEmail} />

          {error && <p className="text-sm font-light text-destructive">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full rounded-full bg-primary px-6 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? "Sending link…" : "Email me a sign-in link"}
          </button>

          <button
            type="button"
            onClick={() => switchMode("password")}
            className="text-center text-sm font-light text-muted-foreground hover:text-foreground transition-colors"
          >
            Set a password instead
          </button>
        </form>
      ) : (
        <form onSubmit={handlePassword} className="flex flex-col gap-6">
          <NameField value={name} onChange={setName} />
          <EmailField value={email} onChange={setEmail} />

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
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={ghostInputClass}
            />
            <p className="text-xs font-light text-muted-foreground">At least 8 characters.</p>
          </div>

          {error && <p className="text-sm font-light text-destructive">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full rounded-full bg-primary px-6 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? "Setting things up…" : "Continue"}
          </button>

          <button
            type="button"
            onClick={() => switchMode("magic")}
            className="text-center text-sm font-light text-muted-foreground hover:text-foreground transition-colors"
          >
            Email me a sign-in link instead
          </button>
        </form>
      )}

      <p className="mt-8 text-center text-sm font-light text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="text-primary underline underline-offset-4 hover:text-primary/80"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

function NameField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="name" className="text-xs font-medium text-muted-foreground tracking-[0.02em]">
        Your name
      </label>
      <input
        id="name"
        type="text"
        autoComplete="name"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={ghostInputClass}
      />
    </div>
  );
}

function EmailField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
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
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={ghostInputClass}
      />
    </div>
  );
}

const SOCIAL_PROVIDERS: Array<{ id: string; label: string }> = [];

function SocialSignInRow() {
  if (SOCIAL_PROVIDERS.length === 0) return null;
  return (
    <div className="mb-6 flex flex-col gap-3">
      {SOCIAL_PROVIDERS.map((p) => (
        <button
          key={p.id}
          type="button"
          className="w-full rounded-full border border-border/60 bg-background px-6 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          Continue with {p.label}
        </button>
      ))}
      <div className="relative my-2 flex items-center">
        <div className="flex-grow border-t border-border/40" />
        <span className="mx-4 text-xs font-light text-muted-foreground">or</span>
        <div className="flex-grow border-t border-border/40" />
      </div>
    </div>
  );
}
