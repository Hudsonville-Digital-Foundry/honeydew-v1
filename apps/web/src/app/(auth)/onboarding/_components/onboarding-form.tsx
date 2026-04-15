"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createHome } from "../actions";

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
    <form action={action} className="space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="name" className="text-sm font-medium">
          Home name <span className="text-destructive">*</span>
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          placeholder="The Johnson House"
          autoFocus
          className="border-input bg-background focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2"
        />
        <p className="text-muted-foreground text-xs">
          Pick something you'll recognize — you can change it in settings.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="address" className="text-sm font-medium">
          Address <span className="text-muted-foreground font-normal">(optional)</span>
        </label>
        <input
          id="address"
          name="address"
          type="text"
          placeholder="123 Main St, Springfield, IL 62701"
          className="border-input bg-background focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-sm outline-none focus-visible:ring-2"
        />
      </div>

      {error && <p className="text-destructive text-sm">{error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="bg-primary text-primary-foreground hover:bg-primary/90 w-full rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
      >
        {pending ? "Setting up your home…" : "Create my home"}
      </button>
    </form>
  );
}
