import { OpenAPIHono } from "@hono/zod-openapi";
import { apiReference } from "@scalar/hono-api-reference";
import { cors } from "hono/cors";
import { createAuth } from "./auth";
import { ApiError } from "./lib/errors";
import { authRateLimitMiddleware, rateLimitMiddleware } from "./lib/rate-limit";
import { authMiddleware } from "./middleware/auth";
import activityRouter from "./routes/activity";
import avRouter from "./routes/av";
import billingRouter from "./routes/billing";
import carePlansRouter from "./routes/care-plans";
import contractorsRouter from "./routes/contractors";
import controlRouter from "./routes/control";
import documentsRouter from "./routes/documents";
import homesRouter from "./routes/homes";
import inventoryRouter from "./routes/inventory";
import keypadsRouter from "./routes/keypads";
import maintenanceRouter from "./routes/maintenance";
import meRouter from "./routes/me";
import networkRouter from "./routes/network";
import notificationsRouter from "./routes/notifications";
import panelsRouter from "./routes/panels";
import plantsRouter from "./routes/plants";
import plumbingRouter from "./routes/plumbing";
import projectsRouter from "./routes/projects";
import reportLinksRouter from "./routes/report-links";
import roomsRouter from "./routes/rooms";
import tasksRouter from "./routes/tasks";
import uploadsRouter from "./routes/uploads";
import warrantiesRouter from "./routes/warranties";
import type { AppEnv } from "./types";

const app = new OpenAPIHono<AppEnv>();

// OAuth + OAuth-discovery endpoints must be reachable cross-origin from any
// MCP client (Claude.ai, Cursor, etc.), so they get a permissive CORS policy
// that does NOT echo credentials. Mounted before the credentialed CORS below
// so the wildcard origin wins for these paths.
app.use(
  "/.well-known/*",
  cors({ origin: "*", allowMethods: ["GET", "OPTIONS"], allowHeaders: ["Content-Type"] }),
);
app.use(
  "/api/auth/mcp/*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    exposeHeaders: ["WWW-Authenticate"],
  }),
);

app.use(
  "*",
  cors({
    origin: ["https://honeydewdone.app", "http://localhost:3000"],
    credentials: true,
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  }),
);

app.get("/", (c) => c.json({ service: "honeydew-api", status: "ok" }));

// All /v1/* routes require authentication (the middleware itself skips /v1/report/*).
app.use("/v1/*", authMiddleware);
app.use("/v1/*", rateLimitMiddleware);

// Better Auth handler — mounted at /api/auth/* (Better Auth's default basePath).
// Rate-limit auth endpoints separately from /v1/* so credential stuffing on a
// single IP can't brute-force sign-in even though /v1/* keys by userId.
app.use("/api/auth/*", authRateLimitMiddleware);
app.on(["GET", "POST"], "/api/auth/*", async (c) => {
  const auth = createAuth(c.env);
  return auth.handler(c.req.raw);
});

// OAuth 2.1 / RFC 8414: clients discover the authorization server's metadata
// at `${issuer}/.well-known/oauth-authorization-server`. Better Auth's MCP
// plugin advertises the worker root as the issuer (i.e. `api.honeydewdone.app`,
// not `.../api/auth`), so MCP clients fetch the well-known at the root. Better
// Auth itself only serves it under `/api/auth/`, so we forward.
//
// Same pattern for `/.well-known/oauth-protected-resource` (RFC 9728).
app.on(["GET", "OPTIONS"], "/.well-known/oauth-authorization-server", async (c) => {
  const auth = createAuth(c.env);
  const url = new URL(c.req.url);
  const forwarded = new URL(c.req.url);
  forwarded.pathname = `/api/auth${url.pathname}`;
  return auth.handler(new Request(forwarded, c.req.raw));
});
app.on(["GET", "OPTIONS"], "/.well-known/oauth-protected-resource", async (c) => {
  const auth = createAuth(c.env);
  const url = new URL(c.req.url);
  const forwarded = new URL(c.req.url);
  forwarded.pathname = `/api/auth${url.pathname}`;
  return auth.handler(new Request(forwarded, c.req.raw));
});

app.route("/", homesRouter);
app.route("/", roomsRouter);
app.route("/", inventoryRouter);
app.route("/", tasksRouter);
app.route("/", maintenanceRouter);
app.route("/", contractorsRouter);
app.route("/", warrantiesRouter);
app.route("/", plantsRouter);
app.route("/", documentsRouter);
app.route("/", meRouter);
app.route("/", reportLinksRouter);
app.route("/", panelsRouter);
app.route("/", networkRouter);
app.route("/", avRouter);
app.route("/", controlRouter);
app.route("/", keypadsRouter);
app.route("/", plumbingRouter);
app.route("/", projectsRouter);
app.route("/", notificationsRouter);
app.route("/", carePlansRouter);
app.route("/", activityRouter);
app.route("/", uploadsRouter);
app.route("/", billingRouter);

// OpenAPI spec + Scalar docs UI
app.doc("/openapi.json", {
  openapi: "3.1.0",
  info: {
    title: "Honeydew API",
    version: "1.0.0",
    description: "REST API for the Honeydew home-management service.",
  },
});

app.openAPIRegistry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
});

app.get(
  "/docs",
  apiReference({
    url: "/openapi.json",
    pageTitle: "Honeydew API Docs",
  }),
);

// Global error handler
app.onError((err, c) => {
  if (err instanceof ApiError) {
    const body = {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ?? {}),
      },
    };
    return c.json(body, err.status as 400 | 401 | 402 | 403 | 404 | 409 | 410 | 422 | 429 | 500);
  }
  console.error("[api] Unhandled error:", err);
  return c.json({ error: { code: "INTERNAL_ERROR", message: "Internal server error" } }, 500);
});

// 404 fallback
app.notFound((c) => c.json({ error: { code: "NOT_FOUND", message: "Route not found" } }, 404));

export default app;
