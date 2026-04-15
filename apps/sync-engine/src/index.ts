import * as schema from "@honeydew/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { cors } from "hono/cors";

export { HomeSyncDO } from "./home-sync-do";

interface Env {
  HOME_SYNC: DurableObjectNamespace;
  DB: D1Database;
  BETTER_AUTH_URL: string;
}

/**
 * Minimal Better Auth instance for session validation only.
 * The bearer plugin is required so getSession() can read sessions
 * from Authorization: Bearer <token> headers (not just cookies).
 */
function createSyncAuth(d1: D1Database, baseURL: string) {
  return betterAuth({
    baseURL,
    database: drizzleAdapter(drizzle(d1, { schema }), { provider: "sqlite" }),
    emailAndPassword: { enabled: true },
    plugins: [bearer()],
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    trustedOrigins: [],
  });
}

const app = new Hono<{ Bindings: Env }>();

app.use("*", cors());

// Health check — no auth required
app.get("/", (c) => c.json({ service: "honeydew-sync", status: "ok" }));

// Auth middleware — runs before all /sync/:homeId/* routes
app.use("/sync/:homeId/*", async (c, next) => {
  const homeId = c.req.param("homeId");

  // Extract token from Authorization header (HTTP) or ?token= query param (WS upgrade)
  const authHeader = c.req.header("Authorization");
  const tokenFromHeader = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;
  const tokenFromQuery = new URL(c.req.url).searchParams.get("token");
  const token = tokenFromHeader ?? tokenFromQuery;

  if (!token) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  // Validate session via Better Auth
  const auth = createSyncAuth(c.env.DB, c.env.BETTER_AUTH_URL);
  const sessionResult = await auth.api.getSession({
    headers: new Headers({ Authorization: `Bearer ${token}` }),
  });

  if (!sessionResult?.session) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  // Verify the user is a member of the requested home
  const db = drizzle(c.env.DB, { schema });
  const [membership] = await db
    .select()
    .from(schema.homeMembers)
    .where(
      and(
        eq(schema.homeMembers.userId, sessionResult.session.userId),
        eq(schema.homeMembers.homeId, homeId),
      ),
    )
    .limit(1);

  if (!membership) {
    return c.json({ error: "Forbidden" }, 403);
  }

  await next();
});

// Route sync requests to the appropriate Durable Object instance.
// Each home gets its own DO keyed by homeId.
// NOTE: The DO itself has no auth — it trusts that all requests were validated
// by the middleware above. DOs are not directly reachable from external clients
// (they require the DurableObjectNamespace binding), so this is acceptable.
app.all("/sync/:homeId/*", async (c) => {
  const homeId = c.req.param("homeId");
  const id = c.env.HOME_SYNC.idFromName(homeId);
  const stub = c.env.HOME_SYNC.get(id);

  const url = new URL(c.req.url);
  url.pathname = url.pathname.replace(`/sync/${homeId}`, "");

  return stub.fetch(new Request(url.toString(), c.req.raw));
});

export default app;
