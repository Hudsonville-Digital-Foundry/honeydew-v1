"use client";

import { PageHeader } from "@honeydew/ui";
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
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Home" description="How the home remembers itself." />
      {home && <HomeSettings home={home} />}
      <RoomsSection />
      <MembersSection />
      <ReportLinksSection />
    </div>
  );
}
