"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api/errors";
import { useCreateHome } from "@/lib/hooks";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

export function OnboardingForm() {
  const router = useRouter();
  const createHome = useCreateHome();
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameInputRef.current?.focus();
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const formData = new FormData(e.currentTarget);
    const name = (formData.get("name") as string | null)?.trim() ?? "";
    const address = (formData.get("address") as string | null)?.trim() || null;

    if (!name) {
      setError("Home name is required.");
      return;
    }

    try {
      const home = await createHome.mutateAsync({ name, address });
      // Pin the new home as active so requireAuth resolves it on /dashboard.
      await fetch("/api/active-home", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ homeId: home.id }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  }

  const pending = createHome.isPending;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <label
          htmlFor="name"
          className="text-xs font-medium text-muted-foreground tracking-[0.02em]"
        >
          What do you call this home?
        </label>
        <input
          ref={nameInputRef}
          id="name"
          name="name"
          type="text"
          required
          placeholder="The Johnson House"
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
