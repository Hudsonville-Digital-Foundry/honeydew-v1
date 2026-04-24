import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { OnboardingForm } from "./_components/onboarding-form";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  let homes: Array<{ id: string }> = [];
  try {
    homes = await serverApi.get<Array<{ id: string }>>("/v1/homes");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      redirect("/login");
    }
    throw err;
  }

  if (homes.length > 0) redirect("/dashboard");

  return (
    <div className="w-full max-w-md rounded-2xl bg-card p-10 shadow-sm">
      <div className="mb-8">
        <div className="mb-6 flex items-center gap-2">
          <span className="text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">
            One last thing
          </span>
        </div>
        <h1 className="font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Name your home.
        </h1>
        <p className="mt-2 text-sm font-light text-muted-foreground">
          Honeydew organizes everything around the home itself — not the people in it. Give yours a
          name and we'll start a quiet maintenance schedule for you.
        </p>
      </div>

      <OnboardingForm />

      <p className="mt-6 text-xs font-light text-muted-foreground">
        We'll add starter items — filter changes, gutter cleaning, and more. You can edit or remove
        any of them later.
      </p>
    </div>
  );
}
