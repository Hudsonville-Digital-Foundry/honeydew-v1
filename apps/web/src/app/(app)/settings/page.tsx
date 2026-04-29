"use client";

import { Card, PageHeader } from "@honeydew/ui";
import Link from "next/link";
import { useHome } from "@/lib/hooks";
import { useDb } from "@/lib/providers/home-provider";
import { HomeSettings } from "./_components/home-settings";
import { MembersSection } from "./_components/members-section";
import { ReportLinksSection } from "./_components/report-links-section";
import { RoomsSection } from "./_components/rooms-section";

export default function SettingsPage() {
  const { homeId } = useDb();
  const { data: home } = useHome(homeId);

  return (
    <div className="space-y-4">
      <PageHeader title="Home" description="How the home remembers itself." />
      {home && <HomeSettings home={home} />}
      <div id="rooms" className="scroll-mt-6">
        <RoomsSection />
      </div>
      <div id="members" className="scroll-mt-6">
        <MembersSection />
      </div>
      <ReportLinksSection />
      <Card className="mt-8 p-4">
        <Link href="/settings/notifications" className="flex items-center justify-between text-sm">
          <span>Notifications</span>
          <span className="text-muted-foreground">Configure →</span>
        </Link>
      </Card>
    </div>
  );
}
