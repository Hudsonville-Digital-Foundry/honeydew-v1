"use client";

import { BottomTabBar, Sidebar } from "@/components/app-nav";

type Props = {
  homeName: string;
  homeId: string;
  children: React.ReactNode;
};

export function AppShell({ homeName, homeId, children }: Props) {
  return (
    <div className="flex h-screen overflow-hidden">
      <div className="hidden md:flex md:shrink-0">
        <Sidebar homeName={homeName} homeId={homeId} />
      </div>
      <main className="flex-1 overflow-y-auto pb-16 md:pb-0">{children}</main>
      <BottomTabBar />
    </div>
  );
}
