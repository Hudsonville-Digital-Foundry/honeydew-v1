import { Hono } from "hono";
import { cors } from "hono/cors";

export { HomeSyncDO } from "./home-sync-do";

interface Env {
  HOME_SYNC: DurableObjectNamespace;
}

const app = new Hono<{ Bindings: Env }>();

app.use("*", cors());

// Health check
app.get("/", (c) => c.json({ service: "honeydew-sync", status: "ok" }));

// Route sync requests to the appropriate Durable Object instance
// Each home gets its own DO keyed by homeId
app.all("/sync/:homeId/*", async (c) => {
  const homeId = c.req.param("homeId");
  const id = c.env.HOME_SYNC.idFromName(homeId);
  const stub = c.env.HOME_SYNC.get(id);

  // Forward the request to the Durable Object
  const url = new URL(c.req.url);
  url.pathname = url.pathname.replace(`/sync/${homeId}`, "");

  return stub.fetch(new Request(url.toString(), c.req.raw));
});

export default app;
