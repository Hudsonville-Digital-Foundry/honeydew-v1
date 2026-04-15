import { homes } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { requireAuth } from "@/lib/require-auth";
import { HomeSettings } from "./_components/home-settings";

export default async function SettingsPage() {
  const { homeId } = await requireAuth();
  const { env } = await getCloudflareContext({ async: true });
  const db = drizzle(env.DB);
  const [home] = await db.select().from(homes).where(eq(homes.id, homeId)).limit(1);

  if (!home) return null;

  return (
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <div className="mb-10">
        <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">Home</h1>
        <p className="mt-1 text-sm font-light text-aether-text-muted">
          How the home remembers itself.
        </p>
      </div>
      <HomeSettings home={home} />
    </div>
  );
}
