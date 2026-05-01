import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { serverApi } from "@/lib/api/server";
import { SelectHomeForm } from "./_components/select-home-form";

export const dynamic = "force-dynamic";

type MeContext = {
  organizations: { id: string; name: string }[];
  homes: { id: string; organizationId: string; name: string; address: string | null }[];
  defaultHomeId: string | null;
};

export default async function SelectHomePage() {
  let ctx: MeContext;
  try {
    ctx = await serverApi.get<MeContext>("/v1/me/context");
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect("/login");
    throw err;
  }

  if (ctx.organizations.length === 0 || ctx.homes.length === 0) {
    redirect("/onboarding");
  }

  if (ctx.homes.length === 1) {
    // requireAuth would have routed here straight away; nothing to choose.
    redirect("/dashboard");
  }

  const byOrg = ctx.organizations
    .map((org) => ({
      org,
      homes: ctx.homes.filter((h) => h.organizationId === org.id),
    }))
    .filter((g) => g.homes.length > 0);

  return (
    <div className="w-full max-w-lg rounded-2xl bg-card p-10 shadow-sm">
      <div className="mb-8">
        <span className="text-xs font-medium tracking-[0.02em] text-muted-foreground uppercase">
          Pick a home
        </span>
        <h1 className="mt-2 font-serif text-3xl font-light text-foreground tracking-[-0.02em]">
          Which home are you in?
        </h1>
        <p className="mt-2 text-sm font-light text-muted-foreground">
          You can switch any time from the sidebar.
        </p>
      </div>

      <SelectHomeForm byOrg={byOrg} defaultHomeId={ctx.defaultHomeId} />
    </div>
  );
}
