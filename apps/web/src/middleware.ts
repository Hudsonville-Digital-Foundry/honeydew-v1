import { getCloudflareContext } from "@opennextjs/cloudflare";
import { type NextRequest, NextResponse } from "next/server";

const HOME_COOKIE = "honeydew_active_home";
const HOME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;
const LOCAL_API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";

type MeContext = {
  organizations: { id: string }[];
  homes: { id: string; organizationId: string }[];
  defaultHomeId: string | null;
};

/**
 * Sets the `honeydew_active_home` cookie when an authenticated user lands on
 * an app page without one. The cookie is what `requireAuth` reads to skip the
 * fallback chain on every request.
 *
 * `requireAuth` cannot set this cookie itself: in Next.js 16 cookie writes are
 * only allowed in Server Actions and Route Handlers, not during Server
 * Component render.
 *
 * Lives in `middleware.ts` (edge runtime) rather than `proxy.ts` (Node.js
 * runtime) because OpenNext Cloudflare only supports edge-runtime middleware.
 */
export async function middleware(request: NextRequest) {
  if (request.cookies.has(HOME_COOKIE)) return NextResponse.next();

  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return NextResponse.next();

  const ctx = await fetchContext(cookieHeader);
  if (!ctx) return NextResponse.next();

  const homeId = resolveHomeId(ctx);
  if (!homeId) return NextResponse.next();

  const response = NextResponse.next();
  response.cookies.set(HOME_COOKIE, homeId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: HOME_COOKIE_MAX_AGE,
  });
  return response;
}

async function fetchContext(cookie: string): Promise<MeContext | null> {
  try {
    const init: RequestInit = { headers: { cookie } };
    const res =
      process.env.NODE_ENV === "development"
        ? await fetch(`${LOCAL_API_URL}/v1/me/context`, init)
        : await (
            await getCloudflareContext({ async: true })
          ).env.API.fetch(new Request("http://internal/v1/me/context", init));
    if (!res.ok) return null;
    return (await res.json()) as MeContext;
  } catch {
    return null;
  }
}

function resolveHomeId(ctx: MeContext): string | null {
  const orgIds = new Set(ctx.organizations.map((o) => o.id));
  if (ctx.defaultHomeId) {
    const home = ctx.homes.find(
      (h) => h.id === ctx.defaultHomeId && orgIds.has(h.organizationId),
    );
    if (home) return home.id;
  }
  if (ctx.homes.length === 1 && orgIds.has(ctx.homes[0].organizationId)) {
    return ctx.homes[0].id;
  }
  return null;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|login|register|forgot-password|reset-password|onboarding|select-home|legal|report).*)",
  ],
};
