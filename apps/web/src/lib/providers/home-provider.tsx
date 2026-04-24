"use client";

import { createContext, useContext } from "react";

type HomeContextValue = {
  homeId: string;
  userId: string;
  climateZone: string | null;
};

const HomeContext = createContext<HomeContextValue | null>(null);

export function useHomeContext(): HomeContextValue {
  const ctx = useContext(HomeContext);
  if (!ctx) throw new Error("useHomeContext must be used within HomeProvider");
  return ctx;
}

/** Back-compat alias — matches the old `useDb()` call sites. */
export const useDb = useHomeContext;

export function HomeProvider({
  homeId,
  userId,
  climateZone,
  children,
}: HomeContextValue & { children: React.ReactNode }) {
  return (
    <HomeContext.Provider value={{ homeId, userId, climateZone }}>
      {children}
    </HomeContext.Provider>
  );
}
