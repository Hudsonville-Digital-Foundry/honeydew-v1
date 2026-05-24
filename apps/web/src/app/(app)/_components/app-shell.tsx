"use client";

import { useHomeContext } from "@/lib/providers/home-provider";
import { SearchProvider } from "@/lib/search";
import { AppSidebar } from "./app-sidebar";
import { AppTopbar } from "./app-topbar";
import { BottomTabNav } from "./bottom-tab-nav";
import { SheetTriggerProvider } from "./sheet-trigger-provider";
import { TrialBanner } from "./trial-banner";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { homeId } = useHomeContext();
  return (
    <SearchProvider homeId={homeId}>
      <SheetTriggerProvider>
        <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
          <AppSidebar />
          <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
            <TrialBanner />
            <AppTopbar />
            <div className="grain min-h-0 flex-1 overflow-auto p-3 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:p-5 lg:p-7 lg:pb-7 xl:p-8">
              {children}
            </div>
          </main>
          <BottomTabNav />
        </div>
      </SheetTriggerProvider>
    </SearchProvider>
  );
}
