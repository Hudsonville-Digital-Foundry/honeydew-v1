/**
 * Web-only concern: sets the cookie that `requireAuth` reads to resolve the
 * active home. Not an API data endpoint — it just stores a per-user preference
 * in an httpOnly cookie scoped to the Next.js app.
 *
 * This is the ONLY Next.js API route in the web app; all other data access
 * goes through the API worker via the service binding.
 */
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const ACTIVE_HOME_COOKIE = "honeydew_active_home";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const homeId = (body as { homeId?: unknown })?.homeId;
  if (typeof homeId !== "string" || !homeId) {
    return NextResponse.json({ error: "Invalid homeId" }, { status: 400 });
  }
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_HOME_COOKIE, homeId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return NextResponse.json({ ok: true });
}
