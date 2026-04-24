"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function AcceptInvitePageWrapper() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
          <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
            Joining the home…
          </h1>
        </div>
      }
    >
      <AcceptInvitePage />
    </Suspense>
  );
}

type State = "loading" | "unauthenticated" | "error";

function AcceptInvitePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [state, setState] = useState<State>("loading");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setErrorMessage("No invite token found. This link may be invalid or expired.");
      setState("error");
      return;
    }

    async function tryAccept() {
      const sessionResult = await authClient.getSession();

      if (!sessionResult?.data?.session) {
        setState("unauthenticated");
        return;
      }

      try {
        const res = await fetch("/api/invites/accept", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          setErrorMessage(
            (body as { error?: string }).error ?? "Something went wrong accepting the invite.",
          );
          setState("error");
          return;
        }

        router.push("/dashboard");
      } catch {
        setErrorMessage("Something went wrong. Please try again.");
        setState("error");
      }
    }

    tryAccept();
  }, [token, router]);

  const redirectBase = `/accept-invite?token=${encodeURIComponent(token)}`;

  if (state === "loading") {
    return (
      <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Joining the home…
        </h1>
        <p className="mt-3 text-sm font-light text-muted-foreground">
          Just a moment while we set things up.
        </p>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Something went wrong.
        </h1>
        <p className="mt-3 text-sm font-light text-muted-foreground">{errorMessage}</p>
        <p className="mt-6 text-sm font-light text-muted-foreground">
          <Link
            href="/"
            className="text-primary underline underline-offset-4 hover:text-primary/80"
          >
            Back to home
          </Link>
        </p>
      </div>
    );
  }

  // unauthenticated
  return (
    <div className="w-full max-w-sm rounded-2xl bg-card p-10 shadow-sm">
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          You've been invited.
        </h1>
        <p className="mt-3 text-sm font-light text-muted-foreground">
          Sign in or create an account to join the home.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <Link
          href={`/login?redirect=${encodeURIComponent(redirectBase)}`}
          className="w-full rounded-full bg-primary px-6 py-3 text-center text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-[0.98]"
        >
          Sign in
        </Link>
        <Link
          href={`/register?redirect=${encodeURIComponent(redirectBase)}`}
          className="w-full rounded-full border border-border/40 px-6 py-3 text-center text-sm font-light text-foreground transition-colors hover:border-primary"
        >
          Create an account
        </Link>
      </div>
    </div>
  );
}
