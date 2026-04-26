import "server-only";
import { cookies } from "next/headers";

const COOKIE_NAME = "honeydew_active_home";
const MAX_AGE = 365 * 24 * 60 * 60; // 1 year

export async function getHomeCookie(): Promise<string | null> {
  const store = await cookies();
  return store.get(COOKIE_NAME)?.value ?? null;
}

export async function setHomeCookie(homeId: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, homeId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearHomeCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
