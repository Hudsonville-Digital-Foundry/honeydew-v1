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
