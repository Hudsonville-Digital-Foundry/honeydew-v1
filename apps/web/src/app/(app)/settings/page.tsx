"use client";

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
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <div className="mb-10">
        <h1 className="text-3xl font-light text-foreground tracking-[-0.02em]">Home</h1>
        <p className="mt-1 text-sm font-light text-muted-foreground">
          How the home remembers itself.
        </p>
      </div>
      {home && <HomeSettings home={home} />}
      <RoomsSection />
      <MembersSection />
      <ReportLinksSection />
    </div>
  );
}
