"use client";

import { cn, HomePulse, TooltipProvider } from "@honeydew/ui";
import { CheckSquare, FileText, Gauge, Leaf, LogOut, Package, Settings, Users, Wrench } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: Gauge },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/maintenance", label: "Maintenance", icon: Wrench },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/plants", label: "Plants", icon: Leaf },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/contractors", label: "Contractors", icon: Users },
];

export function Sidebar({ homeName, homeId: _homeId }: { homeName: string; homeId: string }) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <TooltipProvider delayDuration={0}>
      <aside className="flex h-full w-56 flex-col bg-aether-linen">
        {/* Home identity */}
        <div className="flex h-14 items-center gap-2.5 px-4">
          <HomePulse />
          <span className="truncate text-sm font-normal text-aether-text">{homeName}</span>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto p-2">
          <ul className="space-y-0.5">
            {navItems.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    className={cn(
                      "flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors",
                      active
                        ? "bg-aether-mint-soft text-aether-forest-deep"
                        : "text-aether-text-muted hover:text-aether-forest",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Settings + sign out at bottom */}
        <div className="p-2">
          <Link
            href="/settings"
            className={cn(
              "flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors",
              pathname.startsWith("/settings")
                ? "bg-aether-mint-soft text-aether-forest-deep"
                : "text-aether-text-muted hover:text-aether-forest",
            )}
          >
            <Settings className="h-4 w-4 shrink-0" />
            Settings
          </Link>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push("/login");
            }}
            className="flex w-full items-center gap-3 rounded-full px-3 py-2 text-sm text-aether-text-muted transition-colors hover:text-aether-forest"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            Sign out
          </button>
        </div>
      </aside>
    </TooltipProvider>
  );
}

// Mobile bottom tab bar — floating glass pill
const mobileNavItems = [
  { href: "/dashboard", label: "Home", icon: Gauge },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/maintenance", label: "Maintenance", icon: Wrench },
  { href: "/inventory", label: "Inventory", icon: Package },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function BottomTabBar() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full glass-surface px-2 py-2 soft-float md:hidden">
      {mobileNavItems.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-full px-3 py-1.5 text-[10px] transition-colors",
              active
                ? "bg-aether-mint-soft text-aether-forest-deep"
                : "text-aether-text-muted hover:text-aether-forest",
            )}
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
