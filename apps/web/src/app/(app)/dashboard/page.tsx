"use client";

import { useHomeContext } from "@/lib/providers/home-provider";
import { ActivityStream } from "./_components/activity-stream";
import { ContractorsCard } from "./_components/contractors-card";
import { ProjectsCard } from "./_components/projects-card";
import { QuickCapture } from "./_components/quick-capture";
import { TopStrip } from "./_components/top-strip";
import { TransferTeaser } from "./_components/transfer-teaser";
import { WarrantyRunway } from "./_components/warranty-runway";
import { WorkColumns } from "./_components/work-columns";

export default function DashboardPage() {
  const { homeId } = useHomeContext();
  return (
    <div className="space-y-4">
      <TopStrip homeId={homeId} />
      <WorkColumns homeId={homeId} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
        <ProjectsCard />
        <ContractorsCard homeId={homeId} />
      </div>
      <WarrantyRunway homeId={homeId} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="order-2 lg:order-1">
          <ActivityStream homeId={homeId} />
        </div>
        <div className="order-1 space-y-4 lg:order-2">
          <QuickCapture />
          <TransferTeaser />
        </div>
      </div>
      <div className="flex flex-col gap-2 pt-2 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span aria-hidden className="home-pulse" /> All in sync
        </div>
        <div className="font-mono">honeydew · kodama-grove</div>
      </div>
    </div>
  );
}
