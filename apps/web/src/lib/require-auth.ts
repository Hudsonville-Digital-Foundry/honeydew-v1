import type { Home } from "@honeydew/core";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError } from "./api/errors";
import { serverApi } from "./api/server";

const ACTIVE_HOME_COOKIE = "honeydew_active_home";

type SessionResponse = {
  user: { id: string; email: string; name?: string | null } | null;
  session: unknown;
} | null;

/**
 * Server-side auth guard. Returns the current session user + active homeId.
 * Redirects to /login if no valid session exists.
 * Redirects to /onboarding if the user has no home yet.
 *
 * Active home is resolved from the `honeydew_active_home` cookie when present,
 * falling back to the first home returned from the API. Both session and home
 * membership lookups go through the API worker via the service binding — no
 * direct DB access from the Next.js app.
 */
export async function requireAuth(): Promise<{
  user: { id: string; email: string; name: string | null };
  homeId: string;
}> {
  let session: SessionResponse = null;
  try {
    session = await serverApi.get<SessionResponse>("/api/auth/get-session");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      redirect("/login");
    }
    throw err;
  }

  if (!session?.user) {
    redirect("/login");
  }

  let homes: Home[] = [];
  try {
    homes = await serverApi.get<Home[]>("/v1/homes");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      redirect("/login");
    }
    throw err;
  }

  if (homes.length === 0) {
    redirect("/onboarding");
  }

  const cookieStore = await cookies();
  const preferredId = cookieStore.get(ACTIVE_HOME_COOKIE)?.value;
  const active = homes.find((h) => h.id === preferredId) ?? homes[0];

  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name ?? null,
    },
    homeId: active.id,
  };
}
