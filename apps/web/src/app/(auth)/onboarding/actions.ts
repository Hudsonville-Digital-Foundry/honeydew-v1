"use server";

import { calculateNextDueAt, DEFAULT_MAINTENANCE_ITEMS } from "@honeydew/core";
import { homeMembers, homes, maintenanceItems } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuth } from "@/lib/auth";

export async function createHome(
  _prevState: string | null,
  formData: FormData,
): Promise<string | null> {
  const name = (formData.get("name") as string | null)?.trim();
  const address = (formData.get("address") as string | null)?.trim() || null;

  if (!name) return "Home name is required.";

  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const db = drizzle(env.DB);
  const homeId = crypto.randomUUID();
  const now = new Date();

  // Create home
  await db.insert(homes).values({ id: homeId, name, address, createdAt: now, updatedAt: now });

  // Make the user the owner
  await db.insert(homeMembers).values({
    homeId,
    userId: session.user.id,
    role: "owner",
    createdAt: now,
  });

  // Seed default maintenance schedule
  await db.insert(maintenanceItems).values(
    DEFAULT_MAINTENANCE_ITEMS.map((item) => ({
      id: crypto.randomUUID(),
      homeId,
      title: item.title,
      description: item.description ?? null,
      intervalType: item.intervalType,
      intervalValue: item.intervalValue,
      season: item.season ?? null,
      lastCompletedAt: null,
      nextDueAt: calculateNextDueAt(item.intervalType, item.intervalValue, null, item.season),
      createdAt: now,
      updatedAt: now,
    })),
  );

  return null;
}
