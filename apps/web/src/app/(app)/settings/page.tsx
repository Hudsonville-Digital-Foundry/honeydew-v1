import { homeInvites, homeMembers, homeReportLinks, homes, user } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq, gt, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { requireAuth } from "@/lib/require-auth";
import { HomeSettings } from "./_components/home-settings";
import { MembersSection } from "./_components/members-section";
import { ReportLinksSection } from "./_components/report-links-section";
import { RoomsSection } from "./_components/rooms-section";

export default async function SettingsPage() {
  const { homeId } = await requireAuth();
  const { env } = await getCloudflareContext({ async: true });
  const db = drizzle(env.DB);

  const [home, memberships, pending, rawReportLinks] = await Promise.all([
    db
      .select()
      .from(homes)
      .where(eq(homes.id, homeId))
      .limit(1)
      .then((r) => r[0]),
    db
      .select({
        userId: homeMembers.userId,
        role: homeMembers.role,
        userName: user.name,
        userEmail: user.email,
      })
      .from(homeMembers)
      .innerJoin(user, eq(homeMembers.userId, user.id))
      .where(eq(homeMembers.homeId, homeId)),
    db
      .select()
      .from(homeInvites)
      .where(and(eq(homeInvites.homeId, homeId), eq(homeInvites.status, "pending"))),
    db
      .select()
      .from(homeReportLinks)
      .where(
        and(
          eq(homeReportLinks.homeId, homeId),
          isNull(homeReportLinks.revokedAt),
          gt(homeReportLinks.expiresAt, new Date()),
        ),
      ),
  ]);

  if (!home) return null;

  const reportLinks = rawReportLinks.map((l) => ({
    id: l.id,
    token: l.token,
    expiresAt: l.expiresAt.toISOString(),
    createdAt: l.createdAt.toISOString(),
  }));

  const pendingInvites = pending.map((inv) => ({
    id: inv.id,
    email: inv.email,
    role: inv.role,
  }));

  return (
    <div className="mx-auto max-w-2xl p-6 md:p-8">
      <div className="mb-10">
        <h1 className="text-3xl font-light text-foreground tracking-[-0.02em]">Home</h1>
        <p className="mt-1 text-sm font-light text-muted-foreground">
          How the home remembers itself.
        </p>
      </div>
      <HomeSettings home={home} />
      <RoomsSection />
      <MembersSection members={memberships} pendingInvites={pendingInvites} homeId={homeId} />
      <ReportLinksSection homeId={homeId} initialLinks={reportLinks} />
    </div>
  );
}
