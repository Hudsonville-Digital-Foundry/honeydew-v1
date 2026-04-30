"use client";

import { PageHeader } from "@honeydew/ui";
import { HomesSection } from "./_components/homes-section";
import { HouseholdNameSection } from "./_components/household-name-section";
import { MembersSection } from "./_components/members-section";
import { PlanSection } from "./_components/plan-section";
import { UsageSection } from "./_components/usage-section";

export default function HouseholdPage() {
  return (
    <div className="space-y-4">
      <PageHeader title="Household" description="Members, billing, and usage for your household." />
      <PlanSection />
      <UsageSection />
      <div id="homes" className="scroll-mt-6">
        <HomesSection />
      </div>
      <div id="members" className="scroll-mt-6">
        <MembersSection />
      </div>
      <HouseholdNameSection />
    </div>
  );
}
