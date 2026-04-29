import type { ToolCtx } from "./types";

/**
 * Call the api worker via service binding. Better Auth's `getSession` on the
 * api side doesn't recognize OAuth-issued tokens (different format from the
 * bearer plugin's session tokens), so we instead forward the userId we
 * resolved during the MCP-side OAuth validation and prove the request is
 * trusted with a shared secret. The api worker's authMiddleware looks for
 * these headers and short-circuits Better Auth.
 *
 * Falls back to forwarding the Bearer token if MCP_SERVICE_SECRET isn't set
 * (e.g. local dev with the example .dev.vars), so the worker still boots —
 * tool calls in that case will hit the api 401 path until the secret is set.
 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  ctx: ToolCtx,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const headers = new Headers({ "Content-Type": "application/json" });

  if (ctx.env.MCP_SERVICE_SECRET) {
    headers.set("x-honeydew-mcp-auth", ctx.env.MCP_SERVICE_SECRET);
    headers.set("x-honeydew-mcp-user", ctx.session.userId);
  } else {
    // Best-effort fallback — only useful for endpoints that accept the
    // OAuth token directly (currently none; api worker uses Better Auth
    // session tokens). Will 401 in practice.
    headers.set("Authorization", `Bearer ${ctx.bearer}`);
  }

  const url = `http://internal${path}`;
  const res = await ctx.env.API.fetch(
    new Request(url, {
      method: init.method ?? "GET",
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    }),
  );
  if (!res.ok) {
    let message = res.statusText || "Request failed";
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      if (body?.error?.message) message = body.error.message;
    } catch {
      // non-JSON
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(ctx: ToolCtx, path: string) => request<T>(ctx, path),
  post: <T>(ctx: ToolCtx, path: string, body: unknown) =>
    request<T>(ctx, path, { method: "POST", body }),
  patch: <T>(ctx: ToolCtx, path: string, body: unknown) =>
    request<T>(ctx, path, { method: "PATCH", body }),
  delete: <T = void>(ctx: ToolCtx, path: string) => request<T>(ctx, path, { method: "DELETE" }),
};
