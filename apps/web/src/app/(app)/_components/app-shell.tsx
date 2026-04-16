"use client";

import { BottomTabBar, Sidebar } from "@/components/app-nav";
import { DbProvider } from "@/lib/db";

type Props = {
  homeName: string;
  homeId: string;
  userId: string;
  children: React.ReactNode;
};

export function AppShell({ homeName, homeId, userId, children }: Props) {
  return (
    <DbProvider homeId={homeId} userId={userId}>
      <div className="flex h-screen overflow-hidden">
        <div className="hidden md:flex md:shrink-0">
          <Sidebar homeName={homeName} homeId={homeId} />
        </div>
        <main className="flex-1 overflow-y-auto pb-16 md:pb-0">{children}</main>
        <BottomTabBar />
      </div>
    </DbProvider>
  );
}
