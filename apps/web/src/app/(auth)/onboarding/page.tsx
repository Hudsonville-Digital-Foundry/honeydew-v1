import { homeMembers } from "@honeydew/db";
import { HomePulse } from "@honeydew/ui";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuth } from "@/lib/auth";
import { OnboardingForm } from "./_components/onboarding-form";

export default async function OnboardingPage() {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) redirect("/login");

  const db = drizzle(env.DB);
  const [existing = null] = await db
    .select()
    .from(homeMembers)
    .where(eq(homeMembers.userId, session.user.id))
    .limit(1);

  if (existing) redirect("/dashboard");

  return (
    <div className="w-full max-w-md rounded-2xl bg-card p-10 quiet-shadow">
      <div className="mb-8">
        <div className="mb-6 flex items-center gap-2">
          <HomePulse />
          <span className="text-xs font-medium tracking-[0.02em] text-aether-text-muted uppercase">
            One last thing
          </span>
        </div>
        <h1 className="text-3xl font-light text-aether-text tracking-[-0.02em]">
          Name your home.
        </h1>
        <p className="mt-2 text-sm font-light text-aether-text-muted">
          Honeydew organizes everything around the home itself — not the people in it. Give yours a
          name and we'll start a quiet maintenance schedule for you.
        </p>
      </div>

      <OnboardingForm />

      <p className="mt-6 text-xs font-light text-aether-text-muted">
        We'll add 16 starter items — filter changes, gutter cleaning, and more. You can edit or
        remove any of them later.
      </p>
    </div>
  );
}
