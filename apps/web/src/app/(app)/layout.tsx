import { requireAuth } from "@/lib/require-auth";
import { BottomTabBar, Sidebar } from "@/components/app-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, homeId } = await requireAuth();

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden md:flex md:shrink-0">
        <Sidebar homeName={user.name} homeId={homeId} />
      </div>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto pb-16 md:pb-0">
        {children}
      </main>

      {/* Mobile bottom tabs */}
      <BottomTabBar />
    </div>
  );
}
