"use client";

import { createContext, useContext } from "react";

export type MemberRole = "owner" | "member" | "guest";

type HomeContextValue = {
  homeId: string;
  organizationId: string;
  userId: string;
  userEmail: string;
  userName: string | null;
  userImage: string | null;
  climateZone: string | null;
  /**
   * The caller's role in the active home's organization. Guests are
   * read-only — the API enforces this at the homeMiddleware boundary; the
   * UI uses it to hide write-only surfaces and add a "Guest" badge.
   */
  role: MemberRole;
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
  organizationId,
  userId,
  userEmail,
  userName,
  userImage,
  climateZone,
  role,
  children,
}: HomeContextValue & { children: React.ReactNode }) {
  return (
    <HomeContext.Provider
      value={{
        homeId,
        organizationId,
        userId,
        userEmail,
        userName,
        userImage,
        climateZone,
        role,
      }}
    >
      {children}
    </HomeContext.Provider>
  );
}
