import { homeInvites, homeMembers } from "@honeydew/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { createAuth } from "@/lib/auth";

/** POST /api/invites/accept — accept an invite by token */
export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  const auth = createAuth(env.DB);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { token } = body as { token?: string };
  if (!token) return NextResponse.json({ error: "Missing token" }, { status: 400 });

  const db = drizzle(env.DB);

  // Look up pending invite by token
  const [invite] = await db
    .select()
    .from(homeInvites)
    .where(and(eq(homeInvites.token, token), eq(homeInvites.status, "pending")))
    .limit(1);

  if (!invite) return NextResponse.json({ error: "Invite not found" }, { status: 404 });

  // Check expiry
  if (invite.expiresAt < new Date()) {
    await db
      .update(homeInvites)
      .set({ status: "expired" })
      .where(eq(homeInvites.id, invite.id));
    return NextResponse.json({ error: "Invite has expired" }, { status: 410 });
  }

  const userId = session.user.id;

  // Check if already a member
  const [existingMember] = await db
    .select()
    .from(homeMembers)
    .where(and(eq(homeMembers.homeId, invite.homeId), eq(homeMembers.userId, userId)))
    .limit(1);

  // Mark invite accepted
  await db
    .update(homeInvites)
    .set({ status: "accepted" })
    .where(eq(homeInvites.id, invite.id));

  if (existingMember) {
    return NextResponse.json({ homeId: invite.homeId, alreadyMember: true });
  }

  // Insert new membership
  await db.insert(homeMembers).values({
    homeId: invite.homeId,
    userId,
    role: invite.role,
    createdAt: new Date(),
  });

  return NextResponse.json({ homeId: invite.homeId, alreadyMember: false });
}
