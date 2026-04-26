"use client";

import { useEffect, useState } from "react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@honeydew/ui";
import { MSym } from "@/components/msym";
import { CommandPalette } from "@/components/search/command-palette";
import { useHome } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { type CaptureKind, useSheetTrigger } from "./sheet-trigger-provider";

function computeInitials(name: string | null, email: string): string {
  const source = name ?? email;
  const parts = source
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2);
  const initials = parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
  return initials || "?";
}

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
  const { openSheet } = useSheetTrigger();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden md:flex h-9 w-72 items-center gap-2 rounded-md border border-border/40 bg-card px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <MSym name="search" size={16} />
            <span className="flex-1 text-left">Search tasks, inventory, docs…</span>
            <kbd className="font-mono text-[10px]">⌘ K</kbd>
          </button>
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
                    openSheet(opt.kind);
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
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </>
  );
}
