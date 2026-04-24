"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MSym } from "@/components/msym";
import { Wordmark } from "@/components/wordmark";
import { useHome } from "@/lib/hooks";
import { useHomeContext } from "@/lib/providers/home-provider";

const ITEMS = [
  { href: "/dashboard", icon: "dashboard", label: "Dashboard" },
  { href: "/tasks", icon: "checklist", label: "Tasks" },
  { href: "/maintenance", icon: "build_circle", label: "Maintenance" },
  { href: "/inventory", icon: "inventory_2", label: "Inventory" },
  { href: "/documents", icon: "folder", label: "Documents" },
  { href: "/contractors", icon: "handyman", label: "Contractors" },
  { href: "/plants", icon: "local_florist", label: "Plants" },
];

export function AppSidebar() {
  const { homeId } = useHomeContext();
  const { data: home } = useHome(homeId);
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border/30 bg-sidebar px-3 py-5 md:flex">
      <Link href="/dashboard" className="mb-6 flex items-center gap-2 px-2">
        <Wordmark size="md" />
      </Link>

      {/* Home switcher — placeholder, multi-home switching is a future feature */}
      <button
        type="button"
        className="mb-5 flex items-center gap-3 rounded-md border border-border/30 bg-card px-3 py-2 text-left shadow-[3px_3px_2px_0px_hsl(88_22%_35%_/_0.07)] hover:bg-accent"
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
          <div className="truncate text-[11px] text-muted-foreground">{home?.address ?? "—"}</div>
        </div>
        <MSym name="unfold_more" size={14} className="text-muted-foreground" />
      </button>

      <nav className="flex-1 space-y-0.5">
        {ITEMS.map((it) => {
          const active = pathname.startsWith(it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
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
    </aside>
  );
}
