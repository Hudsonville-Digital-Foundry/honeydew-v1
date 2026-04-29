import { createMcpAuthClient } from "better-auth/plugins/mcp/client";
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
// GET responds with a small status payload so a curl to the root works as a
// health check.
app.get("/", (c) =>
  c.json({
    service: "honeydew-mcp",
    status: "ok",
    transport: "streamable-http",
    docs: "https://modelcontextprotocol.io",
  }),
);

// Mirror the OAuth discovery metadata at the canonical paths so MCP clients
// that look here directly (rather than parsing WWW-Authenticate after a 401)
// can find the authorization server. Per Better Auth's docs, exposing a copy
// at the resource origin sidesteps CORS issues with .well-known on the auth
// origin.
app.get("/.well-known/oauth-protected-resource", async (c) => {
  const upstream = await fetch(`${c.env.AUTH_URL}/.well-known/oauth-protected-resource`);
  if (!upstream.ok) {
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "Content-Type": "application/json" },
    });
  }
  // Rewrite `resource` to point at this worker (the actual MCP endpoint),
  // not the api worker that issued the metadata. Per RFC 9728, `resource`
  // is the URL of the protected resource being accessed.
  const data = (await upstream.json()) as { resource?: string; [k: string]: unknown };
  const origin = new URL(c.req.url).origin;
  return Response.json({ ...data, resource: origin });
});

app.get("/.well-known/oauth-authorization-server", async (c) => {
  const upstream = await fetch(`${c.env.AUTH_URL}/.well-known/oauth-authorization-server`);
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "Content-Type": "application/json" },
  });
});

// Bind the mcp auth client lazily per-request — env isn't available at module init.
// `resource` is the MCP server origin (this worker), which goes into the
// resource_metadata URL on the WWW-Authenticate header. Per RFC 9728 the
// resource has to match the origin the client is calling, so we derive it
// from the inbound request rather than baking it in.
function makeAuth(env: Env, resource: string) {
  return createMcpAuthClient({ authURL: env.AUTH_URL, resource });
}

app.post("/", async (c) => {
  const auth = makeAuth(c.env, new URL(c.req.url).origin);
  const handler = auth.handler(async (req, session: McpSession) => {
    const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const ctx: ToolCtx = { env: c.env, session, bearer };

    let body: JsonRpcRequest | JsonRpcRequest[];
    try {
      body = (await req.json()) as JsonRpcRequest | JsonRpcRequest[];
    } catch {
      return jsonRpcError(null, -32700, "Parse error");
    }

    // Spec allows a JSON-RPC batch as an array. Handle both shapes.
    const requests = Array.isArray(body) ? body : [body];
    const responses: JsonRpcResponse[] = [];
    for (const req of requests) {
      const result = await dispatch(req, ctx);
      if (result) responses.push(result);
    }

    if (responses.length === 0) {
      // All entries were notifications — nothing to respond with.
      return new Response(null, { status: 202 });
    }
    return Response.json(Array.isArray(body) ? responses : responses[0]);
  });
  return handler(c.req.raw);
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
        return null; // no-op, no response body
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

function jsonRpcError(id: number | string | null, code: number, message: string): Response {
  return Response.json(errorResponse(id, code, message), { status: 200 });
}

export default app;
