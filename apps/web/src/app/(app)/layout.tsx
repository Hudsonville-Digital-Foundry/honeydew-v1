import { homes } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { requireAuth } from "@/lib/require-auth";
import { AppShell } from "./_components/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, homeId } = await requireAuth();
  const { env } = await getCloudflareContext({ async: true });
  const db = drizzle(env.DB);
  const [home] = await db.select().from(homes).where(eq(homes.id, homeId)).limit(1);

  return (
    <AppShell
      homeName={home?.name ?? "Home"}
      homeId={homeId}
      userId={user.id}
      climateZone={home?.climateZone ?? null}
    >
      {children}
    </AppShell>
  );
}
