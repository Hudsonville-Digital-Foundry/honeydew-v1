import { homeMembers, homeReportLinks } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq, gt, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { createAuth } from "@/lib/auth";

/** GET /api/report-links?homeId=xxx — list active (non-revoked, non-expired) links */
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
    .where(
      and(eq(homeMembers.homeId, homeId), eq(homeMembers.userId, session.user.id)),
    )
    .limit(1);
  if (!member) return Response.json({ error: "Forbidden" }, { status: 403 });

  const now = new Date();
  const rows = await db
    .select()
    .from(homeReportLinks)
    .where(
      and(
        eq(homeReportLinks.homeId, homeId),
        isNull(homeReportLinks.revokedAt),
        gt(homeReportLinks.expiresAt, now),
      ),
    )
    .orderBy(homeReportLinks.createdAt);

  return Response.json(rows);
}

/** POST /api/report-links — create a new report link (owner only) */
export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json()) as { homeId?: string };
  const { homeId } = body;

  if (!homeId) {
    return Response.json({ error: "Missing homeId" }, { status: 400 });
  }

  const db = drizzle(env.DB);

  // Verify owner role
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(
      and(eq(homeMembers.homeId, homeId), eq(homeMembers.userId, session.user.id)),
    )
    .limit(1);

  if (!member || member.role !== "owner") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  // Generate 32-byte hex token
  const tokenBytes = new Uint8Array(32);
  crypto.getRandomValues(tokenBytes);
  const token = Array.from(tokenBytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // 30-day expiry
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const [link] = await db
    .insert(homeReportLinks)
    .values({
      homeId,
      createdByUserId: session.user.id,
      token,
      expiresAt,
    })
    .returning();

  const baseUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  const url = `${baseUrl}/report/${token}`;

  return NextResponse.json({ ...link, url }, { status: 201 });
}
