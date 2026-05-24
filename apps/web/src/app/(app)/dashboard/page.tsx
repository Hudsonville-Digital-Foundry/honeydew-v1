"use client";

import { useHomeContext } from "@/lib/providers/home-provider";
import { ActivityStream } from "./_components/activity-stream";
import { ContractorsCard } from "./_components/contractors-card";
import { ProjectsCard } from "./_components/projects-card";
import { TopStrip } from "./_components/top-strip";
import { WarrantyRunway } from "./_components/warranty-runway";
import { WelcomeCard } from "./_components/welcome-card";
import { WorkColumns } from "./_components/work-columns";

export default function DashboardPage() {
  const { homeId } = useHomeContext();
  return (
    <div className="mx-auto w-full max-w-[1180px] space-y-4 sm:space-y-5">
      <WelcomeCard homeId={homeId} />
      <TopStrip homeId={homeId} />
      <WorkColumns homeId={homeId} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.3fr_1fr]">
        <ProjectsCard />
        <ContractorsCard homeId={homeId} />
      </div>
      <WarrantyRunway homeId={homeId} />
      <ActivityStream homeId={homeId} />
      <div className="flex items-center gap-2 pt-2 text-[11px] text-muted-foreground">
        <span aria-hidden className="home-pulse" /> All in sync
      </div>
    </div>
  );
}
