"use client";

import { Button } from "@honeydew/ui";
import { MSym } from "@/components/msym";
import { useHome } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { MobileSidebarTrigger } from "./app-sidebar";

function computeInitials(name: string | null, email: string): string {
  const source = name ?? email;
  const parts = source
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2);
  const initials = parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
  return initials || "?";
}

export function AppTopbar() {
  const { homeId, userEmail, userName } = useHomeContext();
  const { data: home } = useHome(homeId);
  const weekday = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const initials = computeInitials(userName, userEmail);

  return (
    <div className="sticky top-0 z-20 flex items-center justify-between border-b border-border/30 bg-background/85 px-6 py-4 backdrop-blur md:px-8">
      <div className="flex items-center gap-3">
        <MobileSidebarTrigger />
        <div>
          <div className="text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
            {home?.name ?? "Home"} · {weekday}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative hidden md:block">
          <MSym
            name="search"
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            className="h-9 w-72 rounded-md border border-border/40 bg-card pl-9 pr-16 text-sm text-foreground outline-none placeholder:text-muted-foreground/70 focus:ring-1 focus:ring-ring disabled:cursor-not-allowed"
            placeholder="Search tasks, inventory, docs…"
            disabled
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-muted-foreground">
            ⌘ K
          </kbd>
        </div>
        <button
          type="button"
          className="relative rounded-md border border-border/40 bg-card p-2 shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] hover:bg-accent"
          aria-label="Notifications"
        >
          <MSym name="notifications" size={16} />
        </button>
        <Button size="sm">
          <MSym name="add" size={14} />
          New
        </Button>
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/25 font-serif text-sm text-primary">
          {initials}
        </div>
      </div>
    </div>
  );
}
