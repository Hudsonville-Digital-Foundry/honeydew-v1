import { homeMembers } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuth } from "./auth";

/**
 * Server-side auth guard. Returns the current session + homeId.
 * Redirects to /login if no valid session exists.
 * Redirects to /onboarding if the user has no home yet.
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

  // Look up the user's home
  const db = drizzle(env.DB);
  const [membership = null] = await db
    .select()
    .from(homeMembers)
    .where(eq(homeMembers.userId, session.user.id))
    .limit(1);

  if (!membership) {
    redirect("/onboarding");
  }

  return {
    user: session.user,
    homeId: membership.homeId,
    role: membership.role,
  };
}
