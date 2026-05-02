"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@honeydew/ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { HomeAvatar } from "@/components/home-avatar";
import { MSym } from "@/components/msym";
import { Wordmark } from "@/components/wordmark";
import { signOut } from "@/lib/auth-client";
import { useHome, useHomes } from "@/lib/hooks";
import { useSubscription } from "@/lib/hooks/billing";
import { useHomeContext } from "@/lib/providers/home-provider";
import { AddHomeSheet } from "./add-home-sheet";

const PRIMARY_ITEMS = [
  { href: "/dashboard", icon: "dashboard", label: "Dashboard" },
  { href: "/tasks", icon: "checklist", label: "Tasks" },
  { href: "/maintenance", icon: "build_circle", label: "Maintenance" },
  { href: "/care-plans", icon: "assignment", label: "Care Plans" },
  { href: "/plants", icon: "local_florist", label: "Plants" },
  { href: "/projects", icon: "engineering", label: "Projects" },
];

const LIBRARY_ITEMS = [
  // `guestHidden` flags items that contain financially sensitive metadata
  // (purchase prices, warranty values, model numbers tied to ownership).
  // The owner can still link individual records into a guest-visible page
  // (a contractor, a manual) — we just don't surface the full lists.
  { href: "/inventory", icon: "inventory_2", label: "Inventory", guestHidden: true },
  { href: "/documents", icon: "folder", label: "Documents", guestHidden: true },
  { href: "/contractors", icon: "handyman", label: "Contractors" },
  { href: "/electrical", icon: "electric_bolt", label: "Electrical" },
  { href: "/plumbing", icon: "water_drop", label: "Plumbing" },
  { href: "/repairs", icon: "build", label: "Repairs", guestHidden: true },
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
            {home ? (
              <HomeAvatar home={home} size={32} />
            ) : (
              <div className="h-8 w-8 shrink-0 rounded-md bg-muted" />
            )}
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
              <HomeAvatar home={h} size={20} />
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

function NavLink({
  href,
  icon,
  label,
  active,
  onNavigate,
}: {
  href: string;
  icon: string;
  label: string;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={
        active
          ? "flex min-h-[44px] items-center gap-3 rounded-md bg-sidebar-accent px-3 py-2 text-sm text-foreground shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] transition-colors"
          : "flex min-h-[44px] items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground"
      }
    >
      <MSym name={icon} size={16} />
      <span className="flex-1">{label}</span>
    </Link>
  );
}

function initialsOf(name: string | null, email: string): string {
  const source = name?.trim() || email;
  const parts = source.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + second).toUpperCase() || "?";
}

function PlanPill() {
  const { data: sub } = useSubscription();
  if (!sub) return null;
  const tone =
    sub.status === "past_due"
      ? "border-destructive/40 bg-destructive/10 text-destructive"
      : sub.status === "active"
        ? "border-primary/40 bg-primary/10 text-primary"
        : "border-border/40 bg-muted text-muted-foreground";
  const label =
    sub.status === "trialing"
      ? "Trial"
      : sub.status === "past_due"
        ? "Past due"
        : sub.status === "active"
          ? sub.isFounder
            ? "Founder"
            : "Family"
          : "Free";
  return (
    <span
      className={`mt-0.5 inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] uppercase tracking-wide ${tone}`}
    >
      {label}
    </span>
  );
}

function UserMenu({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const { userName, userEmail, userImage } = useHomeContext();
  const display = userName?.trim() || userEmail;

  async function handleSignOut() {
    onNavigate?.();
    await signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-md border border-border/30 bg-card px-3 py-2 text-left shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] hover:bg-accent"
        >
          <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border/30 bg-muted text-[11px] font-medium text-muted-foreground">
            {userImage ? (
              // biome-ignore lint/performance/noImgElement: avatar source is dynamic and on the api worker origin; next/image would require remotePatterns config
              <img src={userImage} alt="" className="size-full object-cover" />
            ) : (
              initialsOf(userName, userEmail)
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm text-foreground">{display}</div>
            <div className="truncate text-[11px] text-muted-foreground">{userEmail}</div>
            <PlanPill />
          </div>
          <MSym name="unfold_more" size={14} className="text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel className="truncate font-normal text-muted-foreground">
          {userEmail}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile" onClick={onNavigate} className="flex items-center gap-2">
            <MSym name="person" size={14} />
            <span>Profile</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/household" onClick={onNavigate} className="flex items-center gap-2">
            <MSym name="home_work" size={14} />
            <span>Household</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings" onClick={onNavigate} className="flex items-center gap-2">
            <MSym name="settings" size={14} />
            <span>Settings</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            void handleSignOut();
          }}
          className="flex items-center gap-2 text-destructive focus:text-destructive"
        >
          <MSym name="logout" size={14} />
          <span>Sign out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SidebarFooter({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="mt-6">
      <UserMenu onNavigate={onNavigate} />
    </div>
  );
}

function GuestBanner() {
  return (
    <div className="mb-3 flex items-center gap-2 rounded-md border border-primary/40 bg-primary/8 px-2.5 py-1.5 text-[11px] text-primary">
      <MSym name="visibility" size={12} />
      <span className="flex-1">Guest view — read-only</span>
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { homeId, role } = useHomeContext();
  const pathname = usePathname();
  const isGuest = role === "guest";
  const libraryItems = isGuest ? LIBRARY_ITEMS.filter((it) => !it.guestHidden) : LIBRARY_ITEMS;

  return (
    <>
      <Link href="/dashboard" className="mb-6 flex items-center gap-2 px-2" onClick={onNavigate}>
        <Wordmark size="md" />
      </Link>

      <HomeSwitcher activeHomeId={homeId} />

      {isGuest && <GuestBanner />}

      <nav className="flex-1 space-y-0.5">
        {PRIMARY_ITEMS.map((it) => (
          <NavLink
            key={it.href}
            href={it.href}
            icon={it.icon}
            label={it.label}
            active={pathname.startsWith(it.href)}
            onNavigate={onNavigate}
          />
        ))}

        <div className="mt-5 mb-1 px-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground/70">
          Library
        </div>
        {libraryItems.map((it) => (
          <NavLink
            key={it.href}
            href={it.href}
            icon={it.icon}
            label={it.label}
            active={pathname.startsWith(it.href)}
            onNavigate={onNavigate}
          />
        ))}
      </nav>

      <SidebarFooter onNavigate={onNavigate} />
    </>
  );
}

/**
 * Mobile "More" sheet. Surfaces the routes not in the bottom-tab nav, the
 * HomeSwitcher, settings, and the premium-preview card.
 */
export function MoreSheetContent({ onNavigate }: { onNavigate?: () => void }) {
  const { homeId, role } = useHomeContext();
  const pathname = usePathname();
  const isGuest = role === "guest";
  const libraryItems = isGuest ? LIBRARY_ITEMS.filter((it) => !it.guestHidden) : LIBRARY_ITEMS;

  return (
    <>
      <Link href="/dashboard" className="mb-6 flex items-center gap-2 px-2" onClick={onNavigate}>
        <Wordmark size="md" />
      </Link>

      <HomeSwitcher activeHomeId={homeId} />

      {isGuest && <GuestBanner />}

      <nav className="flex-1 space-y-0.5">
        {[...PRIMARY_ITEMS, ...libraryItems].map((it) => (
          <NavLink
            key={it.href}
            href={it.href}
            icon={it.icon}
            label={it.label}
            active={pathname.startsWith(it.href)}
            onNavigate={onNavigate}
          />
        ))}
      </nav>

      <SidebarFooter onNavigate={onNavigate} />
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
