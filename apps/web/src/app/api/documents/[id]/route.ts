import { documents, homeMembers } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { createAuth } from "@/lib/auth";

/** GET /api/documents/[id] — stream the file */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = drizzle(env.DB);
  const [doc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!doc) return Response.json({ error: "Not found" }, { status: 404 });

  // Verify membership
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(and(eq(homeMembers.homeId, doc.homeId), eq(homeMembers.userId, session.user.id)))
    .limit(1);
  if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

  const object = await env.R2_BUCKET.get(doc.storageKey);
  if (!object) return Response.json({ error: "File not found in storage" }, { status: 404 });

  return new Response(object.body, {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Length": String(doc.size),
      "Content-Disposition": `inline; filename="${encodeURIComponent(doc.name)}"`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}

/** PATCH /api/documents/[id] — update category */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  type DocumentCategory =
    | "warranty"
    | "manual"
    | "lease"
    | "insurance"
    | "receipt"
    | "inspection"
    | "permit"
    | "other";
  const body = (await request.json()) as { category?: DocumentCategory | null };
  const { category = null } = body;

  const db = drizzle(env.DB);
  const [doc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!doc) return Response.json({ error: "Not found" }, { status: 404 });

  // Verify membership
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(and(eq(homeMembers.homeId, doc.homeId), eq(homeMembers.userId, session.user.id)))
    .limit(1);
  if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

  const [updated] = await db
    .update(documents)
    .set({ category })
    .where(eq(documents.id, id))
    .returning();

  return Response.json(updated);
}

/** DELETE /api/documents/[id] */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = drizzle(env.DB);
  const [doc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!doc) return Response.json({ error: "Not found" }, { status: 404 });

  // Only the uploader or home owner can delete
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(and(eq(homeMembers.homeId, doc.homeId), eq(homeMembers.userId, session.user.id)))
    .limit(1);
  if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

  await env.R2_BUCKET.delete(doc.storageKey);
  await db.delete(documents).where(eq(documents.id, id));

  return new Response(null, { status: 204 });
}
