"use client";

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@honeydew/ui";
import { useState } from "react";
import { MSym } from "@/components/msym";
import { useHome } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { AddContractorSheet } from "../contractors/_components/add-contractor-sheet";
import { AddItemSheet as AddInventoryItemSheet } from "../inventory/_components/add-item-sheet";
import { AddItemSheet as AddMaintenanceItemSheet } from "../maintenance/_components/add-item-sheet";
import { AddTaskSheet } from "../tasks/_components/add-task-sheet";

function computeInitials(name: string | null, email: string): string {
  const source = name ?? email;
  const parts = source
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2);
  const initials = parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
  return initials || "?";
}

type CaptureKind = "task" | "maintenance" | "inventory" | "contractor";

const CAPTURE_OPTIONS: { kind: CaptureKind; icon: string; label: string }[] = [
  { kind: "task", icon: "checklist", label: "Add a chore" },
  { kind: "maintenance", icon: "build_circle", label: "Add maintenance" },
  { kind: "inventory", icon: "inventory_2", label: "Add an item" },
  { kind: "contractor", icon: "handyman", label: "Add a contractor" },
];

export function AppTopbar() {
  const { homeId, userEmail, userName } = useHomeContext();
  const { data: home } = useHome(homeId);
  const weekday = new Date().toLocaleDateString("en-US", { weekday: "long" });
  const initials = computeInitials(userName, userEmail);
  const [capture, setCapture] = useState<CaptureKind | null>(null);

  return (
    <>
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-border/30 bg-background/85 px-4 py-3 backdrop-blur sm:px-6 sm:py-4 md:px-8">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11px] font-mono uppercase tracking-widest text-muted-foreground">
            <span className="md:inline">{home?.name ?? "Home"}</span>
            <span className="hidden md:inline"> · {weekday}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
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
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-border/40 bg-card shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] hover:bg-accent"
            aria-label="Notifications"
          >
            <MSym name="notifications" size={16} />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" aria-label="Add something" className="h-9 px-3 sm:px-4">
                <MSym name="add" size={16} />
                <span className="hidden sm:inline">New</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {CAPTURE_OPTIONS.map((opt) => (
                <DropdownMenuItem
                  key={opt.kind}
                  onSelect={(e) => {
                    e.preventDefault();
                    setCapture(opt.kind);
                  }}
                  className="flex min-h-[44px] items-center gap-3"
                >
                  <MSym name={opt.icon} size={16} className="text-muted-foreground" />
                  <span>{opt.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/25 font-serif text-xs text-primary sm:h-8 sm:w-8 sm:text-sm">
            {initials}
          </div>
        </div>
      </div>

      <AddTaskSheet
        open={capture === "task"}
        onOpenChange={(open) => !open && setCapture(null)}
        hideTrigger
      />
      <AddMaintenanceItemSheet
        open={capture === "maintenance"}
        onOpenChange={(open) => !open && setCapture(null)}
        hideTrigger
      />
      <AddInventoryItemSheet
        open={capture === "inventory"}
        onOpenChange={(open) => !open && setCapture(null)}
        hideTrigger
      />
      <AddContractorSheet
        open={capture === "contractor"}
        onOpenChange={(open) => !open && setCapture(null)}
        hideTrigger
      />
    </>
  );
}
