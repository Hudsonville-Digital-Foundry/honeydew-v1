"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";
import { createHome } from "../actions";

const ghostInputClass =
  "w-full border-0 border-b border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:border-b-2 focus:outline-none transition-colors";

export function OnboardingForm() {
  const router = useRouter();
  const [error, action, pending] = useActionState(createHome, null);
  const wasPending = useRef(false);

  useEffect(() => {
    if (wasPending.current && !pending && error === null) {
      router.push("/dashboard");
    }
    wasPending.current = pending;
  }, [pending, error, router]);

  return (
    <form action={action} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <label
          htmlFor="name"
          className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
        >
          What do you call this home?
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          placeholder="The Johnson House"
          autoFocus
          className={ghostInputClass}
        />
        <p className="text-xs font-light text-muted-foreground">
          Pick something you'll recognize — change it anytime.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <label
          htmlFor="address"
          className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
        >
          Where it lives <span className="font-light text-muted-foreground">(optional)</span>
        </label>
        <input
          id="address"
          name="address"
          type="text"
          placeholder="123 Main St, Springfield, IL"
          className={ghostInputClass}
        />
      </div>

      {error && <p className="text-sm font-light text-destructive">{error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="mt-2 w-full rounded-full bg-primary px-6 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
      >
        {pending ? "Setting up your home…" : "Make this home"}
      </button>
    </form>
  );
}
