import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { documentLinks, documents, homeMembers } from "@honeydew/db";
import { createAuth } from "@/lib/auth";

const VALID_ENTITY_TYPES = ["task", "maintenance_item", "contractor"] as const;
type EntityType = (typeof VALID_ENTITY_TYPES)[number];

/**
 * GET /api/document-links?documentId=xxx
 * GET /api/document-links?homeId=xxx&entityType=task&entityId=yyy
 */
export async function GET(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const documentId = url.searchParams.get("documentId");
  const homeId = url.searchParams.get("homeId");
  const entityType = url.searchParams.get("entityType");
  const entityId = url.searchParams.get("entityId");

  const db = drizzle(env.DB);

  if (documentId) {
    // Verify membership via the document's homeId
    const [doc] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, documentId))
      .limit(1);
    if (!doc) return Response.json({ error: "Not found" }, { status: 404 });

    const [member] = await db
      .select()
      .from(homeMembers)
      .where(
        and(
          eq(homeMembers.homeId, doc.homeId),
          eq(homeMembers.userId, session.user.id),
        ),
      )
      .limit(1);
    if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

    const links = await db
      .select()
      .from(documentLinks)
      .where(eq(documentLinks.documentId, documentId));
    return Response.json(links);
  }

  if (homeId && entityType && entityId) {
    if (!VALID_ENTITY_TYPES.includes(entityType as EntityType)) {
      return Response.json({ error: "Invalid entityType" }, { status: 400 });
    }

    const [member] = await db
      .select()
      .from(homeMembers)
      .where(
        and(
          eq(homeMembers.homeId, homeId),
          eq(homeMembers.userId, session.user.id),
        ),
      )
      .limit(1);
    if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

    const links = await db
      .select()
      .from(documentLinks)
      .where(
        and(
          eq(documentLinks.homeId, homeId),
          eq(documentLinks.entityType, entityType as "task" | "maintenance_item" | "contractor"),
          eq(documentLinks.entityId, entityId),
        ),
      );
    return Response.json(links);
  }

  return Response.json({ error: "Missing required query params" }, { status: 400 });
}

/**
 * POST /api/document-links
 * Body: { documentId: string; entityType: string; entityId: string }
 */
export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json()) as {
    documentId?: string;
    entityType?: string;
    entityId?: string;
  };
  const { documentId, entityType, entityId } = body;

  if (!documentId || !entityType || !entityId) {
    return Response.json({ error: "Missing required fields" }, { status: 400 });
  }

  if (!VALID_ENTITY_TYPES.includes(entityType as EntityType)) {
    return Response.json({ error: "Invalid entityType" }, { status: 400 });
  }

  const db = drizzle(env.DB);

  const [doc] = await db
    .select()
    .from(documents)
    .where(eq(documents.id, documentId))
    .limit(1);
  if (!doc) return Response.json({ error: "Document not found" }, { status: 404 });

  const [member] = await db
    .select()
    .from(homeMembers)
    .where(
      and(
        eq(homeMembers.homeId, doc.homeId),
        eq(homeMembers.userId, session.user.id),
      ),
    )
    .limit(1);
  if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

  const [link] = await db
    .insert(documentLinks)
    .values({
      documentId,
      entityType: entityType as "task" | "maintenance_item" | "contractor",
      entityId,
      homeId: doc.homeId,
      createdAt: new Date(),
    })
    .returning();

  return Response.json(link, { status: 201 });
}
