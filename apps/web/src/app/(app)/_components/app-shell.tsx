import { AppSidebar } from "./app-sidebar";
import { AppTopbar } from "./app-topbar";
import { BottomTabNav } from "./bottom-tab-nav";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <AppSidebar />
      <main className="relative flex-1 overflow-x-hidden">
        <AppTopbar />
        <div className="mx-auto max-w-7xl p-4 pb-[calc(env(safe-area-inset-bottom)+6rem)] sm:p-6 md:p-8 md:pb-8">
          {children}
        </div>
      </main>
      <BottomTabNav />
    </div>
  );
}
