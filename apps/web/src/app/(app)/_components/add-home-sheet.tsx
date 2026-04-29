"use client";

import { Button, Sheet, SheetContent, SheetHeader, SheetTitle } from "@honeydew/ui";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api/errors";
import { useCreateHome } from "@/lib/hooks";

const ghostInputClass =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function AddHomeSheet({ open, onOpenChange }: Props) {
  const router = useRouter();
  const createHome = useCreateHome();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setName("");
      setAddress("");
      // Defer focus until the sheet is actually mounted
      requestAnimationFrame(() => nameInputRef.current?.focus());
    }
  }, [open]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Home name is required.");
      return;
    }

    try {
      const home = await createHome.mutateAsync({
        name: trimmedName,
        address: address.trim() || null,
      });
      // Set the new home active so the user lands inside it.
      await fetch("/api/active-home", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ homeId: home.id }),
      });
      onOpenChange(false);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === "PLAN_HOME_LIMIT") {
        const tier = (err.details?.tier as string | undefined) ?? "free";
        setError(
          tier === "free"
            ? "Free supports 1 home. Upgrade to Family to add another."
            : "Family supports 2 homes. Pro tier with multi-home pricing is coming.",
        );
        return;
      }
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  }

  const pending = createHome.isPending;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-serif text-2xl font-light tracking-[-0.02em]">
            Add another home
          </SheetTitle>
          <p className="text-sm font-light text-muted-foreground">
            Honeydew keeps each home separate — different records, different schedules. You can
            switch between them anytime.
          </p>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="add-home-name"
              className="text-xs font-medium tracking-[0.02em] text-muted-foreground"
            >
              What do you call this home?
            </label>
            <input
              ref={nameInputRef}
              id="add-home-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="The lake place"
              className={ghostInputClass}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="add-home-address"
              className="text-xs font-medium tracking-[0.02em] text-muted-foreground"
            >
              Where it lives <span className="font-light text-muted-foreground">(optional)</span>
            </label>
            <input
              id="add-home-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="42 Birch Lane, Stowe, VT"
              className={ghostInputClass}
            />
          </div>

          {error && <p className="text-sm font-light text-destructive">{error}</p>}

          <div className="mt-2 flex items-center gap-3">
            <Button
              type="submit"
              variant="anchor"
              size="pill"
              disabled={pending}
              className="flex-1"
            >
              {pending ? "Setting up your home…" : "Make this home"}
            </Button>
            <Button
              type="button"
              variant="whisper"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
