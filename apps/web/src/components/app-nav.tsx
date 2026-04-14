"use client";

import { cn, Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@honeydew/ui";
import { CheckSquare, FileText, Gauge, Leaf, LogOut, Settings, Users, Wrench } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: Gauge },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/maintenance", label: "Maintenance", icon: Wrench },
  { href: "/plants", label: "Plants", icon: Leaf },
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/contractors", label: "Contractors", icon: Users },
];

export function Sidebar({ homeName, homeId: _homeId }: { homeName: string; homeId: string }) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <TooltipProvider delayDuration={0}>
      <aside className="bg-sidebar border-sidebar-border flex h-full w-56 flex-col border-r">
        {/* Logo / home name */}
        <div className="border-sidebar-border flex h-14 items-center border-b px-4">
          <span className="text-sidebar-foreground truncate text-sm font-semibold">{homeName}</span>
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto p-2">
          <ul className="space-y-0.5">
            {navItems.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                    pathname === href || pathname.startsWith(`${href}/`)
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Settings at bottom */}
        <div className="border-sidebar-border border-t p-2">
          <Link
            href="/settings"
            className={cn(
              "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
              pathname.startsWith("/settings")
                ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                : "",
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
            className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            Sign out
          </button>
        </div>
      </aside>
    </TooltipProvider>
  );
}

// Mobile bottom tab bar — 5 primary destinations
const mobileNavItems = [
  { href: "/dashboard", label: "Home", icon: Gauge },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/maintenance", label: "Maintenance", icon: Wrench },
  { href: "/plants", label: "Plants", icon: Leaf },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function BottomTabBar() {
  const pathname = usePathname();

  return (
    <nav className="bg-background border-border fixed right-0 bottom-0 left-0 z-50 flex border-t md:hidden">
      {mobileNavItems.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-1 py-2 text-xs transition-colors",
              active ? "text-primary" : "text-muted-foreground hover:text-foreground",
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
