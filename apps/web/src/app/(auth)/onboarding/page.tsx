import { getCloudflareContext } from "@opennextjs/cloudflare";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { homeMembers } from "@honeydew/db";
import { createAuth } from "@/lib/auth";
import { OnboardingForm } from "./_components/onboarding-form";

export default async function OnboardingPage() {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });

  // Not logged in → go to login
  if (!session) redirect("/login");

  // Already has a home → go to dashboard
  const db = drizzle(env.DB);
  const [existing = null] = await db
    .select()
    .from(homeMembers)
    .where(eq(homeMembers.userId, session.user.id))
    .limit(1);

  if (existing) redirect("/dashboard");

  return (
    <div className="bg-card border-border w-full max-w-md rounded-xl border p-8 shadow-sm">
      <div className="mb-6">
        <div className="bg-primary/10 mb-4 inline-flex h-10 w-10 items-center justify-center rounded-full text-xl">
          🍈
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Set up your home</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Give your home a name to get started. We'll seed a maintenance schedule to keep
          things running smoothly.
        </p>
      </div>

      <OnboardingForm />

      <p className="text-muted-foreground mt-6 text-xs">
        We'll add {16} starter maintenance items — filter changes, gutter cleaning, and more.
        You can edit or remove any of them after setup.
      </p>
    </div>
  );
}
