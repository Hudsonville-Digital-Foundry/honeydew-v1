"use client";

import { PageHeader } from "@honeydew/ui";
import { useParams } from "next/navigation";
import { useCustomPlan } from "@/lib/hooks/care-plans";
import { useHomeContext } from "@/lib/providers/home-provider";
import { StepsEditor } from "../../../_components/steps-editor";

export default function EditCarePlanPage() {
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
      <PageHeader title={data.plan.name} description={data.plan.description ?? undefined} />
      <h2 className="mt-6 text-lg font-semibold">Steps</h2>
      <div className="mt-3">
        <StepsEditor
          homeId={homeId}
          planId={planId}
          steps={data.steps}
          materials={data.materials}
        />
      </div>
    </div>
  );
}
