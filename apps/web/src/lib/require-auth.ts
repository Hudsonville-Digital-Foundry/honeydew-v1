import type { Home } from "@honeydew/core";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError } from "./api/errors";
import { serverApi } from "./api/server";
import { createAuth } from "./auth";

/**
 * Server-side auth guard. Returns the current session user + homeId.
 * Redirects to /login if no valid session exists.
 * Redirects to /onboarding if the user has no home yet.
 *
 * Home membership lookup goes through the API worker's `/v1/homes` endpoint
 * (via service binding) rather than a direct Drizzle query. Session lookup
 * still uses Better Auth locally — that's removed later when `auth.ts` goes
 * away.
 */
export async function requireAuth() {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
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
