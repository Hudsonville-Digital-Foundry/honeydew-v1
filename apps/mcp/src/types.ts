export type Env = {
  /** Service binding to the api worker (apps/api). */
  API: Fetcher;
  /**
   * Public URL of the api worker (the OAuth issuer). Used to fetch the JWKS
   * and as the expected `iss` claim on incoming JWTs.
   * Production: https://api.honeydewdone.app
   * Local dev:  http://localhost:8787 (set via .dev.vars)
   */
  AUTH_URL: string;
  /**
   * Shared secret with the api worker — sent as `X-Honeydew-MCP-Auth` so the
   * api side can trust the resolved user we forward (the mcp worker has
   * already verified the OAuth JWT locally).
   * Set via `wrangler secret put MCP_SERVICE_SECRET` from apps/mcp.
   */
  MCP_SERVICE_SECRET?: string;
};

/** Verified JWT payload from the OAuth provider's access token. */
export type McpSession = {
  userId: string;
  scopes: string[];
};

export type ToolCtx = {
  env: Env;
  session: McpSession;
  /** Bearer token to forward to api requests on the user's behalf. */
  bearer: string;
};

export type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};
