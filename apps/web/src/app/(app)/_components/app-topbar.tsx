"use client";

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@honeydew/ui";
import { useEffect, useState } from "react";
import { MSym } from "@/components/msym";
import { NotificationsBell } from "@/components/notifications/notifications-bell";
import { CommandPalette } from "@/components/search/command-palette";
import { useHome } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { type CaptureKind, useSheetTrigger } from "./sheet-trigger-provider";

const CAPTURE_OPTIONS: { kind: CaptureKind; icon: string; label: string }[] = [
  { kind: "task", icon: "checklist", label: "Add a chore" },
  { kind: "maintenance", icon: "build_circle", label: "Add maintenance" },
  { kind: "inventory", icon: "inventory_2", label: "Add an item" },
  { kind: "contractor", icon: "handyman", label: "Add a contractor" },
];

export function AppTopbar() {
  const { homeId } = useHomeContext();
  const { data: home } = useHome(homeId);
  const weekday = new Date().toLocaleDateString("en-US", { weekday: "long" });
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
      <div className="z-20 flex shrink-0 items-center justify-between gap-3 border-b border-border bg-background/92 px-3 py-3 backdrop-blur sm:px-5 lg:px-7">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            <span className="md:inline">{home?.name ?? "Home"}</span>
            <span className="hidden md:inline"> · {weekday}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden h-9 w-[min(22rem,34vw)] min-w-64 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm text-muted-foreground shadow-sm transition-colors hover:bg-secondary/70 hover:text-foreground md:flex"
          >
            <MSym name="search" size={16} />
            <span className="flex-1 text-left">Search tasks, inventory, docs…</span>
            <kbd className="font-mono text-[10px]">⌘ K</kbd>
          </button>
          <NotificationsBell />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" aria-label="Add something" className="h-9 px-3 shadow-sm sm:px-4">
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
        </div>
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </>
  );
}
