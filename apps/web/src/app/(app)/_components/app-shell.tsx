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
        <div className="flex min-h-screen">
          <AppSidebar />
          <main className="relative flex-1 overflow-x-hidden">
            <TrialBanner />
            <AppTopbar />
            <div className="p-4 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:p-6 md:p-8 md:pb-8">
              {children}
            </div>
          </main>
          <BottomTabNav />
        </div>
      </SheetTriggerProvider>
    </SearchProvider>
  );
}
