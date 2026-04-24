import { Fragment } from "react";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { DesignTag } from "@/components/tag";

type Phase = { p: string; done: boolean; active?: boolean };

const KITCHEN_PHASES: Phase[] = [
  { p: "Design", done: true },
  { p: "Demo", done: true },
  { p: "Cabinets", done: true },
  { p: "Counters", done: false, active: true },
  { p: "Paint", done: false },
  { p: "Punchlist", done: false },
];

export function ProjectsCard() {
  return (
    <KodamaCard className="p-0">
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <div className="flex items-center gap-2">
          <MSym name="architecture" size={16} className="text-muted-foreground" />
          <span className="text-sm text-foreground">Projects</span>
          <span className="text-xs text-muted-foreground">· 2</span>
          <DesignTag className="ml-2">Coming soon</DesignTag>
        </div>
        <span className="text-[11px] text-muted-foreground">New project →</span>
      </div>
      <div className="space-y-4 px-5 pb-5">
        {/* Kitchen */}
        <div className="rounded-md border border-border/30 bg-background/60 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-serif text-base text-foreground">
                Kitchen refresh, phase 2
              </div>
              <div className="text-[11px] text-muted-foreground">
                Started Mar 8 · target Jun 1 · 3 contractors
              </div>
            </div>
            <DesignTag tone="primary">In progress</DesignTag>
          </div>
          <div className="mt-3 flex items-center gap-1">
            {KITCHEN_PHASES.map((ph, i, arr) => (
              <Fragment key={ph.p}>
                <div className="flex flex-col items-center gap-1">
                  <div
                    className={`h-3 w-3 rounded-full border ${
                      ph.done
                        ? "bg-primary border-primary"
                        : ph.active
                          ? "bg-background border-primary"
                          : "bg-background border-border/60"
                    }`}
                  >
                    {ph.active && (
                      <span className="block h-full w-full animate-ping rounded-full bg-primary/40" />
                    )}
                  </div>
                  <div
                    className={`text-[10px] ${
                      ph.active ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {ph.p}
                  </div>
                </div>
                {i < arr.length - 1 && (
                  <div
                    className={`h-px flex-1 ${
                      arr[i + 1].done || arr[i + 1].active ? "bg-primary" : "bg-border/40"
                    }`}
                  />
                )}
              </Fragment>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 text-[11px]">
            <div>
              <div className="text-muted-foreground">Budget</div>
              <div className="text-foreground">$14,200 / $18,000</div>
            </div>
            <div>
              <div className="text-muted-foreground">Tasks</div>
              <div className="text-foreground">11 done · 4 open</div>
            </div>
            <div>
              <div className="text-muted-foreground">Docs</div>
              <div className="text-foreground">8 linked</div>
            </div>
          </div>
        </div>

        {/* Deck */}
        <div className="rounded-md border border-border/30 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-serif text-base text-foreground">Back deck resealing</div>
              <div className="text-[11px] text-muted-foreground">
                Draft · awaiting quote from 2 contractors
              </div>
            </div>
            <DesignTag>Planning</DesignTag>
          </div>
        </div>
      </div>
    </KodamaCard>
  );
}
