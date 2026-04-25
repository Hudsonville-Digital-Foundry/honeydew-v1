"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@honeydew/ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MSym } from "@/components/msym";
import { Wordmark } from "@/components/wordmark";
import { useHome, useHomes } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";
import { AddHomeSheet } from "./add-home-sheet";

const ITEMS = [
  { href: "/dashboard", icon: "dashboard", label: "Dashboard" },
  { href: "/tasks", icon: "checklist", label: "Tasks" },
  { href: "/maintenance", icon: "build_circle", label: "Maintenance" },
  { href: "/electrical", icon: "electric_bolt", label: "Electrical" },
  { href: "/inventory", icon: "inventory_2", label: "Inventory" },
  { href: "/documents", icon: "folder", label: "Documents" },
  { href: "/contractors", icon: "handyman", label: "Contractors" },
  { href: "/plants", icon: "local_florist", label: "Plants" },
];

function HomeSwitcher({ activeHomeId }: { activeHomeId: string }) {
  const router = useRouter();
  const { data: homes = [] } = useHomes();
  const { data: home } = useHome(activeHomeId);
  const [addOpen, setAddOpen] = useState(false);

  async function selectHome(homeId: string) {
    if (homeId === activeHomeId) return;
    await fetch("/api/active-home", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ homeId }),
    });
    router.refresh();
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="mb-5 flex w-full items-center gap-3 rounded-md border border-border/30 bg-card px-3 py-2 text-left shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] hover:bg-accent"
          >
            <div
              className="h-8 w-8 shrink-0 rounded-md border border-border/30"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(135deg, oklch(0.88 0.05 91) 0 6px, oklch(0.84 0.07 90) 6px 7px)",
              }}
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm text-foreground">{home?.name ?? "Home"}</div>
              <div className="truncate text-[11px] text-muted-foreground">
                {home?.address ?? "—"}
              </div>
            </div>
            <MSym name="unfold_more" size={14} className="text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60">
          {homes.map((h) => (
            <DropdownMenuItem
              key={h.id}
              onSelect={(e) => {
                e.preventDefault();
                void selectHome(h.id);
              }}
              className="flex items-center gap-2"
            >
              <span className="flex-1 truncate">{h.name}</span>
              {h.id === activeHomeId && <MSym name="check" size={14} className="text-primary" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              setAddOpen(true);
            }}
            className="flex items-center gap-2"
          >
            <MSym name="add" size={14} />
            <span>Add another home</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AddHomeSheet open={addOpen} onOpenChange={setAddOpen} />
    </>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { homeId } = useHomeContext();
  const pathname = usePathname();

  return (
    <>
      <Link href="/dashboard" className="mb-6 flex items-center gap-2 px-2" onClick={onNavigate}>
        <Wordmark size="md" />
      </Link>

      <HomeSwitcher activeHomeId={homeId} />

      <nav className="flex-1 space-y-0.5">
        {ITEMS.map((it) => {
          const active = pathname.startsWith(it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              onClick={onNavigate}
              className={
                active
                  ? "flex items-center gap-3 rounded-md bg-sidebar-accent px-3 py-2 text-sm text-foreground shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] transition-colors"
                  : "flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground"
              }
            >
              <MSym name={it.icon} size={16} />
              <span className="flex-1">{it.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-6 space-y-2">
        <Link
          href="/settings"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
        >
          <MSym name="settings" size={16} /> Settings
        </Link>
        <div className="rounded-md border border-primary/20 bg-primary/10 p-3">
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest text-primary">
            <MSym name="bolt" size={12} fill={1} /> Premium preview
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Transfer, tenant mode, mobile app — on the roadmap.
          </p>
        </div>
      </div>
    </>
  );
}

export function AppSidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border/30 bg-sidebar px-3 py-5 md:flex">
      <SidebarContent />
    </aside>
  );
}

export function MobileSidebarTrigger() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close the sheet whenever the route changes. `pathname` is intentionally
  // listed as a dependency even though the body doesn't read it — we want the
  // effect to re-fire on every navigation.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname triggers re-run
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-md border border-border/40 bg-card p-2 shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] hover:bg-accent md:hidden"
          aria-label="Open menu"
        >
          <MSym name="menu" size={20} />
        </button>
      </SheetTrigger>
      <SheetContent side="left" className="w-60 border-r border-border/30 bg-sidebar p-0">
        <div className="flex h-full flex-col px-3 py-5">
          <SidebarContent onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
