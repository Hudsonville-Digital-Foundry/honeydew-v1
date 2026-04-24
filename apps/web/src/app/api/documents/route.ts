import { documents, homeMembers } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { createAuth } from "@/lib/auth";

/** GET /api/documents?homeId=xxx — list documents for a home */
export async function GET(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const homeId = url.searchParams.get("homeId");
  if (!homeId) return Response.json({ error: "Missing homeId" }, { status: 400 });

  const db = drizzle(env.DB);

  // Verify membership
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(eq(homeMembers.homeId, homeId))
    .limit(1);
  if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

  const rows = await db
    .select()
    .from(documents)
    .where(eq(documents.homeId, homeId))
    .orderBy(documents.createdAt);

  return Response.json(rows);
}

/** POST /api/documents — upload a document (multipart/form-data) */
export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const homeId = formData.get("homeId") as string | null;
  type DocumentCategory =
    | "warranty"
    | "manual"
    | "lease"
    | "insurance"
    | "receipt"
    | "inspection"
    | "permit"
    | "other";
  const category = (formData.get("category") as DocumentCategory | null) || null;

  if (!file || !homeId) {
    return Response.json({ error: "Missing file or homeId" }, { status: 400 });
  }

  // 50 MB limit
  if (file.size > 50 * 1024 * 1024) {
    return Response.json({ error: "File exceeds 50 MB limit" }, { status: 413 });
  }

  const db = drizzle(env.DB);

  // Verify membership
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(eq(homeMembers.homeId, homeId))
    .limit(1);
  if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

  const id = crypto.randomUUID();
  // Sanitize filename — keep extension, strip path separators
  const safeName = file.name.replace(/[/\\]/g, "_").slice(0, 255);
  const storageKey = `homes/${homeId}/docs/${id}/${safeName}`;

  await env.R2_BUCKET.put(storageKey, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type || "application/octet-stream" },
    customMetadata: { uploadedBy: session.user.id, homeId },
  });

  const [doc] = await db
    .insert(documents)
    .values({
      id,
      homeId,
      uploadedById: session.user.id,
      name: safeName,
      size: file.size,
      mimeType: file.type || "application/octet-stream",
      storageKey,
      category,
      createdAt: new Date(),
    })
    .returning();

  return Response.json(doc, { status: 201 });
}
