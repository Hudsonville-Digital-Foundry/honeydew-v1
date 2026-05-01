"use client";

import { useState, useTransition } from "react";
import { selectHome } from "../actions";

type Home = {
  id: string;
  organizationId: string;
  name: string;
  address: string | null;
};

type Org = { id: string; name: string };

export function SelectHomeForm({
  byOrg,
  defaultHomeId,
}: {
  byOrg: { org: Org; homes: Home[] }[];
  defaultHomeId: string | null;
}) {
  // Pre-select the existing default if there is one, otherwise the first home
  // — gives the user a single click to continue when nothing has changed.
  const firstHomeId = byOrg.flatMap((g) => g.homes)[0]?.id ?? "";
  const [selectedId, setSelectedId] = useState<string>(defaultHomeId ?? firstHomeId);
  const [makeDefault, setMakeDefault] = useState<boolean>(true);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedId) {
      setError("Pick a home to continue.");
      return;
    }
    setError(null);
    const formData = new FormData();
    formData.set("homeId", selectedId);
    if (makeDefault) formData.set("makeDefault", "on");
    startTransition(async () => {
      try {
        await selectHome(formData);
      } catch (err) {
        // Server action redirects throw a special object we let bubble; only
        // genuine failures land here.
        if (err && typeof err === "object" && "digest" in err) throw err;
        setError(err instanceof Error ? err.message : "Could not save your choice.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-6">
        {byOrg.map(({ org, homes }) => (
          <div key={org.id}>
            <h2 className="mb-3 text-xs font-medium tracking-[0.02em] text-muted-foreground">
              {org.name}
            </h2>
            <div className="space-y-2">
              {homes.map((home) => {
                const isSelected = selectedId === home.id;
                return (
                  <label
                    key={home.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 transition-colors ${
                      isSelected
                        ? "border-primary/60 bg-primary/8 shadow-sm"
                        : "border-transparent bg-muted/40 hover:bg-muted"
                    }`}
                  >
                    <input
                      type="radio"
                      name="homeId"
                      value={home.id}
                      checked={isSelected}
                      onChange={() => setSelectedId(home.id)}
                      className="mt-0.5 accent-primary"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-normal text-foreground">{home.name}</p>
                      {home.address && (
                        <p className="truncate text-xs font-light text-muted-foreground">
                          {home.address}
                        </p>
                      )}
                    </div>
                    {home.id === defaultHomeId && (
                      <span className="shrink-0 rounded-full border border-border/50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                        Current default
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <label className="flex items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          checked={makeDefault}
          onChange={(e) => setMakeDefault(e.target.checked)}
          className="accent-primary"
        />
        Remember this as my default home
      </label>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <button
        type="submit"
        disabled={pending || !selectedId}
        className="w-full rounded-2xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Taking you in…" : "Continue"}
      </button>
    </form>
  );
}
