import { homeInvites, homeMembers } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { createAuth } from "@/lib/auth";

/** GET /api/invites?homeId=xxx — list pending invites for a home */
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

  const rows = await db
    .select()
    .from(homeInvites)
    .where(and(eq(homeInvites.homeId, homeId), eq(homeInvites.status, "pending")))
    .orderBy(homeInvites.createdAt);

  return Response.json(rows);
}

/** POST /api/invites — create an invite for a home */
export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json() as {
    homeId?: string;
    email?: string;
    role?: "member" | "guest";
  };

  const { homeId, email, role = "member" } = body;

  if (!homeId || !email) {
    return Response.json({ error: "Missing homeId or email" }, { status: 400 });
  }

  const db = drizzle(env.DB);

  // Verify inviter is an owner or member (not guest)
  const [member] = await db
    .select()
    .from(homeMembers)
    .where(
      and(eq(homeMembers.homeId, homeId), eq(homeMembers.userId, session.user.id)),
    )
    .limit(1);

  if (!member || member.role === "guest") {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }

  // Check for existing pending invite for same email + home
  const [existingInvite] = await db
    .select()
    .from(homeInvites)
    .where(
      and(
        eq(homeInvites.homeId, homeId),
        eq(homeInvites.email, email),
        eq(homeInvites.status, "pending"),
      ),
    )
    .limit(1);

  if (existingInvite) {
    return Response.json(
      { error: "A pending invite for this email already exists" },
      { status: 409 },
    );
  }

  // Generate a 32-byte hex token
  const tokenBytes = new Uint8Array(32);
  crypto.getRandomValues(tokenBytes);
  const token = Array.from(tokenBytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // 7-day expiry
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const [invite] = await db
    .insert(homeInvites)
    .values({
      homeId,
      invitedByUserId: session.user.id,
      email,
      token,
      role,
      status: "pending",
      expiresAt,
    })
    .returning();

  const baseUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
  const acceptUrl = `${baseUrl}/accept-invite?token=${token}`;

  console.log(`[invite] accept URL for ${email}: ${acceptUrl}`);

  return Response.json({ ...invite, acceptUrl }, { status: 201 });
}
