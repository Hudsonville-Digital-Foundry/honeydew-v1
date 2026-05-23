import { oauthProviderResourceClient } from "@better-auth/oauth-provider/resource-client";
import { createAuthClient } from "better-auth/client";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { callTool, listToolDescriptors } from "./tools";
import type { Env, McpSession, ToolCtx } from "./types";

const PROTOCOL_VERSION = "2025-06-18";
const SERVER_INFO = { name: "honeydew", version: "0.1.0" };

type JsonRpcRequest = {
  jsonrpc: "2.0";
  id?: number | string | null;
  method: string;
  params?: unknown;
};

type JsonRpcResponse = {
  jsonrpc: "2.0";
  id: number | string | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
};

const app = new Hono<{ Bindings: Env }>();

/**
 * The OAuth issuer is Better Auth's `baseURL` — which is the auth handler
 * mount point including `/api/auth`, NOT the worker root. The discovery
 * doc's `issuer` field matches this, and the JWT's `iss` claim matches this.
 * Don't strip the `/api/auth` suffix. Asserts AUTH_URL is well-formed so we
 * fail fast rather than silently misverify tokens.
 */
function issuerFromAuthUrl(authUrl: string): string {
  if (!/\/api\/auth\/?$/.test(authUrl)) {
    throw new Error(
      `AUTH_URL must end with /api/auth, got: ${authUrl}. Fix wrangler.jsonc / .dev.vars.`,
    );
  }
  return authUrl.replace(/\/$/, "");
}

// Module-level cache for the resource-verifier auth client. `createAuthClient`
// is stateless aside from the JWKS keyset that `verifyAccessToken` lazily
// builds; reusing the instance across requests lets jose's createLocalJWKSet
// reuse the fetched keys instead of re-fetching every JWT verify.
//
// Keyed by AUTH_URL so a local dev worker and a deployed prod worker that
// happen to share an isolate (in tests, say) don't cross-contaminate keys.
function createVerifierClient() {
  return createAuthClient({ plugins: [oauthProviderResourceClient()] });
}
type VerifierClient = ReturnType<typeof createVerifierClient>;
const verifierCache = new Map<
  string,
  { client: VerifierClient; issuer: string; jwksUrl: string }
>();

app.use(
  "*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization", "Mcp-Session-Id"],
    allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
    exposeHeaders: ["Mcp-Session-Id", "WWW-Authenticate"],
  }),
);

// MCP clients POST to the resource origin directly (mcp.honeydewdone.app).
// Per the Streamable HTTP transport spec, GET on the MCP endpoint is the
// SSE-upgrade path (server-initiated messages). We don't support server-
// initiated streams, so respond with 405 + WWW-Authenticate (mirroring the
// 401 path so clients get the same discovery hint regardless of method).
// Returning a 200 health JSON here historically confused Claude.ai's
// transport negotiation.
app.get("/", (c) => {
  const resource = new URL(c.req.url).origin;
  return new Response("Method Not Allowed", {
    status: 405,
    headers: {
      Allow: "POST",
      "WWW-Authenticate": `Bearer resource_metadata="${resource}/.well-known/oauth-protected-resource"`,
    },
  });
});

// Plain status endpoint at a separate path so health checks still work.
app.get("/healthz", (c) =>
  c.json({
    service: "honeydew-mcp",
    status: "ok",
    transport: "streamable-http",
    docs: "https://modelcontextprotocol.io",
  }),
);

// Connector icon. Claude.ai (and other connector clients) probe favicon-like
// paths at the resource origin to show a logo on their connector list. We
// inline the brand mark from apps/web/src/app/icon.svg (kept identical here
// so a single SVG drives both the web favicon and the connector icon). Both
// /favicon.ico and /icon.svg resolve so clients that try either get the same
// asset.
const CONNECTOR_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32"><rect width="32" height="32" rx="8" fill="#F4F6F3"/><circle cx="16" cy="16" r="11" fill="none" stroke="#7FB996" stroke-width="1" opacity="0.35"/><circle cx="16" cy="16" r="7" fill="none" stroke="#7FB996" stroke-width="1" opacity="0.55"/><circle cx="16" cy="16" r="3.2" fill="#7FB996"/></svg>`;

const iconHandler = () =>
  new Response(CONNECTOR_ICON_SVG, {
    headers: {
      "content-type": "image/svg+xml",
      "cache-control": "public, max-age=86400, immutable",
    },
  });

app.get("/favicon.ico", iconHandler);
app.get("/icon.svg", iconHandler);

// RFC 9728 protected-resource metadata. Authorization servers don't typically
// publish this themselves — the resource owner (this worker) does, advertising
// the api worker as its authorization server.
//
// `authorization_servers` is the FULL issuer URL including the `/api/auth`
// path. Strict clients (Claude.ai) compose the OAuth discovery URL per
// RFC 8414 § 3.1 by inserting `.well-known/oauth-authorization-server` after
// the host: `https://<host>/.well-known/oauth-authorization-server/<path>`.
// The api worker now serves discovery at that full path; advertising the
// bare origin here led the strict client to fetch root discovery, see an
// issuer with `/api/auth` in it, detect a URL mismatch, and reject the JWT
// before ever forwarding the bearer to this worker.
app.get("/.well-known/oauth-protected-resource", (c) => {
  const origin = new URL(c.req.url).origin;
  // `resource` must match what Claude.ai sends in the OAuth `resource`
  // parameter AND what ends up in the JWT's `aud` claim — Claude validates
  // by exact string equality. Claude composes `resource = origin + "/"` per
  // RFC 8707 normalization, so we publish the slash form here too.
  return c.json({
    resource: `${origin}/`,
    authorization_servers: [c.env.AUTH_URL.replace(/\/$/, "")],
    bearer_methods_supported: ["header"],
    scopes_supported: ["openid", "profile", "email", "offline_access"],
  });
});

// Build (or reuse) the resource-verifier client. The verifier hits
// ${AUTH_URL}/jwks for the public keys and validates `iss` + `aud` locally —
// no callback per tool invocation. The jwks_uri here matches what Better
// Auth's oauthProviderAuthServerMetadata emits in discovery (verified in the
// plugin source: ${baseURL}${jwksPath ?? "/jwks"}, where baseURL includes
// /api/auth).
function buildVerifier(env: Env) {
  const cached = verifierCache.get(env.AUTH_URL);
  if (cached) return cached;
  const entry = {
    client: createVerifierClient(),
    issuer: issuerFromAuthUrl(env.AUTH_URL),
    jwksUrl: `${env.AUTH_URL}/jwks`,
  };
  verifierCache.set(env.AUTH_URL, entry);
  return entry;
}

async function verifyBearer(
  env: Env,
  bearer: string | undefined,
  resource: string,
): Promise<McpSession | null> {
  if (!bearer) return null;
  const { client, issuer, jwksUrl } = buildVerifier(env);
  try {
    // Accept both slash variants of the resource — Claude.ai includes the
    // trailing slash in the `resource` parameter it sends to /authorize, so
    // the issued JWT's `aud` carries the slash form. Passing both keeps the
    // verifier tolerant of either form jose checks the JWT against any of
    // the expected audiences.
    const audienceOptions = [resource, `${resource}/`];
    const payload = await client.verifyAccessToken(bearer, {
      verifyOptions: {
        issuer,
        audience: audienceOptions,
      },
      jwksUrl,
    });
    const sub = typeof payload.sub === "string" ? payload.sub : null;
    if (!sub) return null;
    const scopeRaw = (payload as { scope?: unknown }).scope;
    const scopes =
      typeof scopeRaw === "string"
        ? scopeRaw.split(" ").filter(Boolean)
        : Array.isArray(scopeRaw)
          ? (scopeRaw.filter((s) => typeof s === "string") as string[])
          : [];
    return { userId: sub, scopes };
  } catch {
    // Invalid token (expired, audience mismatch, signature failure, etc.).
    // Return null so the caller responds with 401 + WWW-Authenticate; no log
    // because bad-bearer 401s are a normal occurrence (probes, expired
    // sessions) and would dominate observability noise.
    return null;
  }
}

function unauthorized(resource: string): Response {
  // RFC 9728: point Claude.ai's MCP client at the resource-metadata doc on
  // a 401 so it can complete the discovery dance.
  const wwwAuth = `Bearer resource_metadata="${resource}/.well-known/oauth-protected-resource"`;
  return new Response("Unauthorized", {
    status: 401,
    headers: { "WWW-Authenticate": wwwAuth },
  });
}

app.post("/", async (c) => {
  const resource = new URL(c.req.url).origin;
  const bearer = (c.req.header("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const session = await verifyBearer(c.env, bearer || undefined, resource);
  if (!session) return unauthorized(resource);

  const ctx: ToolCtx = { env: c.env, session };

  let body: JsonRpcRequest | JsonRpcRequest[];
  try {
    body = (await c.req.json()) as JsonRpcRequest | JsonRpcRequest[];
  } catch {
    return Response.json(errorResponse(null, -32700, "Parse error"), { status: 200 });
  }

  const requests = Array.isArray(body) ? body : [body];
  const responses: JsonRpcResponse[] = [];
  for (const req of requests) {
    const result = await dispatch(req, ctx);
    if (result) responses.push(result);
  }

  if (responses.length === 0) {
    return new Response(null, { status: 202 });
  }
  return Response.json(Array.isArray(body) ? responses : responses[0]);
});

// Streamable HTTP without sessions: DELETE on the resource is not used.
app.delete("/", (c) => c.text("Method Not Allowed", 405, { Allow: "GET, POST" }));

// Backwards compatibility for clients still POSTing to /mcp — forward to the
// root handler. Safe to remove once no real client depends on it.
app.post("/mcp", (c) => app.fetch(new Request(new URL("/", c.req.url), c.req.raw), c.env));

async function dispatch(req: JsonRpcRequest, ctx: ToolCtx): Promise<JsonRpcResponse | null> {
  const id = req.id ?? null;
  const isNotification = req.id === undefined || req.id === null;

  try {
    switch (req.method) {
      case "initialize":
        return {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: PROTOCOL_VERSION,
            capabilities: { tools: {} },
            serverInfo: SERVER_INFO,
          },
        };
      case "notifications/initialized":
      case "notifications/cancelled":
        return null;
      case "ping":
        return { jsonrpc: "2.0", id, result: {} };
      case "tools/list":
        return { jsonrpc: "2.0", id, result: { tools: listToolDescriptors() } };
      case "tools/call": {
        const params = (req.params ?? {}) as { name?: string; arguments?: unknown };
        if (!params.name) return errorResponse(id, -32602, "Missing tool name");
        const result = await callTool(params.name, params.arguments, ctx);
        return { jsonrpc: "2.0", id, result };
      }
      default:
        if (isNotification) return null;
        return errorResponse(id, -32601, `Method not found: ${req.method}`);
    }
  } catch (e) {
    return errorResponse(id, -32603, e instanceof Error ? e.message : "Internal error");
  }
}

function errorResponse(id: number | string | null, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

export default app;
