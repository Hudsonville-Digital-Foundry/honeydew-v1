"use server";

import { homeMembers, homes } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { createAuth } from "@/lib/auth";

export async function updateHome(
  homeId: string,
  data: Record<string, string | number | null | undefined>,
) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const db = drizzle(env.DB);
  const [membership] = await db
    .select()
    .from(homeMembers)
    .where(and(eq(homeMembers.homeId, homeId), eq(homeMembers.userId, session.user.id)))
    .limit(1);

  if (!membership || membership.role !== "owner") throw new Error("Forbidden");

  await db
    .update(homes)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(homes.id, homeId));
}
