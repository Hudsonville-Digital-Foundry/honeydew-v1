import type { McpSession as BetterAuthMcpSession } from "better-auth/plugins/mcp/client";

export type Env = {
  /** Service binding to the api worker (apps/api). */
  API: Fetcher;
  /** Better Auth base URL on the api worker, used by the mcp client to validate tokens. */
  AUTH_URL: string;
};

export type McpSession = BetterAuthMcpSession;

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
