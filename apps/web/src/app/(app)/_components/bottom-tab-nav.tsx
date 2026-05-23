"use client";

import { Sheet, SheetContent, SheetTrigger } from "@honeydew/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MSym } from "@/components/msym";
import { MoreSheetContent } from "./app-sidebar";

const TABS = [
  { href: "/dashboard", icon: "dashboard", label: "Home" },
  { href: "/tasks", icon: "checklist", label: "Tasks" },
  { href: "/maintenance", icon: "build_circle", label: "Care" },
  { href: "/inventory", icon: "inventory_2", label: "Inventory" },
] as const;

const PRIMARY_HREFS = new Set<string>(TABS.map((t) => t.href));

export function BottomTabNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  // Close the More sheet when the route changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname triggers re-run
  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  const onPrimaryRoute = TABS.some((t) => pathname.startsWith(t.href));
  const moreActive = !onPrimaryRoute;

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-card/95 shadow-[0_-12px_32px_-28px_rgba(22,48,42,0.65)] backdrop-blur lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {TABS.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={
              active
                ? "flex min-h-16 flex-1 flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold uppercase tracking-widest text-primary"
                : "flex min-h-16 flex-1 flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground"
            }
          >
            <MSym name={tab.icon} size={20} fill={active ? 1 : 0} />
            <span>{tab.label}</span>
          </Link>
        );
      })}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetTrigger asChild>
          <button
            type="button"
            className={
              moreActive
                ? "flex min-h-16 flex-1 flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold uppercase tracking-widest text-primary"
                : "flex min-h-16 flex-1 flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground"
            }
            aria-label="More"
          >
            <MSym name="more_horiz" size={20} fill={moreActive ? 1 : 0} />
            <span>More</span>
          </button>
        </SheetTrigger>
        <SheetContent
          side="left"
          className="w-[min(22rem,88vw)] border-r border-sidebar-border bg-sidebar p-0"
        >
          <div className="flex h-full flex-col px-3 py-5">
            <MoreSheetContent onNavigate={() => setMoreOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
}

export { PRIMARY_HREFS };
