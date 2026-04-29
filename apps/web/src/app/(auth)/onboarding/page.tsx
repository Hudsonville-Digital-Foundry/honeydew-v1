import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { OnboardingWizard } from "./_components/onboarding-wizard";

export const dynamic = "force-dynamic";

type MeContext = {
  user: { id: string; email: string; name: string | null; image: string | null };
  homes: { id: string }[];
};

export default async function OnboardingPage() {
  let ctx: MeContext;
  try {
    ctx = await serverApi.get<MeContext>("/v1/me/context");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect("/login");
    throw err;
  }

  if (ctx.homes.length > 0) redirect("/dashboard");

  const trimmedName = (ctx.user.name ?? "").trim();
  const needsProfile = trimmedName.length === 0;

  return (
    <OnboardingWizard
      needsProfile={needsProfile}
      initialName={trimmedName}
      initialImage={ctx.user.image}
    />
  );
}
