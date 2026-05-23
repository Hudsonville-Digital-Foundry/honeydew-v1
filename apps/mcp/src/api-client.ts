import type { ToolCtx } from "./types";

/**
 * Call the api worker via service binding. Better Auth's `getSession` on the
 * api side doesn't recognize OAuth-issued JWTs (the JWT access tokens we mint
 * are not session tokens), so we instead forward the userId we resolved during
 * the MCP-side OAuth validation and prove the request is trusted with a shared
 * secret. The api worker's authMiddleware looks for these headers and short-
 * circuits Better Auth.
 *
 * Throws on missing `MCP_SERVICE_SECRET` rather than falling back to bearer
 * forwarding — an earlier fallback caused confusing red-herring 401s from the
 * api worker and risked re-introducing an unverified-bearer path. Operators
 * who hit this exception see the real misconfig immediately.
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
  if (!ctx.env.MCP_SERVICE_SECRET) {
    // Fail loudly. The previous Authorization-fallback only ever surfaced
    // as a confusing 401 from the api worker because Better Auth's
    // `getSession` doesn't accept JWT access tokens. Making this an
    // explicit failure here means the operator sees the real misconfig
    // (missing shared secret) instead of chasing an MCP auth red herring.
    throw new ApiError(
      500,
      "MCP_SERVICE_SECRET is not configured. Set it as a worker secret (apps/mcp) so the mcp→api service binding can authenticate.",
    );
  }

  const headers = new Headers({ "Content-Type": "application/json" });
  headers.set("x-honeydew-mcp-auth", ctx.env.MCP_SERVICE_SECRET);
  headers.set("x-honeydew-mcp-user", ctx.session.userId);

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
