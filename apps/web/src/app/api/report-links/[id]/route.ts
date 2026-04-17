import { homeMembers, homeReportLinks } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { createAuth } from "@/lib/auth";

/** PATCH /api/report-links/[id] — revoke a link (owner only) */
export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = drizzle(env.DB);

  // Look up the link
  const [link] = await db
    .select()
    .from(homeReportLinks)
    .where(eq(homeReportLinks.id, id))
    .limit(1);
  if (!link) return Response.json({ error: "Not found" }, { status: 404 });

  // Verify the user is an owner of the home
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(
      and(
        eq(homeMembers.homeId, link.homeId),
        eq(homeMembers.userId, session.user.id),
      ),
    )
    .limit(1);

  if (!member || member.role !== "owner") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  await db
    .update(homeReportLinks)
    .set({ revokedAt: new Date() })
    .where(eq(homeReportLinks.id, id));

  return Response.json({ ok: true });
}
