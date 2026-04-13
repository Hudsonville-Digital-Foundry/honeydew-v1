import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { documentLinks, homeMembers } from "@honeydew/db";
import { createAuth } from "@/lib/auth";

/** DELETE /api/document-links/[id] */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = drizzle(env.DB);
  const [link] = await db
    .select()
    .from(documentLinks)
    .where(eq(documentLinks.id, id))
    .limit(1);
  if (!link) return Response.json({ error: "Not found" }, { status: 404 });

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
  if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

  await db.delete(documentLinks).where(eq(documentLinks.id, id));

  return new Response(null, { status: 204 });
}
