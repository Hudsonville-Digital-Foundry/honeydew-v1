import {
  oauthProviderAuthServerMetadata,
  oauthProviderOpenIdConfigMetadata,
} from "@better-auth/oauth-provider";
import * as schema from "@honeydew/db";
import { OpenAPIHono } from "@hono/zod-openapi";
import { apiReference } from "@scalar/hono-api-reference";
import { symmetricDecrypt } from "better-auth/crypto";
import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { cors } from "hono/cors";
import { decodeJwt, decodeProtectedHeader, importJWK, SignJWT } from "jose";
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

/**
 * Re-sign the OAuth access_token in a /token response with `typ: "at+jwt"`
 * in the protected header (RFC 9068 + MCP authorization spec). Better Auth's
 * plugin signer omits typ; strict clients (Claude.ai) reject tokens lacking
 * it. We pull the same private key from the D1 jwks table, decrypt with
 * BETTER_AUTH_SECRET, and re-sign with jose.
 *
 * Safe no-op if anything looks off — falls through to the original response
 * so a rewrite bug can't take the token endpoint down.
 */
async function rewriteAccessTokenTyp(response: Response, env: AppEnv["Bindings"]): Promise<Response> {
  try {
    const ct = response.headers.get("content-type") ?? "";
    if (!ct.includes("json")) return response;

    const body = (await response.clone().json()) as Record<string, unknown>;
    const accessToken = body.access_token;
    if (typeof accessToken !== "string") return response;

    const header = decodeProtectedHeader(accessToken) as Record<string, unknown>;
    if (header.typ === "at+jwt") return response;
    if (typeof header.kid !== "string" || header.alg !== "RS256") return response;

    const db = drizzle(env.DB);
    const [keyRow] = await db
      .select()
      .from(schema.jwks)
      .where(eq(schema.jwks.id, header.kid))
      .limit(1);
    if (!keyRow) {
      console.warn("[oauth-typ-rewrite] no jwks row for kid", { kid: header.kid });
      return response;
    }

    // The plugin stores the private JWK encrypted unless explicitly disabled.
    // Try decrypt first; fall back to raw (in case encryption was disabled).
    let privateJwk: Record<string, unknown>;
    try {
      const decrypted = await symmetricDecrypt({
        key: env.BETTER_AUTH_SECRET ?? "",
        data: JSON.parse(keyRow.privateKey),
      });
      privateJwk = JSON.parse(decrypted);
    } catch {
      privateJwk = JSON.parse(keyRow.privateKey);
    }

    const privateKey = await importJWK(privateJwk, "RS256");
    const payload = decodeJwt(accessToken);

    // Strip the auto-added userinfo URL from `aud`. Better Auth's plugin
    // appends `<baseURL>/oauth2/userinfo` to the audience whenever the
    // openid scope is requested, but the MCP authorization spec wants `aud`
    // to identify ONLY the resource server. Strict clients (Claude.ai)
    // reject tokens whose audience includes URLs they don't recognize as
    // their target resource.
    if (Array.isArray(payload.aud)) {
      const userinfoSuffix = "/oauth2/userinfo";
      const filtered = (payload.aud as string[]).filter(
        (a) => typeof a === "string" && !a.endsWith(userinfoSuffix),
      );
      payload.aud = filtered.length === 1 ? filtered[0] : filtered;
    }

    // RFC 9068 § 2.2 requires `client_id` on JWT access tokens. Better Auth
    // emits `azp` (OIDC's authorized-party claim) which carries the same
    // client identifier value, but strict RFC 9068 validators look
    // specifically for `client_id` and reject otherwise-valid tokens. Mirror
    // azp into client_id when present.
    if (typeof payload.azp === "string" && !payload.client_id) {
      payload.client_id = payload.azp;
    }

    // RFC 9068 § 2.2 also requires `jti` (a unique token ID). Better Auth
    // omits it. Generate a UUID — the value just needs to be unique per
    // token, not deterministic.
    if (!payload.jti) {
      payload.jti = crypto.randomUUID();
    }

    const newToken = await new SignJWT(payload)
      .setProtectedHeader({ alg: "RS256", kid: header.kid, typ: "at+jwt" })
      .sign(privateKey);

    body.access_token = newToken;

    // Strip the non-standard `expires_at` field that Better Auth adds.
    // RFC 6749 § 5.1 only defines expires_in (seconds until expiry); strict
    // OAuth clients may reject responses with unknown fields.
    delete body.expires_at;

    // Rebuild the response — preserve original headers, but drop
    // Content-Length so the runtime recomputes for the new body bytes.
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    return new Response(JSON.stringify(body), {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch (err) {
    console.error("[oauth-typ-rewrite] failed, returning original response", {
      err: err instanceof Error ? err.message : String(err),
    });
    return response;
  }
}

const app = new OpenAPIHono<AppEnv>();

// OAuth + OAuth-discovery endpoints must be reachable cross-origin from any
// MCP client (Claude.ai, Cursor, etc.), so they get a permissive CORS policy
// that does NOT echo credentials. Mounted before the credentialed CORS below
// so the wildcard origin wins for these paths.
app.use(
  "/.well-known/*",
  cors({ origin: "*", allowMethods: ["GET", "OPTIONS"], allowHeaders: ["Content-Type"] }),
);
// `/oauth2/consent` is hit by the web app's consent page (same-product
// origin) with `credentials: "include"`, so it needs a non-wildcard origin
// and explicit credentials echo. Browsers reject `Allow-Origin: *` together
// with credentials, which is why the wildcard rule below can't cover it.
// Mounted before the wildcard so this more-specific route wins.
app.use(
  "/api/auth/oauth2/consent",
  cors({
    origin: ["https://honeydewdone.app", "http://localhost:3000"],
    credentials: true,
    allowMethods: ["POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(
  "/api/auth/oauth2/*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    exposeHeaders: ["WWW-Authenticate"],
  }),
);
app.use(
  "/api/auth/jwks",
  cors({ origin: "*", allowMethods: ["GET", "OPTIONS"], allowHeaders: ["Content-Type"] }),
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

  // Default `resource` for OAuth authorize/token requests.
  //
  // Better Auth's oauth-provider only mints a JWT access token when the
  // request carries a `resource` parameter (RFC 8707) that matches a
  // configured `validAudience`. Claude.ai's MCP client does not send
  // `resource`, so without this shim the api worker would issue an opaque
  // token whose `aud` defaults to the issuer — and the mcp worker, which
  // verifies `aud === <mcp origin>`, would reject every call.
  //
  // We inject the mcp worker origin as the default resource. This is safe
  // because (a) the only public OAuth clients we expect are MCP clients and
  // (b) `validAudiences` still enforces the allow-list — a malicious client
  // can't broaden the audience beyond what we've whitelisted.
  const url = new URL(c.req.raw.url);
  let patchedRequest: Request | undefined;
  const isOAuthRequest =
    url.pathname === "/api/auth/oauth2/authorize" ||
    url.pathname === "/api/auth/oauth2/token";
  if (isOAuthRequest) {
    const mcpOrigin =
      url.hostname === "api.honeydewdone.app"
        ? "https://mcp.honeydewdone.app"
        : "http://localhost:8789";

    // Only inject `resource` if Claude (or any client) didn't send one. We
    // used to also strip trailing slashes to match validAudiences exactly,
    // but that bit us: Claude expects the issued JWT's `aud` to match the
    // resource value it sent verbatim (with slash). Now we leave the slash
    // alone and accept both forms in validAudiences (see auth.ts).
    if (c.req.method === "GET") {
      if (!url.searchParams.has("resource")) {
        url.searchParams.set("resource", mcpOrigin);
        patchedRequest = new Request(url.toString(), c.req.raw);
      }
    } else if (c.req.method === "POST") {
      const ct = c.req.header("content-type") ?? "";
      if (ct.includes("application/x-www-form-urlencoded")) {
        const text = await c.req.raw.clone().text();
        const params = new URLSearchParams(text);
        if (!params.has("resource")) {
          params.set("resource", mcpOrigin);
          const newBody = params.toString();
          const patchedHeaders = new Headers(c.req.raw.headers);
          patchedHeaders.delete("content-length");
          patchedRequest = new Request(url.toString(), {
            method: "POST",
            headers: patchedHeaders,
            body: newBody,
          });
        }
      }
    }
  }

  let response = await auth.handler(patchedRequest ?? c.req.raw);

  // RFC 9068 compliance shim: rewrite the JWT header on OAuth access tokens
  // so they carry `typ: "at+jwt"`. Better Auth's plugin signs JWTs with only
  // {alg, kid} in the header; the MCP authorization spec (and RFC 9068)
  // require `typ: "at+jwt"` for OAuth access tokens. Strict clients
  // (Claude.ai) reject tokens without it and never forward the bearer to
  // the resource server. We re-sign with the same private key from D1.
  if (url.pathname === "/api/auth/oauth2/token" && response.ok) {
    response = await rewriteAccessTokenTyp(response, c.env);
  }

  // TEMPORARY (post-OAuth-rework debugging): log the response body of every
  // /oauth2/token response (and any non-2xx /oauth2/*) so we can see what
  // Claude.ai is actually receiving. Token bodies contain secrets — strip
  // them before logging. Remove once the connector is verified working.
  const shouldLog =
    url.pathname === "/api/auth/oauth2/token" ||
    (url.pathname.startsWith("/api/auth/oauth2/") && !response.ok);
  if (shouldLog) {
    try {
      const clone = response.clone();
      const ct = clone.headers.get("content-type") ?? "";
      const rawBody = ct.includes("json") ? await clone.text() : "(non-json body)";
      let body = rawBody;
      let accessClaims: Record<string, unknown> | null = null;
      let idClaims: Record<string, unknown> | null = null;
      try {
        const parsed = JSON.parse(rawBody) as Record<string, unknown>;
        // Decode JWT payloads (no signature verify — diagnostic only).
        const decode = (jwt: unknown): Record<string, unknown> | null => {
          if (typeof jwt !== "string") return null;
          const parts = jwt.split(".");
          if (parts.length !== 3) return null;
          try {
            const json = atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"));
            return JSON.parse(json) as Record<string, unknown>;
          } catch {
            return null;
          }
        };
        const decodeHeader = (jwt: unknown): Record<string, unknown> | null => {
          if (typeof jwt !== "string") return null;
          const parts = jwt.split(".");
          if (parts.length !== 3) return null;
          try {
            const json = atob(parts[0].replace(/-/g, "+").replace(/_/g, "/"));
            return JSON.parse(json) as Record<string, unknown>;
          } catch {
            return null;
          }
        };
        accessClaims = decode(parsed.access_token);
        idClaims = decode(parsed.id_token);
        const accessHeader = decodeHeader(parsed.access_token);
        if (accessHeader) {
          console.info("[oauth-debug-header]", {
            path: url.pathname,
            access_header: accessHeader,
          });
        }
        // Redact secrets but keep the shape so we can spot missing/extra fields.
        for (const key of ["access_token", "refresh_token", "id_token"]) {
          if (typeof parsed[key] === "string") {
            const value = parsed[key] as string;
            parsed[key] = `[redacted ${value.length} chars]`;
          }
        }
        body = JSON.stringify(parsed);
      } catch {
        // not JSON — leave as-is, but truncate
      }
      if (accessClaims || idClaims) {
        console.info("[oauth-debug-claims]", {
          path: url.pathname,
          access: accessClaims,
          id: idClaims,
        });
      }
      console.info("[oauth-debug]", {
        path: url.pathname,
        status: response.status,
        contentType: ct,
        body: body.slice(0, 1000),
      });
    } catch (err) {
      console.info("[oauth-debug] could not read body", {
        path: url.pathname,
        status: response.status,
        err: err instanceof Error ? err.name : "unknown",
      });
    }
  }

  return response;
});

// OAuth 2.1 / OIDC discovery at the worker root (RFC 8414 / OIDC Discovery).
// MCP clients (Claude.ai, etc.) advertise the api worker as the issuer, so
// they fetch the well-known docs here. `oauthProviderAuthServerMetadata` and
// `oauthProviderOpenIdConfigMetadata` are Better Auth-provided helpers that
// render the metadata from the auth instance's configured endpoints.
//
// We mount BOTH the root path and the `/api/auth`-suffixed path. RFC 8414 §
// 3.1 says when the issuer URL has a path component (ours is
// `https://api.honeydewdone.app/api/auth`), discovery MUST be at
// `https://<host>/.well-known/oauth-authorization-server/<issuer-path>`, not
// at root. Strict clients (Claude.ai) follow this rule and reject mismatched
// issuer/discovery URLs. We keep the root path too so older / less strict
// clients still resolve.
app.on(
  ["GET", "OPTIONS"],
  [
    "/.well-known/oauth-authorization-server",
    "/.well-known/oauth-authorization-server/api/auth",
  ],
  async (c) => {
    const auth = createAuth(c.env);
    return oauthProviderAuthServerMetadata(auth)(c.req.raw);
  },
);
app.on(
  ["GET", "OPTIONS"],
  [
    "/.well-known/openid-configuration",
    "/.well-known/openid-configuration/api/auth",
  ],
  async (c) => {
    const auth = createAuth(c.env);
    return oauthProviderOpenIdConfigMetadata(auth)(c.req.raw);
  },
);
// RFC 9728 protected-resource metadata is served by the mcp worker itself
// (the resource origin), since the metadata identifies *that* worker as the
// protected resource. No proxy here.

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
