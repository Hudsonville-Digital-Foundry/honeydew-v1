import type { Home } from "@honeydew/core";
import { redirect } from "next/navigation";
import { ApiError } from "./api/errors";
import { serverApi } from "./api/server";

type SessionResponse = {
  user: { id: string; email: string } | null;
  session: unknown;
} | null;

/**
 * Server-side auth guard. Returns the current session user + homeId.
 * Redirects to /login if no valid session exists.
 * Redirects to /onboarding if the user has no home yet.
 *
 * Both session and home membership lookups go through the API worker
 * (`/api/auth/get-session` and `/v1/homes`) via the service binding — no
 * direct DB access from the Next.js app.
 */
export async function requireAuth(): Promise<{
  user: { id: string; email: string };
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

  return {
    user: session.user,
    homeId: homes[0].id,
  };
}
