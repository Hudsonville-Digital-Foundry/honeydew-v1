"use client";

import { PageHeader } from "@honeydew/ui";
import { useParams } from "next/navigation";
import { useCustomPlan } from "@/lib/hooks/care-plans";
import { useHomeContext } from "@/lib/providers/home-provider";
import { InstallForm } from "../../../_components/install-form";

export default function InstallCustomPlanPage() {
  const { homeId } = useHomeContext();
  const { planId } = useParams<{ planId: string }>();
  const { data, isLoading } = useCustomPlan(homeId, planId);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  if (!data) {
    return <p className="text-sm text-muted-foreground">Plan not found.</p>;
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={`Install: ${data.plan.name}`}
        description={data.plan.description ?? undefined}
      />
      <div className="mt-6">
        <InstallForm kind="custom" planId={planId} steps={data.steps} homeId={homeId} />
      </div>
    </div>
  );
}
