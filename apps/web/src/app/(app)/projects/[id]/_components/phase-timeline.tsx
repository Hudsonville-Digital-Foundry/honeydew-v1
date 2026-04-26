"use client";

import type { ProjectPhase } from "@honeydew/core";
import { Fragment } from "react";

type PhaseWithSpent = ProjectPhase & { spentCents: number };

export function PhaseTimeline({
  phases,
  selectedId,
  onSelect,
}: {
  phases: PhaseWithSpent[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (phases.length === 0) {
    return (
      <p className="text-sm font-light text-muted-foreground">
        No phases yet. Add one to get started.
      </p>
    );
  }

  return (
    <div className="flex items-center gap-1 overflow-x-auto py-2">
      {phases.map((ph, i) => (
        <Fragment key={ph.id}>
          <button
            type="button"
            onClick={() => onSelect(ph.id)}
            className="flex flex-col items-center gap-1.5 px-2"
          >
            <div
              className={`h-3 w-3 rounded-full border-2 transition-colors ${
                ph.status === "done"
                  ? "bg-primary border-primary"
                  : ph.status === "in_progress"
                    ? "bg-background border-primary"
                    : "bg-background border-border/60"
              } ${selectedId === ph.id ? "ring-2 ring-primary/30 ring-offset-2 ring-offset-background" : ""}`}
            />
            <div
              className={`text-[11px] whitespace-nowrap ${
                ph.status === "in_progress"
                  ? "text-primary"
                  : ph.status === "done"
                    ? "text-foreground"
                    : "text-muted-foreground"
              }`}
            >
              {ph.name}
            </div>
          </button>
          {i < phases.length - 1 && (
            <div
              className={`h-px w-8 shrink-0 ${
                phases[i + 1].status !== "pending" ? "bg-primary" : "bg-border/40"
              }`}
            />
          )}
        </Fragment>
      ))}
    </div>
  );
}
