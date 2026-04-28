"use client";

import { PageHeader } from "@honeydew/ui";
import { useHomeContext } from "@/lib/providers/home-provider";
import { PlanForm } from "../_components/plan-form";

export default function NewCarePlanPage() {
  const { homeId } = useHomeContext();

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="New care plan"
        description="Build a custom multi-step plan. You'll add steps next."
      />
      <div className="mt-6">
        <PlanForm homeId={homeId} />
      </div>
    </div>
  );
}
