import { oauthProviderResourceClient } from "@better-auth/oauth-provider/resource-client";
import { createAuthClient } from "better-auth/client";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { decodeJwt } from "jose";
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
 * Strip the `/api/auth` suffix from AUTH_URL to get the issuer that Better
 * Auth's oauth-provider plugin advertises (its baseURL is the worker root,
 * not the auth handler mount point). Asserts AUTH_URL is well-formed so we
 * fail fast rather than silently misverify tokens.
 */
function issuerFromAuthUrl(authUrl: string): string {
  if (!/\/api\/auth\/?$/.test(authUrl)) {
    throw new Error(
      `AUTH_URL must end with /api/auth, got: ${authUrl}. Fix wrangler.jsonc / .dev.vars.`,
    );
  }
  return authUrl.replace(/\/api\/auth\/?$/, "");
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
    // TEMPORARY (post-OAuth-rework): log issued-token claims so we can confirm
    // Claude.ai is getting the right `aud` from the api worker. Remove after
    // one successful end-to-end auth flow.
    console.info("[mcp] bearer verify ok", {
      iss: payload.iss,
      aud: payload.aud,
      exp: payload.exp,
      expectedAudience: resource,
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
  } catch (err) {
    // Never log the token itself. Log the error class plus the unverified
    // claims (decoded but not validated) so a `aud` mismatch is diagnosable
    // from prod logs without trusting the token's signature.
    let unverifiedClaims: { iss?: unknown; aud?: unknown; exp?: unknown } = {};
    try {
      const decoded = decodeJwt(bearer);
      unverifiedClaims = { iss: decoded.iss, aud: decoded.aud, exp: decoded.exp };
    } catch {
      // not a JWT or malformed — leave claims empty
    }
    console.info("[mcp] bearer verify failed", {
      name: err instanceof Error ? err.name : "unknown",
      expectedIssuer: issuer,
      expectedAudience: resource,
      unverifiedClaims,
    });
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
  const authHeader = c.req.header("authorization") ?? "";
  const bearer = authHeader.replace(/^Bearer\s+/i, "");
  // TEMPORARY: log every POST / to disambiguate "no bearer present" (initial
  // discovery probe) from "bearer present but invalid". Helps confirm whether
  // Claude.ai is actually forwarding the token to the resource.
  console.info("[mcp] POST /", {
    hasAuth: !!authHeader,
    authPrefix: authHeader ? authHeader.slice(0, 12) : null,
    bearerLength: bearer.length,
  });
  const session = await verifyBearer(c.env, bearer || undefined, resource);
  if (!session) return unauthorized(resource);

  const ctx: ToolCtx = { env: c.env, session, bearer };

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
