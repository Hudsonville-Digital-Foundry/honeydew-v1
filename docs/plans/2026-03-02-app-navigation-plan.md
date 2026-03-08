# App Navigation Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a collapsible sidebar (desktop) and bottom tab bar (mobile) to the (app) route group so all pages are navigable.

**Architecture:** shadcn/ui Sidebar component for desktop with SidebarProvider wrapping the app layout. Custom BottomTabBar component for mobile (<768px) with a "More" sheet for overflow items. User menu in sidebar footer with sign-out capability.

**Tech Stack:** shadcn/ui sidebar + tooltip + avatar, lucide-react icons, Next.js usePathname for active state, Sheet for mobile "More" menu, Better Auth client for sign-out.

---

### Task 1: Install shadcn/ui sidebar, tooltip, and avatar components

**Files:**
- Create: `src/components/ui/sidebar.tsx` (via CLI)
- Create: `src/components/ui/tooltip.tsx` (via CLI)
- Create: `src/components/ui/avatar.tsx` (via CLI)

**Step 1: Install components**

Run: `bunx shadcn@latest add sidebar tooltip avatar`

This installs the sidebar component and its dependencies (tooltip for collapsed icon labels, avatar for user menu).

**Step 2: Verify installation**

Run: `ls src/components/ui/sidebar.tsx src/components/ui/tooltip.tsx src/components/ui/avatar.tsx`
Expected: All three files exist.

**Step 3: Commit**

```bash
git add src/components/ui/sidebar.tsx src/components/ui/tooltip.tsx src/components/ui/avatar.tsx
git commit -m "feat: install shadcn sidebar, tooltip, and avatar components"
```

---

### Task 2: Create navigation config

**Files:**
- Create: `src/config/navigation.ts`

**Step 1: Create the nav config file**

```ts
import {
  LayoutDashboard,
  CheckSquare,
  Wrench,
  FileText,
  HardHat,
  Settings,
  type LucideIcon,
} from "lucide-react"

export type NavItem = {
  title: string
  url: string
  icon: LucideIcon
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

export const navGroups: NavGroup[] = [
  {
    label: "Main",
    items: [
      { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
      { title: "Tasks", url: "/tasks", icon: CheckSquare },
      { title: "Maintenance", url: "/maintenance", icon: Wrench },
    ],
  },
  {
    label: "Manage",
    items: [
      { title: "Documents", url: "/documents", icon: FileText },
      { title: "Contractors", url: "/contractors", icon: HardHat },
    ],
  },
]

export const settingsItem: NavItem = {
  title: "Settings",
  url: "/settings",
  icon: Settings,
}

export const bottomTabItems: NavItem[] = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Tasks", url: "/tasks", icon: CheckSquare },
  { title: "Maintenance", url: "/maintenance", icon: Wrench },
  { title: "Documents", url: "/documents", icon: FileText },
]
```

**Step 2: Commit**

```bash
git add src/config/navigation.ts
git commit -m "feat: add navigation config with routes and icons"
```

---

### Task 3: Create the AppSidebar component

**Files:**
- Create: `src/components/app-sidebar.tsx`

**Step 1: Build the sidebar component**

This component uses shadcn's Sidebar primitives. It renders two nav groups ("Main" and "Manage") plus a footer with the user menu. Active state is determined by comparing `usePathname()` against each item's `url`.

```tsx
"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { navGroups, settingsItem } from "@/config/navigation"
import { NavUser } from "@/components/nav-user"

export function AppSidebar({ user }: { user: { name: string; email: string } }) {
  const pathname = usePathname()

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/dashboard">
                <div className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg text-sm font-bold">
                  H
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Honeydew</span>
                  <span className="truncate text-xs text-muted-foreground">Home Management</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        {navGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname.startsWith(item.url)}
                      tooltip={item.title}
                    >
                      <Link href={item.url}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              isActive={pathname.startsWith(settingsItem.url)}
              tooltip={settingsItem.title}
            >
              <Link href={settingsItem.url}>
                <settingsItem.icon />
                <span>{settingsItem.title}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <NavUser user={user} />
      </SidebarFooter>
    </Sidebar>
  )
}
```

**Step 2: Commit**

```bash
git add src/components/app-sidebar.tsx
git commit -m "feat: add AppSidebar component with nav groups and active state"
```

---

### Task 4: Create the NavUser component

**Files:**
- Create: `src/components/nav-user.tsx`

**Step 1: Build the user menu component**

Uses DropdownMenu (already installed) and Avatar. Shows user initial + name, with Settings link and Sign Out action.

```tsx
"use client"

import { useRouter } from "next/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { ChevronsUpDown, LogOut, Settings } from "lucide-react"
import { authClient } from "@/lib/auth-client"

export function NavUser({ user }: { user: { name: string; email: string } }) {
  const { isMobile } = useSidebar()
  const router = useRouter()
  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  async function handleSignOut() {
    await authClient.signOut()
    router.push("/login")
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg">{initials}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground">{user.email}</span>
              </div>
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuItem onClick={() => router.push("/settings")}>
              <Settings />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOut />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
```

**Step 2: Commit**

```bash
git add src/components/nav-user.tsx
git commit -m "feat: add NavUser component with avatar and sign-out"
```

---

### Task 5: Create the BottomTabBar component

**Files:**
- Create: `src/components/bottom-tab-bar.tsx`

**Step 1: Build the bottom tab bar**

Custom component visible only below `md` breakpoint. Has 4 direct-link tabs + a "More" tab that opens a Sheet with remaining items (Contractors, Settings, Sign Out).

```tsx
"use client"

import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import { Menu, HardHat, Settings, LogOut } from "lucide-react"
import { useState } from "react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { bottomTabItems } from "@/config/navigation"
import { authClient } from "@/lib/auth-client"
import { cn } from "@/lib/utils"

export function BottomTabBar() {
  const pathname = usePathname()
  const router = useRouter()
  const [moreOpen, setMoreOpen] = useState(false)

  async function handleSignOut() {
    await authClient.signOut()
    router.push("/login")
  }

  return (
    <>
      <nav className="fixed bottom-0 inset-x-0 z-50 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="flex h-14 items-center justify-around">
          {bottomTabItems.map((item) => {
            const isActive = pathname.startsWith(item.url)
            return (
              <Link
                key={item.url}
                href={item.url}
                className={cn(
                  "flex flex-1 flex-col items-center gap-0.5 py-1 text-[0.625rem]",
                  isActive
                    ? "text-primary font-medium"
                    : "text-muted-foreground"
                )}
              >
                <item.icon className="size-5" />
                <span>{item.title}</span>
              </Link>
            )
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 py-1 text-[0.625rem]",
              moreOpen ? "text-primary font-medium" : "text-muted-foreground"
            )}
          >
            <Menu className="size-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" showCloseButton={false}>
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
          </SheetHeader>
          <div className="grid gap-1 p-4">
            <Link
              href="/contractors"
              onClick={() => setMoreOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm",
                pathname.startsWith("/contractors")
                  ? "bg-accent text-accent-foreground font-medium"
                  : "text-foreground hover:bg-accent"
              )}
            >
              <HardHat className="size-5" />
              Contractors
            </Link>
            <Link
              href="/settings"
              onClick={() => setMoreOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm",
                pathname.startsWith("/settings")
                  ? "bg-accent text-accent-foreground font-medium"
                  : "text-foreground hover:bg-accent"
              )}
            >
              <Settings className="size-5" />
              Settings
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10"
            >
              <LogOut className="size-5" />
              Sign out
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
```

**Step 2: Commit**

```bash
git add src/components/bottom-tab-bar.tsx
git commit -m "feat: add BottomTabBar component with More sheet"
```

---

### Task 6: Update the (app) layout to wire everything together

**Files:**
- Modify: `src/app/(app)/layout.tsx`

**Step 1: Rewrite the layout**

The layout becomes a server component that calls `requireAuth()` to get the user, then renders `SidebarProvider` + `AppSidebar` + `SidebarInset` for the main content area. The `BottomTabBar` is rendered alongside for mobile. A `SidebarTrigger` in the header provides desktop collapse toggle.

```tsx
import { requireAuth } from "@/lib/require-auth"
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { AppSidebar } from "@/components/app-sidebar"
import { BottomTabBar } from "@/components/bottom-tab-bar"

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user } = await requireAuth()

  return (
    <SidebarProvider>
      <AppSidebar user={{ name: user.name, email: user.email }} />
      <SidebarInset>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4 md:px-6">
          <SidebarTrigger className="-ml-1 hidden md:flex" />
          <Separator orientation="vertical" className="mr-2 h-4 hidden md:block" />
        </header>
        <main className="flex-1 p-4 pb-20 md:p-6 md:pb-6">{children}</main>
      </SidebarInset>
      <BottomTabBar />
    </SidebarProvider>
  )
}
```

**Notes:**
- `pb-20` on mobile accounts for the 56px bottom tab bar + padding
- `md:pb-6` restores normal padding on desktop
- `SidebarTrigger` is hidden on mobile since we use the bottom tab bar there
- `requireAuth()` handles redirect to `/login` or `/onboarding` if needed

**Step 2: Verify the dev server compiles**

Run: `bun dev`

Open `http://localhost:3000/dashboard` in a browser. Verify:
- Sidebar renders on the left with "Honeydew" header
- Navigation items are grouped under "Main" and "Manage"
- Clicking items navigates between pages
- Active item is highlighted
- Collapse button (or Cmd+B) toggles to icon-only mode
- On mobile viewport, sidebar disappears and bottom tab bar appears

**Step 3: Commit**

```bash
git add src/app/(app)/layout.tsx
git commit -m "feat: wire sidebar and bottom tab bar into app layout"
```

---

### Task 7: Create placeholder pages for unbuilt routes

**Files:**
- Create: `src/app/(app)/documents/page.tsx`
- Create: `src/app/(app)/contractors/page.tsx`
- Create: `src/app/(app)/settings/page.tsx`

**Step 1: Create all three placeholder pages**

Each page is minimal — just a heading so the navigation routes work end-to-end.

`src/app/(app)/documents/page.tsx`:
```tsx
export default function DocumentsPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Documents</h1>
      <p className="text-muted-foreground mt-1">Manage your home documents.</p>
    </div>
  )
}
```

`src/app/(app)/contractors/page.tsx`:
```tsx
export default function ContractorsPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Contractors</h1>
      <p className="text-muted-foreground mt-1">Manage your trusted contractors.</p>
    </div>
  )
}
```

`src/app/(app)/settings/page.tsx`:
```tsx
export default function SettingsPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p className="text-muted-foreground mt-1">Manage your home and account settings.</p>
    </div>
  )
}
```

**Step 2: Verify all routes work**

Navigate to each route in the browser:
- `/documents` — shows "Documents" heading
- `/contractors` — shows "Contractors" heading
- `/settings` — shows "Settings" heading

Each should show the correct active state in both sidebar and bottom tab bar.

**Step 3: Commit**

```bash
git add src/app/(app)/documents/page.tsx src/app/(app)/contractors/page.tsx src/app/(app)/settings/page.tsx
git commit -m "feat: add placeholder pages for documents, contractors, and settings"
```

---

### Task 8: Final verification and cleanup

**Step 1: Full smoke test**

Run `bun dev` and verify all of the following:

Desktop (viewport > 768px):
- [ ] Sidebar visible with "Honeydew" header
- [ ] "Main" group: Dashboard, Tasks, Maintenance
- [ ] "Manage" group: Documents, Contractors
- [ ] Settings in sidebar footer
- [ ] User avatar + name in footer with dropdown (Settings, Sign Out)
- [ ] Active item highlighted on each page
- [ ] Collapse toggle works (Cmd+B or button)
- [ ] Collapsed state shows icons with tooltips
- [ ] No bottom tab bar visible

Mobile (viewport < 768px):
- [ ] No sidebar visible
- [ ] Bottom tab bar with 5 tabs (Dashboard, Tasks, Maintenance, Documents, More)
- [ ] "More" sheet opens with Contractors, Settings, Sign Out
- [ ] Active tab highlighted
- [ ] Content not hidden behind tab bar

**Step 2: Run lint**

Run: `bun lint`
Expected: No errors related to new files.

**Step 3: Fix any issues found, then commit**

```bash
git add -A
git commit -m "fix: address lint issues in navigation components"
```

Only run this step if lint found issues.
