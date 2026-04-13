import { BottomTabBar, Sidebar } from "@/components/app-nav";

// TODO: replace with real home name from session once auth is wired
const HOME_NAME = "My Home";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden md:flex md:shrink-0">
        <Sidebar homeName={HOME_NAME} />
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
