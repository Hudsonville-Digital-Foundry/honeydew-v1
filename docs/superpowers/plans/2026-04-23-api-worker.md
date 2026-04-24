# API Worker Implementation Plan (Plan 1 of 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the existing `apps/sync-engine` Durable Object sync worker with a full Hono REST API worker (`apps/api`) that serves as the single source of truth for all data and auth. This is Plan 1 of 2 — Plan 2 migrates the web app to consume this API.

**Architecture:** One Cloudflare Worker, Hono + `@hono/zod-openapi` for typed routes with auto-generated OpenAPI 3.1 spec, Scalar for interactive docs at `/docs`. Better Auth owns all auth (sessions + API keys) and is mounted at `/auth/*`. All data lives behind `/v1/*` routes with bearer-token or session-cookie authentication and home-membership authorization. The existing sync-engine Worker is renamed in place so we keep its D1 binding and custom domain setup; the Durable Object is deleted.

**Tech Stack:** Cloudflare Workers, Hono 4.x, `@hono/zod-openapi`, `@scalar/hono-api-reference`, Better Auth 1.6 (`bearer`, `magicLink`, `apiKey` plugins), Drizzle ORM on D1, R2 for document storage, Cloudflare `RateLimit` binding, Zod 3.x, TypeScript, Bun, Biome.

**Deployment note:** This plan renames and replaces the existing `honeydew-sync` Worker. The current production Worker serves `sync.honeydewdone.app` and backs the live sync client in the web app. Do **not** deploy Task 18 until the web app has been migrated (Plan 2) or until you have explicitly coordinated to take down the sync engine. Everything before Task 18 is local and non-destructive.

---

## File Map

| File | Change |
|------|--------|
| `apps/sync-engine/` → `apps/api/` | Rename directory |
| `apps/api/wrangler.jsonc` | Rewrite — new name, remove DO/migrations, add R2 + RateLimit, change route |
| `apps/api/package.json` | Rename package, add `@hono/zod-openapi`, `@scalar/hono-api-reference`, `zod` |
| `apps/api/src/home-sync-do.ts` | Delete |
| `apps/api/src/index.ts` | Rewrite — OpenAPIHono app, Better Auth handler, Scalar docs, global error handler |
| `apps/api/src/types.ts` | Create — `Env`, `Variables`, `AppEnv` types |
| `apps/api/src/auth.ts` | Create — Better Auth factory with `bearer`, `magicLink`, `apiKey` plugins |
| `apps/api/src/lib/errors.ts` | Create — `ApiError` class |
| `apps/api/src/lib/db.ts` | Create — `getDb()` factory, `ser()` date serialization helper |
| `apps/api/src/lib/r2.ts` | Create — R2 upload/stream/delete helpers |
| `apps/api/src/lib/rate-limit.ts` | Create — RateLimit middleware |
| `apps/api/src/middleware/auth.ts` | Create — token extraction + `getSession()` + `userId` attachment |
| `apps/api/src/middleware/home.ts` | Create — home membership + role attachment |
| `apps/api/src/routes/homes.ts` | Create |
| `apps/api/src/routes/rooms.ts` | Create |
| `apps/api/src/routes/inventory.ts` | Create |
| `apps/api/src/routes/tasks.ts` | Create |
| `apps/api/src/routes/maintenance.ts` | Create — items + completions |
| `apps/api/src/routes/contractors.ts` | Create — contractors + contractor-links |
| `apps/api/src/routes/warranties.ts` | Create |
| `apps/api/src/routes/plants.ts` | Create — plants + care schedules + care completions + harvests |
| `apps/api/src/routes/documents.ts` | Create — documents + document-links |
| `apps/api/src/routes/invites.ts` | Create |
| `apps/api/src/routes/report-links.ts` | Create — report-links + public report |

---

## Task 1: Rename sync-engine to api, update config, install deps

**Files:**
- Move: `apps/sync-engine/` → `apps/api/`
- Delete: `apps/api/src/home-sync-do.ts`
- Modify: `apps/api/wrangler.jsonc`
- Modify: `apps/api/package.json`

- [ ] **Step 1: Rename the directory**

  ```bash
  cd /Users/mmcnees/Developer/honeydew
  git mv apps/sync-engine apps/api
  ```

- [ ] **Step 2: Delete `apps/api/src/home-sync-do.ts`**

  ```bash
  rm apps/api/src/home-sync-do.ts
  ```

- [ ] **Step 3: Replace `apps/api/wrangler.jsonc` with:**

  ```jsonc
  {
    "name": "honeydew-api",
    "account_id": "a4d0d1d78d27ace242a34b77894fce25",
    "main": "src/index.ts",
    "compatibility_date": "2025-04-01",
    "compatibility_flags": ["nodejs_compat"],

    "d1_databases": [
      {
        "binding": "DB",
        "database_name": "honeydew-db",
        "database_id": "1b3bc62e-c4d7-4574-86f3-e57a5b311ca4"
      }
    ],

    "r2_buckets": [
      {
        "binding": "FILES",
        "bucket_name": "honeydew-files"
      }
    ],

    "unsafe": {
      "bindings": [
        {
          "name": "RATE_LIMITER",
          "type": "ratelimit",
          "namespace_id": "1001",
          "simple": { "limit": 100, "period": 60 }
        }
      ]
    },

    "routes": [{ "pattern": "api.honeydewdone.app", "custom_domain": true }],

    "observability": {
      "enabled": true,
      "head_sampling_rate": 1
    }
  }
  ```

  Also remove any `.wrangler/` directory left over from the old worker: `rm -rf apps/api/.wrangler`.

- [ ] **Step 4: Replace `apps/api/package.json` with:**

  ```json
  {
    "name": "@honeydew/api",
    "private": true,
    "version": "0.0.0",
    "type": "module",
    "scripts": {
      "dev": "wrangler dev",
      "deploy": "wrangler deploy",
      "typecheck": "tsc --noEmit",
      "lint": "biome check ."
    },
    "dependencies": {
      "@honeydew/core": "workspace:*",
      "@honeydew/db": "workspace:*",
      "@hono/zod-openapi": "^0.19.0",
      "@scalar/hono-api-reference": "^0.9.0",
      "better-auth": "^1.6.2",
      "drizzle-orm": "^0.45.2",
      "hono": "^4.7.0",
      "zod": "^3.24.0"
    },
    "devDependencies": {
      "@cloudflare/workers-types": "^4.0.0",
      "@honeydew/tsconfig": "workspace:*",
      "typescript": "^5.8.0",
      "wrangler": "^4.0.0"
    }
  }
  ```

- [ ] **Step 5: Install new dependencies**

  ```bash
  cd /Users/mmcnees/Developer/honeydew && bun install
  ```

  Expected: no errors. `bun.lock` updates.

- [ ] **Step 6: Commit**

  ```bash
  git add -A
  git commit -m "chore: rename sync-engine to api, remove DO, add hono-openapi deps"
  ```

---

## Task 2: Core types, errors, db helpers

**Files:**
- Create: `apps/api/src/types.ts`
- Create: `apps/api/src/lib/errors.ts`
- Create: `apps/api/src/lib/db.ts`

- [ ] **Step 1: Create `apps/api/src/types.ts`**

  ```typescript
  export interface Env {
    DB: D1Database;
    FILES: R2Bucket;
    RATE_LIMITER: { limit: (options: { key: string }) => Promise<{ success: boolean }> };
  }

  export type Variables = {
    userId: string;
    userEmail: string;
    userRole: "owner" | "member" | "guest";
  };

  export type AppEnv = { Bindings: Env; Variables: Variables };
  ```

- [ ] **Step 2: Create `apps/api/src/lib/errors.ts`**

  ```typescript
  export type ApiErrorCode =
    | "UNAUTHORIZED"
    | "FORBIDDEN"
    | "NOT_FOUND"
    | "VALIDATION_ERROR"
    | "CONFLICT"
    | "GONE"
    | "RATE_LIMITED"
    | "INTERNAL_ERROR";

  export class ApiError extends Error {
    constructor(
      public readonly status: number,
      public readonly code: ApiErrorCode,
      message: string,
    ) {
      super(message);
      this.name = "ApiError";
    }
  }

  export const notFound = (what: string) => new ApiError(404, "NOT_FOUND", `${what} not found`);
  export const forbidden = (msg = "Forbidden") => new ApiError(403, "FORBIDDEN", msg);
  export const unauthorized = (msg = "Unauthorized") => new ApiError(401, "UNAUTHORIZED", msg);
  export const ownerOnly = () => new ApiError(403, "FORBIDDEN", "Owner role required");
  ```

- [ ] **Step 3: Create `apps/api/src/lib/db.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { drizzle } from "drizzle-orm/d1";

  export function getDb(d1: D1Database) {
    return drizzle(d1, { schema });
  }

  export type Db = ReturnType<typeof getDb>;

  /**
   * Serialize a Drizzle row for JSON responses.
   * Converts `Date` values to ISO-8601 strings; all other values pass through.
   */
  export function ser<T extends Record<string, unknown>>(row: T): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      out[k] = v instanceof Date ? v.toISOString() : v;
    }
    return out;
  }

  export function serMany<T extends Record<string, unknown>>(rows: T[]): Record<string, unknown>[] {
    return rows.map(ser);
  }
  ```

- [ ] **Step 4: Typecheck**

  ```bash
  cd apps/api && bun typecheck
  ```

  Expected: no errors. (File imports will fail if the deps weren't installed in Task 1.)

- [ ] **Step 5: Commit**

  ```bash
  git add apps/api/src/types.ts apps/api/src/lib/
  git commit -m "feat(api): add core types, errors, and db helpers"
  ```

---

## Task 3: Better Auth config and root Hono app skeleton

**Files:**
- Create: `apps/api/src/auth.ts`
- Modify: `apps/api/src/index.ts` (replace current content entirely)

- [ ] **Step 1: Create `apps/api/src/auth.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { betterAuth } from "better-auth";
  import { drizzleAdapter } from "better-auth/adapters/drizzle";
  import { apiKey, bearer, magicLink } from "better-auth/plugins";
  import { drizzle } from "drizzle-orm/d1";

  /**
   * Create a Better Auth instance bound to a specific D1 database.
   * Must be called per-request because D1 bindings are request-scoped.
   *
   * All three callers (browser session cookie, service-binding forwarded cookie,
   * and API key in Authorization: Bearer) are validated through `auth.api.getSession()`.
   */
  export function createAuth(d1: D1Database) {
    const db = drizzle(d1, { schema });

    return betterAuth({
      baseURL: "https://api.honeydewdone.app",
      database: drizzleAdapter(db, { provider: "sqlite" }),

      emailAndPassword: {
        enabled: true,
        requireEmailVerification: false,
      },

      plugins: [
        bearer(),
        magicLink({
          sendMagicLink: async ({ email, url }) => {
            // Notifications worker owns actual email delivery.
            // This is a no-op stub; the magic-link URL is logged for dev.
            console.log(`[auth] magic link for ${email}: ${url}`);
          },
        }),
        apiKey(),
      ],

      session: {
        expiresIn: 60 * 60 * 24 * 30,
        updateAge: 60 * 60 * 24,
        cookieCache: { enabled: true },
      },

      advanced: {
        cookiePrefix: "honeydew",
        crossSubDomainCookies: {
          enabled: true,
          domain: ".honeydewdone.app",
        },
      },

      trustedOrigins: ["https://honeydewdone.app", "http://localhost:3000"],
    });
  }

  export type Auth = ReturnType<typeof createAuth>;
  ```

- [ ] **Step 2: Replace `apps/api/src/index.ts` with:**

  ```typescript
  import { OpenAPIHono } from "@hono/zod-openapi";
  import { apiReference } from "@scalar/hono-api-reference";
  import { cors } from "hono/cors";
  import { createAuth } from "./auth";
  import { ApiError } from "./lib/errors";
  import type { AppEnv } from "./types";

  const app = new OpenAPIHono<AppEnv>();

  app.use(
    "*",
    cors({
      origin: ["https://honeydewdone.app", "http://localhost:3000"],
      credentials: true,
      allowHeaders: ["Content-Type", "Authorization"],
      allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    }),
  );

  app.get("/", (c) => c.json({ service: "honeydew-api", status: "ok" }));

  // Better Auth handler — mounted at /auth/* for all auth flows
  app.on(["GET", "POST"], "/auth/*", async (c) => {
    const auth = createAuth(c.env.DB);
    return auth.handler(c.req.raw);
  });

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
      spec: { url: "/openapi.json" },
      pageTitle: "Honeydew API Docs",
    }),
  );

  // Global error handler
  app.onError((err, c) => {
    if (err instanceof ApiError) {
      return c.json(
        { error: { code: err.code, message: err.message } },
        err.status as 400 | 401 | 403 | 404 | 409 | 410 | 422 | 429,
      );
    }
    console.error("[api] Unhandled error:", err);
    return c.json(
      { error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
      500,
    );
  });

  // 404 fallback
  app.notFound((c) =>
    c.json({ error: { code: "NOT_FOUND", message: "Route not found" } }, 404),
  );

  export default app;
  ```

- [ ] **Step 3: Typecheck**

  ```bash
  cd apps/api && bun typecheck
  ```

  Expected: no errors.

- [ ] **Step 4: Lint**

  ```bash
  cd apps/api && bun lint
  ```

  Expected: no errors. If Biome reports formatting issues, run `bun check:fix` from repo root.

- [ ] **Step 5: Commit**

  ```bash
  git add apps/api/src/auth.ts apps/api/src/index.ts
  git commit -m "feat(api): Better Auth config and root OpenAPIHono app"
  ```

---

## Task 4: Auth and home-membership middleware

**Files:**
- Create: `apps/api/src/middleware/auth.ts`
- Create: `apps/api/src/middleware/home.ts`

- [ ] **Step 1: Create `apps/api/src/middleware/auth.ts`**

  ```typescript
  import { createMiddleware } from "hono/factory";
  import { createAuth } from "../auth";
  import { unauthorized } from "../lib/errors";
  import type { AppEnv } from "../types";

  /**
   * Validate the caller's session and attach `userId`/`userEmail` to the context.
   *
   * Accepts either:
   * - `Authorization: Bearer <token>` (session token or API key)
   * - Session cookie (set by Better Auth on `.honeydewdone.app`)
   *
   * Skips auth for the public report endpoint (`/v1/report/*`).
   */
  export const authMiddleware = createMiddleware<AppEnv>(async (c, next) => {
    if (c.req.path.startsWith("/v1/report/")) {
      return next();
    }

    const auth = createAuth(c.env.DB);
    const session = await auth.api.getSession({ headers: c.req.raw.headers });

    if (!session?.user) {
      throw unauthorized();
    }

    c.set("userId", session.user.id);
    c.set("userEmail", session.user.email);
    return next();
  });
  ```

- [ ] **Step 2: Create `apps/api/src/middleware/home.ts`**

  ```typescript
  import { and, eq } from "drizzle-orm";
  import { createMiddleware } from "hono/factory";
  import { forbidden } from "../lib/errors";
  import { getDb } from "../lib/db";
  import * as schema from "@honeydew/db";
  import type { AppEnv } from "../types";

  /**
   * Verify the authenticated user is a member of the `:homeId` path param,
   * and attach `userRole` to the context for downstream owner-only checks.
   *
   * Assumes `authMiddleware` has already run and set `userId`.
   */
  export const homeMiddleware = createMiddleware<AppEnv>(async (c, next) => {
    const homeId = c.req.param("homeId");
    if (!homeId) {
      throw forbidden("Missing homeId in path");
    }

    const userId = c.get("userId");
    const db = getDb(c.env.DB);

    const [membership] = await db
      .select()
      .from(schema.homeMembers)
      .where(and(eq(schema.homeMembers.homeId, homeId), eq(schema.homeMembers.userId, userId)))
      .limit(1);

    if (!membership) {
      throw forbidden("Not a member of this home");
    }

    c.set("userRole", membership.role);
    return next();
  });

  /** Helper — throws unless the current context has the owner role. */
  export function requireOwner(role: "owner" | "member" | "guest"): void {
    if (role !== "owner") {
      throw forbidden("Owner role required");
    }
  }
  ```

- [ ] **Step 3: Wire middleware into `apps/api/src/index.ts`**

  Add these imports below the existing imports:

  ```typescript
  import { authMiddleware } from "./middleware/auth";
  ```

  Add this line right after `app.get("/", ...)` and before the `app.on(["GET", "POST"], "/auth/*", ...)` block:

  ```typescript
  // All /v1/* routes require authentication (the middleware itself skips /v1/report/*).
  app.use("/v1/*", authMiddleware);
  ```

- [ ] **Step 4: Typecheck + lint**

  ```bash
  cd apps/api && bun typecheck && bun lint
  ```

  Expected: no errors.

- [ ] **Step 5: Commit**

  ```bash
  git add apps/api/src/middleware apps/api/src/index.ts
  git commit -m "feat(api): auth and home-membership middleware"
  ```

---

## Task 5: Homes routes

**Files:**
- Create: `apps/api/src/routes/homes.ts`
- Modify: `apps/api/src/index.ts` (mount the router)

- [ ] **Step 1: Create `apps/api/src/routes/homes.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
  import { and, eq } from "drizzle-orm";
  import { getDb, ser, serMany } from "../lib/db";
  import { notFound } from "../lib/errors";
  import { homeMiddleware, requireOwner } from "../middleware/home";
  import type { AppEnv } from "../types";

  const router = new OpenAPIHono<AppEnv>();

  // Home membership check runs for any /v1/homes/:homeId/* path in this router.
  router.use("/v1/homes/:homeId", homeMiddleware);

  const HomeTypeEnum = z.enum(["house", "condo", "apartment", "townhouse", "mobile", "other"]);
  const HeatingEnum = z.enum([
    "forced_air",
    "radiant",
    "baseboard",
    "heat_pump",
    "boiler",
    "wood",
    "none",
    "other",
  ]);
  const CoolingEnum = z.enum(["central_ac", "window_unit", "mini_split", "evaporative", "none", "other"]);
  const RoofEnum = z.enum(["asphalt_shingle", "metal", "tile", "flat", "slate", "wood_shake", "other"]);

  const HomeSchema = z
    .object({
      id: z.string(),
      name: z.string(),
      address: z.string().nullable(),
      homeType: HomeTypeEnum.nullable(),
      yearBuilt: z.number().int().nullable(),
      squareFootage: z.number().int().nullable(),
      bedrooms: z.number().int().nullable(),
      bathrooms: z.number().nullable(),
      lotSize: z.number().nullable(),
      heatingType: HeatingEnum.nullable(),
      coolingType: CoolingEnum.nullable(),
      roofType: RoofEnum.nullable(),
      climateZone: z.string().nullable(),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
    .openapi("Home");

  const CreateHomeSchema = z.object({
    name: z.string().min(1).max(200),
    address: z.string().max(500).optional(),
    homeType: HomeTypeEnum.optional(),
    yearBuilt: z.number().int().min(1600).max(2100).optional(),
    squareFootage: z.number().int().positive().optional(),
    bedrooms: z.number().int().min(0).optional(),
    bathrooms: z.number().min(0).optional(),
    lotSize: z.number().min(0).optional(),
    heatingType: HeatingEnum.optional(),
    coolingType: CoolingEnum.optional(),
    roofType: RoofEnum.optional(),
    climateZone: z.string().max(50).optional(),
  });

  const UpdateHomeSchema = CreateHomeSchema.partial();

  const listRoute = createRoute({
    method: "get",
    path: "/v1/homes",
    tags: ["Homes"],
    summary: "List homes the authenticated user is a member of",
    security: [{ bearerAuth: [] }],
    responses: {
      200: { content: { "application/json": { schema: z.array(HomeSchema) } }, description: "OK" },
      401: { description: "Unauthorized" },
    },
  });

  router.openapi(listRoute, async (c) => {
    const userId = c.get("userId");
    const db = getDb(c.env.DB);
    const rows = await db
      .select({
        id: schema.homes.id,
        name: schema.homes.name,
        address: schema.homes.address,
        homeType: schema.homes.homeType,
        yearBuilt: schema.homes.yearBuilt,
        squareFootage: schema.homes.squareFootage,
        bedrooms: schema.homes.bedrooms,
        bathrooms: schema.homes.bathrooms,
        lotSize: schema.homes.lotSize,
        heatingType: schema.homes.heatingType,
        coolingType: schema.homes.coolingType,
        roofType: schema.homes.roofType,
        climateZone: schema.homes.climateZone,
        createdAt: schema.homes.createdAt,
        updatedAt: schema.homes.updatedAt,
      })
      .from(schema.homes)
      .innerJoin(schema.homeMembers, eq(schema.homeMembers.homeId, schema.homes.id))
      .where(eq(schema.homeMembers.userId, userId));
    return c.json(serMany(rows));
  });

  const createRouteDef = createRoute({
    method: "post",
    path: "/v1/homes",
    tags: ["Homes"],
    summary: "Create a home. The creator becomes the owner.",
    security: [{ bearerAuth: [] }],
    request: {
      body: {
        content: { "application/json": { schema: CreateHomeSchema } },
      },
    },
    responses: {
      201: { content: { "application/json": { schema: HomeSchema } }, description: "Created" },
      401: { description: "Unauthorized" },
      422: { description: "Validation error" },
    },
  });

  router.openapi(createRouteDef, async (c) => {
    const userId = c.get("userId");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);

    const [home] = await db.insert(schema.homes).values(data).returning();
    if (!home) throw new Error("insert failed");

    await db.insert(schema.homeMembers).values({
      homeId: home.id,
      userId,
      role: "owner",
    });

    return c.json(ser(home), 201);
  });

  const getRoute = createRoute({
    method: "get",
    path: "/v1/homes/{homeId}",
    tags: ["Homes"],
    security: [{ bearerAuth: [] }],
    request: { params: z.object({ homeId: z.string() }) },
    responses: {
      200: { content: { "application/json": { schema: HomeSchema } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  });

  router.openapi(getRoute, async (c) => {
    const { homeId } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [home] = await db.select().from(schema.homes).where(eq(schema.homes.id, homeId)).limit(1);
    if (!home) throw notFound("Home");
    return c.json(ser(home));
  });

  const updateRoute = createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}",
    tags: ["Homes"],
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ homeId: z.string() }),
      body: { content: { "application/json": { schema: UpdateHomeSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: HomeSchema } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  });

  router.openapi(updateRoute, async (c) => {
    requireOwner(c.get("userRole"));
    const { homeId } = c.req.valid("param");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);

    const [home] = await db
      .update(schema.homes)
      .set(data)
      .where(eq(schema.homes.id, homeId))
      .returning();
    if (!home) throw notFound("Home");
    return c.json(ser(home));
  });

  export default router;
  ```

- [ ] **Step 2: Mount the router in `apps/api/src/index.ts`**

  Add this import below the middleware import:

  ```typescript
  import homesRouter from "./routes/homes";
  ```

  Add this line right before the `app.doc("/openapi.json", ...)` block:

  ```typescript
  app.route("/", homesRouter);
  ```

- [ ] **Step 3: Typecheck + lint**

  ```bash
  cd apps/api && bun typecheck && bun lint
  ```

  Expected: no errors.

- [ ] **Step 4: Commit**

  ```bash
  git add apps/api/src/routes/homes.ts apps/api/src/index.ts
  git commit -m "feat(api): homes routes"
  ```

---

## Task 6: Rooms routes (canonical CRUD template)

This task establishes the pattern all subsequent simple-CRUD route files follow: schema definitions, list/create/get/update/delete routes, home-middleware application, ownership validated by `homeMiddleware`.

**Files:**
- Create: `apps/api/src/routes/rooms.ts`
- Modify: `apps/api/src/index.ts` (mount)

- [ ] **Step 1: Create `apps/api/src/routes/rooms.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
  import { and, asc, eq } from "drizzle-orm";
  import { getDb, ser, serMany } from "../lib/db";
  import { notFound } from "../lib/errors";
  import { homeMiddleware } from "../middleware/home";
  import type { AppEnv } from "../types";

  const router = new OpenAPIHono<AppEnv>();
  router.use("/v1/homes/:homeId/rooms", homeMiddleware);
  router.use("/v1/homes/:homeId/rooms/*", homeMiddleware);

  const RoomSchema = z
    .object({
      id: z.string(),
      homeId: z.string(),
      name: z.string(),
      floor: z.string().nullable(),
      sortOrder: z.number().int(),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
    .openapi("Room");

  const CreateRoomSchema = z.object({
    name: z.string().min(1).max(100),
    floor: z.string().max(50).optional(),
    sortOrder: z.number().int().optional(),
  });

  const UpdateRoomSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    floor: z.string().max(50).nullable().optional(),
    sortOrder: z.number().int().optional(),
  });

  const HomeIdParams = z.object({ homeId: z.string() });
  const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/rooms",
      tags: ["Rooms"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdParams },
      responses: {
        200: { content: { "application/json": { schema: z.array(RoomSchema) } }, description: "OK" },
        401: { description: "Unauthorized" },
        403: { description: "Forbidden" },
      },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const rows = await db
        .select()
        .from(schema.rooms)
        .where(eq(schema.rooms.homeId, homeId))
        .orderBy(asc(schema.rooms.sortOrder), asc(schema.rooms.createdAt));
      return c.json(serMany(rows));
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/rooms",
      tags: ["Rooms"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdParams,
        body: { content: { "application/json": { schema: CreateRoomSchema } } },
      },
      responses: {
        201: { content: { "application/json": { schema: RoomSchema } }, description: "Created" },
        401: { description: "Unauthorized" },
        403: { description: "Forbidden" },
        422: { description: "Validation error" },
      },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .insert(schema.rooms)
        .values({ ...data, homeId })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/rooms/{id}",
      tags: ["Rooms"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        200: { content: { "application/json": { schema: RoomSchema } }, description: "OK" },
        401: { description: "Unauthorized" },
        403: { description: "Forbidden" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .select()
        .from(schema.rooms)
        .where(and(eq(schema.rooms.id, id), eq(schema.rooms.homeId, homeId)))
        .limit(1);
      if (!row) throw notFound("Room");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "patch",
      path: "/v1/homes/{homeId}/rooms/{id}",
      tags: ["Rooms"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: UpdateRoomSchema } } },
      },
      responses: {
        200: { content: { "application/json": { schema: RoomSchema } }, description: "OK" },
        401: { description: "Unauthorized" },
        403: { description: "Forbidden" },
        404: { description: "Not found" },
        422: { description: "Validation error" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .update(schema.rooms)
        .set(data)
        .where(and(eq(schema.rooms.id, id), eq(schema.rooms.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Room");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/rooms/{id}",
      tags: ["Rooms"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        204: { description: "Deleted" },
        401: { description: "Unauthorized" },
        403: { description: "Forbidden" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.rooms)
        .where(and(eq(schema.rooms.id, id), eq(schema.rooms.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Room");
      return c.body(null, 204);
    },
  );

  export default router;
  ```

- [ ] **Step 2: Mount in `apps/api/src/index.ts`**

  Add import: `import roomsRouter from "./routes/rooms";`

  Add below the existing `app.route("/", homesRouter);` line:

  ```typescript
  app.route("/", roomsRouter);
  ```

- [ ] **Step 3: Typecheck + lint + commit**

  ```bash
  cd apps/api && bun typecheck && bun lint
  git add apps/api/src/routes/rooms.ts apps/api/src/index.ts
  git commit -m "feat(api): rooms CRUD routes"
  ```

---

## Task 7: Inventory routes

**Files:**
- Create: `apps/api/src/routes/inventory.ts`
- Modify: `apps/api/src/index.ts` (mount)

- [ ] **Step 1: Create `apps/api/src/routes/inventory.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
  import { and, desc, eq } from "drizzle-orm";
  import { getDb, ser, serMany } from "../lib/db";
  import { notFound } from "../lib/errors";
  import { homeMiddleware } from "../middleware/home";
  import type { AppEnv } from "../types";

  const router = new OpenAPIHono<AppEnv>();
  router.use("/v1/homes/:homeId/inventory", homeMiddleware);
  router.use("/v1/homes/:homeId/inventory/*", homeMiddleware);

  const CategoryEnum = z.enum([
    "hvac",
    "plumbing",
    "electrical",
    "roofing",
    "appliance",
    "fixture",
    "structural",
    "exterior",
    "safety",
    "other",
  ]);
  const ConditionEnum = z.enum(["new", "good", "fair", "poor", "needs_replacement"]);

  const InventorySchema = z
    .object({
      id: z.string(),
      homeId: z.string(),
      name: z.string(),
      category: CategoryEnum.nullable(),
      location: z.string().nullable(),
      roomId: z.string().nullable(),
      manufacturer: z.string().nullable(),
      modelNumber: z.string().nullable(),
      serialNumber: z.string().nullable(),
      installDate: z.string().nullable(),
      purchasePrice: z.number().int().nullable(),
      condition: ConditionEnum.nullable(),
      color: z.string().nullable(),
      dimensions: z.string().nullable(),
      notes: z.string().nullable(),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
    .openapi("InventoryItem");

  const CreateSchema = z.object({
    name: z.string().min(1).max(200),
    category: CategoryEnum.optional(),
    location: z.string().max(200).optional(),
    roomId: z.string().optional(),
    manufacturer: z.string().max(200).optional(),
    modelNumber: z.string().max(200).optional(),
    serialNumber: z.string().max(200).optional(),
    installDate: z.coerce.date().optional(),
    purchasePrice: z.number().int().min(0).optional(),
    condition: ConditionEnum.optional(),
    color: z.string().max(100).optional(),
    dimensions: z.string().max(200).optional(),
    notes: z.string().max(5000).optional(),
  });
  const UpdateSchema = CreateSchema.partial();

  const HomeIdParams = z.object({ homeId: z.string() });
  const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/inventory",
      tags: ["Inventory"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdParams },
      responses: { 200: { content: { "application/json": { schema: z.array(InventorySchema) } }, description: "OK" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const rows = await db
        .select()
        .from(schema.inventoryItems)
        .where(eq(schema.inventoryItems.homeId, homeId))
        .orderBy(desc(schema.inventoryItems.createdAt));
      return c.json(serMany(rows));
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/inventory",
      tags: ["Inventory"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdParams,
        body: { content: { "application/json": { schema: CreateSchema } } },
      },
      responses: { 201: { content: { "application/json": { schema: InventorySchema } }, description: "Created" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .insert(schema.inventoryItems)
        .values({ ...data, homeId })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/inventory/{id}",
      tags: ["Inventory"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        200: { content: { "application/json": { schema: InventorySchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .select()
        .from(schema.inventoryItems)
        .where(and(eq(schema.inventoryItems.id, id), eq(schema.inventoryItems.homeId, homeId)))
        .limit(1);
      if (!row) throw notFound("Inventory item");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "patch",
      path: "/v1/homes/{homeId}/inventory/{id}",
      tags: ["Inventory"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: UpdateSchema } } },
      },
      responses: {
        200: { content: { "application/json": { schema: InventorySchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .update(schema.inventoryItems)
        .set(data)
        .where(and(eq(schema.inventoryItems.id, id), eq(schema.inventoryItems.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Inventory item");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/inventory/{id}",
      tags: ["Inventory"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.inventoryItems)
        .where(and(eq(schema.inventoryItems.id, id), eq(schema.inventoryItems.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Inventory item");
      return c.body(null, 204);
    },
  );

  export default router;
  ```

- [ ] **Step 2: Mount in `apps/api/src/index.ts`**

  Add `import inventoryRouter from "./routes/inventory";` and `app.route("/", inventoryRouter);`.

- [ ] **Step 3: Typecheck + lint + commit**

  ```bash
  cd apps/api && bun typecheck && bun lint
  git add apps/api/src/routes/inventory.ts apps/api/src/index.ts
  git commit -m "feat(api): inventory CRUD routes"
  ```

---

## Task 8: Tasks routes

**Files:**
- Create: `apps/api/src/routes/tasks.ts`
- Modify: `apps/api/src/index.ts` (mount)

- [ ] **Step 1: Create `apps/api/src/routes/tasks.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
  import { and, desc, eq } from "drizzle-orm";
  import { getDb, ser, serMany } from "../lib/db";
  import { notFound } from "../lib/errors";
  import { homeMiddleware } from "../middleware/home";
  import type { AppEnv } from "../types";

  const router = new OpenAPIHono<AppEnv>();
  router.use("/v1/homes/:homeId/tasks", homeMiddleware);
  router.use("/v1/homes/:homeId/tasks/*", homeMiddleware);

  const StatusEnum = z.enum(["todo", "in_progress", "done", "cancelled"]);
  const PriorityEnum = z.enum(["low", "medium", "high", "urgent"]);

  const TaskSchema = z
    .object({
      id: z.string(),
      homeId: z.string(),
      title: z.string(),
      description: z.string().nullable(),
      status: StatusEnum,
      priority: PriorityEnum,
      dueDate: z.string().nullable(),
      assignedTo: z.string().nullable(),
      completedAt: z.string().nullable(),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
    .openapi("Task");

  const CreateSchema = z.object({
    title: z.string().min(1).max(200),
    description: z.string().max(5000).optional(),
    status: StatusEnum.optional(),
    priority: PriorityEnum.optional(),
    dueDate: z.coerce.date().optional(),
    assignedTo: z.string().optional(),
  });
  const UpdateSchema = z.object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(5000).nullable().optional(),
    status: StatusEnum.optional(),
    priority: PriorityEnum.optional(),
    dueDate: z.coerce.date().nullable().optional(),
    assignedTo: z.string().nullable().optional(),
    completedAt: z.coerce.date().nullable().optional(),
  });

  const HomeIdParams = z.object({ homeId: z.string() });
  const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/tasks",
      tags: ["Tasks"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdParams },
      responses: { 200: { content: { "application/json": { schema: z.array(TaskSchema) } }, description: "OK" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const rows = await db
        .select()
        .from(schema.tasks)
        .where(eq(schema.tasks.homeId, homeId))
        .orderBy(desc(schema.tasks.createdAt));
      return c.json(serMany(rows));
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/tasks",
      tags: ["Tasks"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdParams,
        body: { content: { "application/json": { schema: CreateSchema } } },
      },
      responses: { 201: { content: { "application/json": { schema: TaskSchema } }, description: "Created" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .insert(schema.tasks)
        .values({ ...data, homeId })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/tasks/{id}",
      tags: ["Tasks"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        200: { content: { "application/json": { schema: TaskSchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .select()
        .from(schema.tasks)
        .where(and(eq(schema.tasks.id, id), eq(schema.tasks.homeId, homeId)))
        .limit(1);
      if (!row) throw notFound("Task");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "patch",
      path: "/v1/homes/{homeId}/tasks/{id}",
      tags: ["Tasks"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: UpdateSchema } } },
      },
      responses: {
        200: { content: { "application/json": { schema: TaskSchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .update(schema.tasks)
        .set(data)
        .where(and(eq(schema.tasks.id, id), eq(schema.tasks.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Task");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/tasks/{id}",
      tags: ["Tasks"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.tasks)
        .where(and(eq(schema.tasks.id, id), eq(schema.tasks.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Task");
      return c.body(null, 204);
    },
  );

  export default router;
  ```

- [ ] **Step 2: Mount in `apps/api/src/index.ts`**

  Add `import tasksRouter from "./routes/tasks";` and `app.route("/", tasksRouter);`.

- [ ] **Step 3: Typecheck + lint + commit**

  ```bash
  cd apps/api && bun typecheck && bun lint
  git add apps/api/src/routes/tasks.ts apps/api/src/index.ts
  git commit -m "feat(api): tasks CRUD routes"
  ```

---

## Task 9: Maintenance routes (items + completions)

**Files:**
- Create: `apps/api/src/routes/maintenance.ts`
- Modify: `apps/api/src/index.ts` (mount)

- [ ] **Step 1: Create `apps/api/src/routes/maintenance.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
  import { and, desc, eq } from "drizzle-orm";
  import { getDb, ser, serMany } from "../lib/db";
  import { notFound } from "../lib/errors";
  import { homeMiddleware } from "../middleware/home";
  import type { AppEnv } from "../types";

  const router = new OpenAPIHono<AppEnv>();
  router.use("/v1/homes/:homeId/maintenance", homeMiddleware);
  router.use("/v1/homes/:homeId/maintenance/*", homeMiddleware);

  const IntervalTypeEnum = z.enum(["days", "weeks", "months", "seasonal"]);
  const SeasonEnum = z.enum(["spring", "summer", "fall", "winter"]);

  const MaintenanceSchema = z
    .object({
      id: z.string(),
      homeId: z.string(),
      title: z.string(),
      description: z.string().nullable(),
      intervalType: IntervalTypeEnum,
      intervalValue: z.number().int(),
      season: SeasonEnum.nullable(),
      lastCompletedAt: z.string().nullable(),
      nextDueAt: z.string().nullable(),
      inventoryItemId: z.string().nullable(),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
    .openapi("MaintenanceItem");

  const CreateSchema = z.object({
    title: z.string().min(1).max(200),
    description: z.string().max(5000).optional(),
    intervalType: IntervalTypeEnum,
    intervalValue: z.number().int().positive(),
    season: SeasonEnum.optional(),
    nextDueAt: z.coerce.date().optional(),
    inventoryItemId: z.string().optional(),
  });
  const UpdateSchema = CreateSchema.partial().extend({
    lastCompletedAt: z.coerce.date().nullable().optional(),
  });

  const CompletionSchema = z
    .object({
      id: z.string(),
      itemId: z.string(),
      homeId: z.string(),
      completedById: z.string(),
      completedAt: z.string(),
      cost: z.number().int().nullable(),
      contractorId: z.string().nullable(),
      notes: z.string().nullable(),
    })
    .openapi("MaintenanceCompletion");

  const CreateCompletionSchema = z.object({
    completedAt: z.coerce.date().optional(),
    cost: z.number().int().min(0).optional(),
    contractorId: z.string().optional(),
    notes: z.string().max(5000).optional(),
  });

  const HomeIdParams = z.object({ homeId: z.string() });
  const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
  const CompletionParams = z.object({ homeId: z.string(), id: z.string(), cid: z.string() });

  // ─── Items ─────────────────────────────────────────────────────────────────

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/maintenance",
      tags: ["Maintenance"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdParams },
      responses: { 200: { content: { "application/json": { schema: z.array(MaintenanceSchema) } }, description: "OK" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const rows = await db
        .select()
        .from(schema.maintenanceItems)
        .where(eq(schema.maintenanceItems.homeId, homeId))
        .orderBy(desc(schema.maintenanceItems.createdAt));
      return c.json(serMany(rows));
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/maintenance",
      tags: ["Maintenance"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdParams,
        body: { content: { "application/json": { schema: CreateSchema } } },
      },
      responses: { 201: { content: { "application/json": { schema: MaintenanceSchema } }, description: "Created" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .insert(schema.maintenanceItems)
        .values({ ...data, homeId })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/maintenance/{id}",
      tags: ["Maintenance"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        200: { content: { "application/json": { schema: MaintenanceSchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .select()
        .from(schema.maintenanceItems)
        .where(and(eq(schema.maintenanceItems.id, id), eq(schema.maintenanceItems.homeId, homeId)))
        .limit(1);
      if (!row) throw notFound("Maintenance item");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "patch",
      path: "/v1/homes/{homeId}/maintenance/{id}",
      tags: ["Maintenance"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: UpdateSchema } } },
      },
      responses: {
        200: { content: { "application/json": { schema: MaintenanceSchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .update(schema.maintenanceItems)
        .set(data)
        .where(and(eq(schema.maintenanceItems.id, id), eq(schema.maintenanceItems.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Maintenance item");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/maintenance/{id}",
      tags: ["Maintenance"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.maintenanceItems)
        .where(and(eq(schema.maintenanceItems.id, id), eq(schema.maintenanceItems.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Maintenance item");
      return c.body(null, 204);
    },
  );

  // ─── Completions ───────────────────────────────────────────────────────────

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/maintenance/{id}/completions",
      tags: ["Maintenance"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: CreateCompletionSchema } } },
      },
      responses: {
        201: { content: { "application/json": { schema: CompletionSchema } }, description: "Created" },
        404: { description: "Maintenance item not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const data = c.req.valid("json");
      const userId = c.get("userId");
      const db = getDb(c.env.DB);

      // Ensure the maintenance item exists and belongs to this home.
      const [item] = await db
        .select()
        .from(schema.maintenanceItems)
        .where(and(eq(schema.maintenanceItems.id, id), eq(schema.maintenanceItems.homeId, homeId)))
        .limit(1);
      if (!item) throw notFound("Maintenance item");

      const [row] = await db
        .insert(schema.maintenanceCompletions)
        .values({ ...data, itemId: id, homeId, completedById: userId })
        .returning();
      if (!row) throw new Error("insert failed");

      // Stamp the last-completed time on the item.
      await db
        .update(schema.maintenanceItems)
        .set({ lastCompletedAt: row.completedAt })
        .where(eq(schema.maintenanceItems.id, id));

      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/maintenance/{id}/completions/{cid}",
      tags: ["Maintenance"],
      security: [{ bearerAuth: [] }],
      request: { params: CompletionParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id, cid } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.maintenanceCompletions)
        .where(
          and(
            eq(schema.maintenanceCompletions.id, cid),
            eq(schema.maintenanceCompletions.itemId, id),
            eq(schema.maintenanceCompletions.homeId, homeId),
          ),
        )
        .returning();
      if (!row) throw notFound("Completion");
      return c.body(null, 204);
    },
  );

  export default router;
  ```

- [ ] **Step 2: Mount in `apps/api/src/index.ts`**

  Add `import maintenanceRouter from "./routes/maintenance";` and `app.route("/", maintenanceRouter);`.

- [ ] **Step 3: Typecheck + lint + commit**

  ```bash
  cd apps/api && bun typecheck && bun lint
  git add apps/api/src/routes/maintenance.ts apps/api/src/index.ts
  git commit -m "feat(api): maintenance items + completions routes"
  ```

---

## Task 10: Contractors routes (contractors + contractor-links)

**Files:**
- Create: `apps/api/src/routes/contractors.ts`
- Modify: `apps/api/src/index.ts` (mount)

- [ ] **Step 1: Create `apps/api/src/routes/contractors.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
  import { and, desc, eq } from "drizzle-orm";
  import { getDb, ser, serMany } from "../lib/db";
  import { notFound } from "../lib/errors";
  import { homeMiddleware } from "../middleware/home";
  import type { AppEnv } from "../types";

  const router = new OpenAPIHono<AppEnv>();
  router.use("/v1/homes/:homeId/contractors", homeMiddleware);
  router.use("/v1/homes/:homeId/contractors/*", homeMiddleware);

  const EntityTypeEnum = z.enum(["task", "maintenance_item", "inventory_item"]);

  const ContractorSchema = z
    .object({
      id: z.string(),
      homeId: z.string(),
      name: z.string(),
      company: z.string().nullable(),
      phone: z.string().nullable(),
      email: z.string().nullable(),
      specialty: z.string().nullable(),
      notes: z.string().nullable(),
      lastServiceDate: z.string().nullable(),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
    .openapi("Contractor");

  const CreateSchema = z.object({
    name: z.string().min(1).max(200),
    company: z.string().max(200).optional(),
    phone: z.string().max(50).optional(),
    email: z.string().email().max(200).optional(),
    specialty: z.string().max(200).optional(),
    notes: z.string().max(5000).optional(),
    lastServiceDate: z.coerce.date().optional(),
  });
  const UpdateSchema = CreateSchema.partial();

  const LinkSchema = z
    .object({
      id: z.string(),
      contractorId: z.string(),
      entityType: EntityTypeEnum,
      entityId: z.string(),
      homeId: z.string(),
      createdAt: z.string(),
    })
    .openapi("ContractorLink");
  const CreateLinkSchema = z.object({
    entityType: EntityTypeEnum,
    entityId: z.string(),
  });

  const HomeIdParams = z.object({ homeId: z.string() });
  const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
  const LinkParams = z.object({ homeId: z.string(), id: z.string(), lid: z.string() });

  // ─── Contractors ───────────────────────────────────────────────────────────

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/contractors",
      tags: ["Contractors"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdParams },
      responses: { 200: { content: { "application/json": { schema: z.array(ContractorSchema) } }, description: "OK" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const rows = await db
        .select()
        .from(schema.contractors)
        .where(eq(schema.contractors.homeId, homeId))
        .orderBy(desc(schema.contractors.createdAt));
      return c.json(serMany(rows));
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/contractors",
      tags: ["Contractors"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdParams,
        body: { content: { "application/json": { schema: CreateSchema } } },
      },
      responses: { 201: { content: { "application/json": { schema: ContractorSchema } }, description: "Created" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .insert(schema.contractors)
        .values({ ...data, homeId })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/contractors/{id}",
      tags: ["Contractors"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        200: { content: { "application/json": { schema: ContractorSchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .select()
        .from(schema.contractors)
        .where(and(eq(schema.contractors.id, id), eq(schema.contractors.homeId, homeId)))
        .limit(1);
      if (!row) throw notFound("Contractor");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "patch",
      path: "/v1/homes/{homeId}/contractors/{id}",
      tags: ["Contractors"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: UpdateSchema } } },
      },
      responses: {
        200: { content: { "application/json": { schema: ContractorSchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .update(schema.contractors)
        .set(data)
        .where(and(eq(schema.contractors.id, id), eq(schema.contractors.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Contractor");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/contractors/{id}",
      tags: ["Contractors"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.contractors)
        .where(and(eq(schema.contractors.id, id), eq(schema.contractors.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Contractor");
      return c.body(null, 204);
    },
  );

  // ─── Contractor links ──────────────────────────────────────────────────────

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/contractors/{id}/links",
      tags: ["Contractors"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: CreateLinkSchema } } },
      },
      responses: {
        201: { content: { "application/json": { schema: LinkSchema } }, description: "Created" },
        404: { description: "Contractor not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const { entityType, entityId } = c.req.valid("json");
      const db = getDb(c.env.DB);

      const [contractor] = await db
        .select()
        .from(schema.contractors)
        .where(and(eq(schema.contractors.id, id), eq(schema.contractors.homeId, homeId)))
        .limit(1);
      if (!contractor) throw notFound("Contractor");

      const [row] = await db
        .insert(schema.contractorLinks)
        .values({ contractorId: id, entityType, entityId, homeId })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/contractors/{id}/links/{lid}",
      tags: ["Contractors"],
      security: [{ bearerAuth: [] }],
      request: { params: LinkParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id, lid } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.contractorLinks)
        .where(
          and(
            eq(schema.contractorLinks.id, lid),
            eq(schema.contractorLinks.contractorId, id),
            eq(schema.contractorLinks.homeId, homeId),
          ),
        )
        .returning();
      if (!row) throw notFound("Link");
      return c.body(null, 204);
    },
  );

  export default router;
  ```

- [ ] **Step 2: Mount in `apps/api/src/index.ts`**

  Add `import contractorsRouter from "./routes/contractors";` and `app.route("/", contractorsRouter);`.

- [ ] **Step 3: Typecheck + lint + commit**

  ```bash
  cd apps/api && bun typecheck && bun lint
  git add apps/api/src/routes/contractors.ts apps/api/src/index.ts
  git commit -m "feat(api): contractors + contractor-links routes"
  ```

---

## Task 11: Warranties routes

**Files:**
- Create: `apps/api/src/routes/warranties.ts`
- Modify: `apps/api/src/index.ts` (mount)

- [ ] **Step 1: Create `apps/api/src/routes/warranties.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
  import { and, asc, eq } from "drizzle-orm";
  import { getDb, ser, serMany } from "../lib/db";
  import { notFound } from "../lib/errors";
  import { homeMiddleware } from "../middleware/home";
  import type { AppEnv } from "../types";

  const router = new OpenAPIHono<AppEnv>();
  router.use("/v1/homes/:homeId/warranties", homeMiddleware);
  router.use("/v1/homes/:homeId/warranties/*", homeMiddleware);

  const WarrantySchema = z
    .object({
      id: z.string(),
      homeId: z.string(),
      inventoryItemId: z.string(),
      name: z.string(),
      provider: z.string().nullable(),
      expiresAt: z.string(),
      documentId: z.string().nullable(),
      notes: z.string().nullable(),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
    .openapi("Warranty");

  const CreateSchema = z.object({
    inventoryItemId: z.string(),
    name: z.string().min(1).max(200),
    provider: z.string().max(200).optional(),
    expiresAt: z.coerce.date(),
    documentId: z.string().optional(),
    notes: z.string().max(5000).optional(),
  });
  const UpdateSchema = z.object({
    name: z.string().min(1).max(200).optional(),
    provider: z.string().max(200).nullable().optional(),
    expiresAt: z.coerce.date().optional(),
    documentId: z.string().nullable().optional(),
    notes: z.string().max(5000).nullable().optional(),
  });

  const HomeIdParams = z.object({ homeId: z.string() });
  const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/warranties",
      tags: ["Warranties"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdParams },
      responses: { 200: { content: { "application/json": { schema: z.array(WarrantySchema) } }, description: "OK" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const rows = await db
        .select()
        .from(schema.warranties)
        .where(eq(schema.warranties.homeId, homeId))
        .orderBy(asc(schema.warranties.expiresAt));
      return c.json(serMany(rows));
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/warranties",
      tags: ["Warranties"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdParams,
        body: { content: { "application/json": { schema: CreateSchema } } },
      },
      responses: { 201: { content: { "application/json": { schema: WarrantySchema } }, description: "Created" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .insert(schema.warranties)
        .values({ ...data, homeId })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/warranties/{id}",
      tags: ["Warranties"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        200: { content: { "application/json": { schema: WarrantySchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .select()
        .from(schema.warranties)
        .where(and(eq(schema.warranties.id, id), eq(schema.warranties.homeId, homeId)))
        .limit(1);
      if (!row) throw notFound("Warranty");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "patch",
      path: "/v1/homes/{homeId}/warranties/{id}",
      tags: ["Warranties"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: UpdateSchema } } },
      },
      responses: {
        200: { content: { "application/json": { schema: WarrantySchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .update(schema.warranties)
        .set(data)
        .where(and(eq(schema.warranties.id, id), eq(schema.warranties.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Warranty");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/warranties/{id}",
      tags: ["Warranties"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.warranties)
        .where(and(eq(schema.warranties.id, id), eq(schema.warranties.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Warranty");
      return c.body(null, 204);
    },
  );

  export default router;
  ```

- [ ] **Step 2: Mount in `apps/api/src/index.ts`**

  Add `import warrantiesRouter from "./routes/warranties";` and `app.route("/", warrantiesRouter);`.

- [ ] **Step 3: Typecheck + lint + commit**

  ```bash
  cd apps/api && bun typecheck && bun lint
  git add apps/api/src/routes/warranties.ts apps/api/src/index.ts
  git commit -m "feat(api): warranties CRUD routes"
  ```

---

## Task 12: Plants routes (plants + care schedules + completions + harvests)

**Files:**
- Create: `apps/api/src/routes/plants.ts`
- Modify: `apps/api/src/index.ts` (mount)

- [ ] **Step 1: Create `apps/api/src/routes/plants.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
  import { and, desc, eq } from "drizzle-orm";
  import { getDb, ser, serMany } from "../lib/db";
  import { notFound } from "../lib/errors";
  import { homeMiddleware } from "../middleware/home";
  import type { AppEnv } from "../types";

  const router = new OpenAPIHono<AppEnv>();
  router.use("/v1/homes/:homeId/plants", homeMiddleware);
  router.use("/v1/homes/:homeId/plants/*", homeMiddleware);

  const CareTypeEnum = z.enum([
    "water",
    "fertilize",
    "prune",
    "repot",
    "mow",
    "aerate",
    "weed",
    "harvest",
    "inspect",
    "other",
  ]);
  const IntervalTypeEnum = z.enum(["days", "weeks", "months", "seasonal"]);
  const SeasonEnum = z.enum(["spring", "summer", "fall", "winter"]);
  const UnitEnum = z.enum(["lbs", "oz", "kg", "g", "count", "bunches", "other"]);

  const PlantSchema = z
    .object({
      id: z.string(),
      homeId: z.string(),
      name: z.string(),
      species: z.string().nullable(),
      type: z.string(),
      location: z.string().nullable(),
      roomId: z.string().nullable(),
      zone: z.string().nullable(),
      isEdible: z.boolean(),
      isFixture: z.boolean(),
      notes: z.string().nullable(),
      plantedAt: z.string().nullable(),
      createdAt: z.string(),
      updatedAt: z.string(),
    })
    .openapi("Plant");

  const CreatePlantSchema = z.object({
    name: z.string().min(1).max(200),
    species: z.string().max(200).optional(),
    type: z.string().min(1).max(100),
    location: z.string().max(200).optional(),
    roomId: z.string().optional(),
    zone: z.string().max(50).optional(),
    isEdible: z.boolean().optional(),
    isFixture: z.boolean().optional(),
    notes: z.string().max(5000).optional(),
    plantedAt: z.coerce.date().optional(),
  });
  const UpdatePlantSchema = CreatePlantSchema.partial();

  const CareScheduleSchema = z
    .object({
      id: z.string(),
      plantId: z.string(),
      careType: CareTypeEnum,
      intervalType: IntervalTypeEnum,
      intervalValue: z.number().int(),
      season: SeasonEnum.nullable(),
      assignedTo: z.string().nullable(),
      lastCompletedAt: z.string().nullable(),
      nextDueAt: z.string().nullable(),
      createdAt: z.string(),
    })
    .openapi("PlantCareSchedule");

  const CreateScheduleSchema = z.object({
    careType: CareTypeEnum,
    intervalType: IntervalTypeEnum,
    intervalValue: z.number().int().positive(),
    season: SeasonEnum.optional(),
    assignedTo: z.string().optional(),
    nextDueAt: z.coerce.date().optional(),
  });
  const UpdateScheduleSchema = CreateScheduleSchema.partial().extend({
    lastCompletedAt: z.coerce.date().nullable().optional(),
  });

  const CompletionSchema = z
    .object({
      id: z.string(),
      scheduleId: z.string(),
      completedById: z.string(),
      completedAt: z.string(),
      notes: z.string().nullable(),
    })
    .openapi("PlantCareCompletion");
  const CreateCompletionSchema = z.object({
    completedAt: z.coerce.date().optional(),
    notes: z.string().max(5000).optional(),
  });

  const HarvestSchema = z
    .object({
      id: z.string(),
      plantId: z.string(),
      harvestedById: z.string(),
      harvestedAt: z.string(),
      quantity: z.number().nullable(),
      unit: UnitEnum.nullable(),
      notes: z.string().nullable(),
    })
    .openapi("Harvest");
  const CreateHarvestSchema = z.object({
    harvestedAt: z.coerce.date().optional(),
    quantity: z.number().min(0).optional(),
    unit: UnitEnum.optional(),
    notes: z.string().max(5000).optional(),
  });

  const HomeIdParams = z.object({ homeId: z.string() });
  const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
  const ScheduleParams = z.object({ homeId: z.string(), id: z.string(), sid: z.string() });
  const HarvestParams = z.object({ homeId: z.string(), id: z.string(), hid: z.string() });

  // ─── Plants CRUD ───────────────────────────────────────────────────────────

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/plants",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdParams },
      responses: { 200: { content: { "application/json": { schema: z.array(PlantSchema) } }, description: "OK" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const rows = await db
        .select()
        .from(schema.plants)
        .where(eq(schema.plants.homeId, homeId))
        .orderBy(desc(schema.plants.createdAt));
      return c.json(serMany(rows));
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/plants",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdParams,
        body: { content: { "application/json": { schema: CreatePlantSchema } } },
      },
      responses: { 201: { content: { "application/json": { schema: PlantSchema } }, description: "Created" } },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .insert(schema.plants)
        .values({ ...data, homeId })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/plants/{id}",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        200: { content: { "application/json": { schema: PlantSchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .select()
        .from(schema.plants)
        .where(and(eq(schema.plants.id, id), eq(schema.plants.homeId, homeId)))
        .limit(1);
      if (!row) throw notFound("Plant");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "patch",
      path: "/v1/homes/{homeId}/plants/{id}",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: UpdatePlantSchema } } },
      },
      responses: {
        200: { content: { "application/json": { schema: PlantSchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .update(schema.plants)
        .set(data)
        .where(and(eq(schema.plants.id, id), eq(schema.plants.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Plant");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/plants/{id}",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.plants)
        .where(and(eq(schema.plants.id, id), eq(schema.plants.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Plant");
      return c.body(null, 204);
    },
  );

  // ─── Care schedules ────────────────────────────────────────────────────────

  async function ensurePlant(c: {
    env: AppEnv["Bindings"];
  }, homeId: string, plantId: string) {
    const db = getDb(c.env.DB);
    const [plant] = await db
      .select()
      .from(schema.plants)
      .where(and(eq(schema.plants.id, plantId), eq(schema.plants.homeId, homeId)))
      .limit(1);
    if (!plant) throw notFound("Plant");
  }

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/plants/{id}/care-schedules",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        200: { content: { "application/json": { schema: z.array(CareScheduleSchema) } }, description: "OK" },
        404: { description: "Plant not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      await ensurePlant(c, homeId, id);
      const db = getDb(c.env.DB);
      const rows = await db
        .select()
        .from(schema.plantCareSchedules)
        .where(eq(schema.plantCareSchedules.plantId, id));
      return c.json(serMany(rows));
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/plants/{id}/care-schedules",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: CreateScheduleSchema } } },
      },
      responses: {
        201: { content: { "application/json": { schema: CareScheduleSchema } }, description: "Created" },
        404: { description: "Plant not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      await ensurePlant(c, homeId, id);
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .insert(schema.plantCareSchedules)
        .values({ ...data, plantId: id })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "patch",
      path: "/v1/homes/{homeId}/plants/{id}/care-schedules/{sid}",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: {
        params: ScheduleParams,
        body: { content: { "application/json": { schema: UpdateScheduleSchema } } },
      },
      responses: {
        200: { content: { "application/json": { schema: CareScheduleSchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id, sid } = c.req.valid("param");
      await ensurePlant(c, homeId, id);
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .update(schema.plantCareSchedules)
        .set(data)
        .where(
          and(
            eq(schema.plantCareSchedules.id, sid),
            eq(schema.plantCareSchedules.plantId, id),
          ),
        )
        .returning();
      if (!row) throw notFound("Care schedule");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/plants/{id}/care-schedules/{sid}",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: { params: ScheduleParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id, sid } = c.req.valid("param");
      await ensurePlant(c, homeId, id);
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.plantCareSchedules)
        .where(
          and(
            eq(schema.plantCareSchedules.id, sid),
            eq(schema.plantCareSchedules.plantId, id),
          ),
        )
        .returning();
      if (!row) throw notFound("Care schedule");
      return c.body(null, 204);
    },
  );

  // ─── Care completions (sub-sub-resource) ───────────────────────────────────

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/plants/{id}/care-schedules/{sid}/completions",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: {
        params: ScheduleParams,
        body: { content: { "application/json": { schema: CreateCompletionSchema } } },
      },
      responses: {
        201: { content: { "application/json": { schema: CompletionSchema } }, description: "Created" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id, sid } = c.req.valid("param");
      await ensurePlant(c, homeId, id);
      const data = c.req.valid("json");
      const userId = c.get("userId");
      const db = getDb(c.env.DB);

      const [schedule] = await db
        .select()
        .from(schema.plantCareSchedules)
        .where(
          and(
            eq(schema.plantCareSchedules.id, sid),
            eq(schema.plantCareSchedules.plantId, id),
          ),
        )
        .limit(1);
      if (!schedule) throw notFound("Care schedule");

      const [row] = await db
        .insert(schema.plantCareCompletions)
        .values({ ...data, scheduleId: sid, completedById: userId })
        .returning();
      if (!row) throw new Error("insert failed");

      await db
        .update(schema.plantCareSchedules)
        .set({ lastCompletedAt: row.completedAt })
        .where(eq(schema.plantCareSchedules.id, sid));

      return c.json(ser(row), 201);
    },
  );

  // ─── Harvests ──────────────────────────────────────────────────────────────

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/plants/{id}/harvests",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        200: { content: { "application/json": { schema: z.array(HarvestSchema) } }, description: "OK" },
        404: { description: "Plant not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      await ensurePlant(c, homeId, id);
      const db = getDb(c.env.DB);
      const rows = await db
        .select()
        .from(schema.harvests)
        .where(eq(schema.harvests.plantId, id))
        .orderBy(desc(schema.harvests.harvestedAt));
      return c.json(serMany(rows));
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/plants/{id}/harvests",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: CreateHarvestSchema } } },
      },
      responses: {
        201: { content: { "application/json": { schema: HarvestSchema } }, description: "Created" },
        404: { description: "Plant not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      await ensurePlant(c, homeId, id);
      const data = c.req.valid("json");
      const userId = c.get("userId");
      const db = getDb(c.env.DB);
      const [row] = await db
        .insert(schema.harvests)
        .values({ ...data, plantId: id, harvestedById: userId })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/plants/{id}/harvests/{hid}",
      tags: ["Plants"],
      security: [{ bearerAuth: [] }],
      request: { params: HarvestParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id, hid } = c.req.valid("param");
      await ensurePlant(c, homeId, id);
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.harvests)
        .where(and(eq(schema.harvests.id, hid), eq(schema.harvests.plantId, id)))
        .returning();
      if (!row) throw notFound("Harvest");
      return c.body(null, 204);
    },
  );

  export default router;
  ```

- [ ] **Step 2: Mount in `apps/api/src/index.ts`**

  Add `import plantsRouter from "./routes/plants";` and `app.route("/", plantsRouter);`.

- [ ] **Step 3: Typecheck + lint + commit**

  ```bash
  cd apps/api && bun typecheck && bun lint
  git add apps/api/src/routes/plants.ts apps/api/src/index.ts
  git commit -m "feat(api): plants, care schedules, completions, harvests routes"
  ```

---

## Task 13: R2 helper + Documents routes (documents + document-links)

**Files:**
- Create: `apps/api/src/lib/r2.ts`
- Create: `apps/api/src/routes/documents.ts`
- Modify: `apps/api/src/index.ts` (mount)

- [ ] **Step 1: Create `apps/api/src/lib/r2.ts`**

  ```typescript
  /**
   * R2 object key layout: homes/{homeId}/docs/{documentId}/{filename}
   * The filename segment is preserved so signed URLs (if added later) surface
   * the original filename on download.
   */
  export function buildStorageKey(homeId: string, documentId: string, filename: string): string {
    const safeName = filename.replace(/[^\w.\-]/g, "_");
    return `homes/${homeId}/docs/${documentId}/${safeName}`;
  }

  export async function uploadToR2(
    bucket: R2Bucket,
    key: string,
    body: ReadableStream | ArrayBuffer | Blob,
    contentType: string,
  ): Promise<void> {
    await bucket.put(key, body, { httpMetadata: { contentType } });
  }

  export async function streamFromR2(
    bucket: R2Bucket,
    key: string,
  ): Promise<{ body: ReadableStream; contentType: string; size: number } | null> {
    const obj = await bucket.get(key);
    if (!obj) return null;
    return {
      body: obj.body,
      contentType: obj.httpMetadata?.contentType ?? "application/octet-stream",
      size: obj.size,
    };
  }

  export async function deleteFromR2(bucket: R2Bucket, key: string): Promise<void> {
    await bucket.delete(key);
  }
  ```

- [ ] **Step 2: Create `apps/api/src/routes/documents.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
  import { and, desc, eq } from "drizzle-orm";
  import { getDb, ser, serMany } from "../lib/db";
  import { ApiError, notFound } from "../lib/errors";
  import { buildStorageKey, deleteFromR2, streamFromR2, uploadToR2 } from "../lib/r2";
  import { homeMiddleware } from "../middleware/home";
  import type { AppEnv } from "../types";

  const router = new OpenAPIHono<AppEnv>();
  router.use("/v1/homes/:homeId/documents", homeMiddleware);
  router.use("/v1/homes/:homeId/documents/*", homeMiddleware);

  const CategoryEnum = z.enum([
    "warranty",
    "manual",
    "lease",
    "insurance",
    "receipt",
    "inspection",
    "permit",
    "other",
  ]);
  const LinkEntityEnum = z.enum(["task", "maintenance_item", "contractor", "plant", "inventory_item"]);

  const DocumentSchema = z
    .object({
      id: z.string(),
      homeId: z.string(),
      uploadedById: z.string(),
      name: z.string(),
      size: z.number().int(),
      mimeType: z.string(),
      storageKey: z.string(),
      category: CategoryEnum.nullable(),
      createdAt: z.string(),
    })
    .openapi("Document");

  const UpdateDocumentSchema = z.object({
    category: CategoryEnum.nullable().optional(),
    name: z.string().min(1).max(500).optional(),
  });

  const DocumentLinkSchema = z
    .object({
      id: z.string(),
      documentId: z.string(),
      entityType: LinkEntityEnum,
      entityId: z.string(),
      homeId: z.string(),
      createdAt: z.string(),
    })
    .openapi("DocumentLink");
  const CreateLinkSchema = z.object({
    entityType: LinkEntityEnum,
    entityId: z.string(),
  });

  const HomeIdParams = z.object({ homeId: z.string() });
  const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
  const LinkParams = z.object({ homeId: z.string(), id: z.string(), lid: z.string() });

  const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

  // ─── Documents ─────────────────────────────────────────────────────────────

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/documents",
      tags: ["Documents"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdParams },
      responses: {
        200: { content: { "application/json": { schema: z.array(DocumentSchema) } }, description: "OK" },
      },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const rows = await db
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.homeId, homeId))
        .orderBy(desc(schema.documents.createdAt));
      return c.json(serMany(rows));
    },
  );

  // Upload is multipart/form-data — can't be fully described via createRoute body
  // schemas, so this one route uses a plain handler. It's still advertised in the
  // OpenAPI spec through a manual route registration below.
  router.post("/v1/homes/:homeId/documents", async (c) => {
    const homeId = c.req.param("homeId");
    if (!homeId) throw new ApiError(422, "VALIDATION_ERROR", "Missing homeId");
    const userId = c.get("userId");

    const form = await c.req.formData();
    const file = form.get("file");
    const categoryRaw = form.get("category");

    if (!(file instanceof File)) {
      throw new ApiError(422, "VALIDATION_ERROR", "Missing 'file' field");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new ApiError(422, "VALIDATION_ERROR", `File exceeds ${MAX_UPLOAD_BYTES} bytes`);
    }

    const category = typeof categoryRaw === "string"
      ? CategoryEnum.optional().parse(categoryRaw || undefined)
      : undefined;

    const db = getDb(c.env.DB);

    // Generate the document ID up front so we can build the storage key.
    const id = crypto.randomUUID();
    const storageKey = buildStorageKey(homeId, id, file.name);

    await uploadToR2(c.env.FILES, storageKey, file.stream(), file.type || "application/octet-stream");

    const [row] = await db
      .insert(schema.documents)
      .values({
        id,
        homeId,
        uploadedById: userId,
        name: file.name,
        size: file.size,
        mimeType: file.type || "application/octet-stream",
        storageKey,
        category: category ?? null,
      })
      .returning();

    if (!row) {
      // R2 write already succeeded — attempt to roll it back
      await deleteFromR2(c.env.FILES, storageKey).catch(() => {});
      throw new Error("insert failed");
    }

    return c.json(ser(row), 201);
  });

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/documents/{id}",
      tags: ["Documents"],
      summary: "Stream the document file from R2",
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        200: { description: "File stream" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [doc] = await db
        .select()
        .from(schema.documents)
        .where(and(eq(schema.documents.id, id), eq(schema.documents.homeId, homeId)))
        .limit(1);
      if (!doc) throw notFound("Document");

      const streamed = await streamFromR2(c.env.FILES, doc.storageKey);
      if (!streamed) throw notFound("File");

      return new Response(streamed.body, {
        headers: {
          "Content-Type": streamed.contentType,
          "Content-Length": streamed.size.toString(),
          "Content-Disposition": `inline; filename="${doc.name.replace(/"/g, "")}"`,
          "Cache-Control": "private, max-age=300",
        },
      });
    },
  );

  router.openapi(
    createRoute({
      method: "patch",
      path: "/v1/homes/{homeId}/documents/{id}",
      tags: ["Documents"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: UpdateDocumentSchema } } },
      },
      responses: {
        200: { content: { "application/json": { schema: DocumentSchema } }, description: "OK" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const data = c.req.valid("json");
      const db = getDb(c.env.DB);
      const [row] = await db
        .update(schema.documents)
        .set(data)
        .where(and(eq(schema.documents.id, id), eq(schema.documents.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Document");
      return c.json(ser(row));
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/documents/{id}",
      tags: ["Documents"],
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.documents)
        .where(and(eq(schema.documents.id, id), eq(schema.documents.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Document");
      await deleteFromR2(c.env.FILES, row.storageKey).catch((err) => {
        console.error(`[api] R2 delete failed for ${row.storageKey}:`, err);
      });
      return c.body(null, 204);
    },
  );

  // ─── Document links ────────────────────────────────────────────────────────

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/documents/{id}/links",
      tags: ["Documents"],
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdWithIdParams,
        body: { content: { "application/json": { schema: CreateLinkSchema } } },
      },
      responses: {
        201: { content: { "application/json": { schema: DocumentLinkSchema } }, description: "Created" },
        404: { description: "Document not found" },
      },
    }),
    async (c) => {
      const { homeId, id } = c.req.valid("param");
      const { entityType, entityId } = c.req.valid("json");
      const db = getDb(c.env.DB);

      const [doc] = await db
        .select()
        .from(schema.documents)
        .where(and(eq(schema.documents.id, id), eq(schema.documents.homeId, homeId)))
        .limit(1);
      if (!doc) throw notFound("Document");

      const [row] = await db
        .insert(schema.documentLinks)
        .values({ documentId: id, entityType, entityId, homeId })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/documents/{id}/links/{lid}",
      tags: ["Documents"],
      security: [{ bearerAuth: [] }],
      request: { params: LinkParams },
      responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
    }),
    async (c) => {
      const { homeId, id, lid } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .delete(schema.documentLinks)
        .where(
          and(
            eq(schema.documentLinks.id, lid),
            eq(schema.documentLinks.documentId, id),
            eq(schema.documentLinks.homeId, homeId),
          ),
        )
        .returning();
      if (!row) throw notFound("Link");
      return c.body(null, 204);
    },
  );

  export default router;
  ```

  > **Note:** The upload route uses Hono's standard `.post()` instead of `.openapi()` because `@hono/zod-openapi` can't type `multipart/form-data` request bodies through Zod. This means the upload route is reachable and functional but absent from the Scalar UI. If that matters, add a `createRoute` with `body.content["multipart/form-data"]` using `z.object({ file: z.any() })` and register it purely for documentation.

- [ ] **Step 3: Mount in `apps/api/src/index.ts`**

  Add `import documentsRouter from "./routes/documents";` and `app.route("/", documentsRouter);`.

- [ ] **Step 4: Typecheck + lint + commit**

  ```bash
  cd apps/api && bun typecheck && bun lint
  git add apps/api/src/lib/r2.ts apps/api/src/routes/documents.ts apps/api/src/index.ts
  git commit -m "feat(api): documents + document-links routes with R2 upload"
  ```

---

## Task 14: Invites routes

**Files:**
- Create: `apps/api/src/routes/invites.ts`
- Modify: `apps/api/src/index.ts` (mount)

- [ ] **Step 1: Create `apps/api/src/routes/invites.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
  import { and, eq } from "drizzle-orm";
  import { getDb, ser, serMany } from "../lib/db";
  import { ApiError, notFound } from "../lib/errors";
  import { homeMiddleware, requireOwner } from "../middleware/home";
  import type { AppEnv } from "../types";

  const router = new OpenAPIHono<AppEnv>();
  router.use("/v1/homes/:homeId/invites", homeMiddleware);
  router.use("/v1/homes/:homeId/invites/*", homeMiddleware);

  const RoleEnum = z.enum(["owner", "member", "guest"]);
  const StatusEnum = z.enum(["pending", "accepted", "expired", "revoked"]);

  const InviteSchema = z
    .object({
      id: z.string(),
      homeId: z.string(),
      invitedByUserId: z.string(),
      email: z.string(),
      role: RoleEnum,
      status: StatusEnum,
      expiresAt: z.string(),
      createdAt: z.string(),
    })
    .openapi("HomeInvite");

  const CreateInviteSchema = z.object({
    email: z.string().email(),
    role: RoleEnum.optional(),
  });

  const AcceptInviteSchema = z.object({
    token: z.string(),
  });

  const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

  const HomeIdParams = z.object({ homeId: z.string() });
  const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/invites",
      tags: ["Invites"],
      summary: "List pending invites (owner only)",
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdParams },
      responses: {
        200: { content: { "application/json": { schema: z.array(InviteSchema) } }, description: "OK" },
        403: { description: "Forbidden" },
      },
    }),
    async (c) => {
      requireOwner(c.get("userRole"));
      const { homeId } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const rows = await db
        .select({
          id: schema.homeInvites.id,
          homeId: schema.homeInvites.homeId,
          invitedByUserId: schema.homeInvites.invitedByUserId,
          email: schema.homeInvites.email,
          role: schema.homeInvites.role,
          status: schema.homeInvites.status,
          expiresAt: schema.homeInvites.expiresAt,
          createdAt: schema.homeInvites.createdAt,
        })
        .from(schema.homeInvites)
        .where(
          and(eq(schema.homeInvites.homeId, homeId), eq(schema.homeInvites.status, "pending")),
        );
      return c.json(serMany(rows));
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/invites",
      tags: ["Invites"],
      summary: "Create an invite (owner only)",
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdParams,
        body: { content: { "application/json": { schema: CreateInviteSchema } } },
      },
      responses: {
        201: { content: { "application/json": { schema: InviteSchema } }, description: "Created" },
        403: { description: "Forbidden" },
      },
    }),
    async (c) => {
      requireOwner(c.get("userRole"));
      const { homeId } = c.req.valid("param");
      const { email, role } = c.req.valid("json");
      const userId = c.get("userId");
      const db = getDb(c.env.DB);

      const token = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
      const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

      const [row] = await db
        .insert(schema.homeInvites)
        .values({
          homeId,
          invitedByUserId: userId,
          email,
          token,
          role: role ?? "member",
          expiresAt,
        })
        .returning();
      if (!row) throw new Error("insert failed");

      // Strip the raw token from the response — callers get the invite record;
      // the token is delivered separately (email, copyable link in UI).
      const { token: _t, ...rest } = row;
      return c.json(ser(rest), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/invites/accept",
      tags: ["Invites"],
      summary: "Accept an invite by token (any authenticated user)",
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdParams,
        body: { content: { "application/json": { schema: AcceptInviteSchema } } },
      },
      responses: {
        200: {
          content: { "application/json": { schema: z.object({ homeId: z.string(), role: RoleEnum }) } },
          description: "Accepted",
        },
        404: { description: "Invite not found or already used" },
        410: { description: "Expired or revoked" },
      },
    }),
    async (c) => {
      const { homeId } = c.req.valid("param");
      const { token } = c.req.valid("json");
      const userId = c.get("userId");
      const db = getDb(c.env.DB);

      const [invite] = await db
        .select()
        .from(schema.homeInvites)
        .where(and(eq(schema.homeInvites.homeId, homeId), eq(schema.homeInvites.token, token)))
        .limit(1);

      if (!invite || invite.status !== "pending") throw notFound("Invite");
      if (invite.expiresAt < new Date()) {
        throw new ApiError(410, "GONE", "Invite expired");
      }

      // Upsert membership: if already a member, this is a no-op.
      const [existing] = await db
        .select()
        .from(schema.homeMembers)
        .where(
          and(eq(schema.homeMembers.homeId, homeId), eq(schema.homeMembers.userId, userId)),
        )
        .limit(1);

      if (!existing) {
        await db
          .insert(schema.homeMembers)
          .values({ homeId, userId, role: invite.role });
      }

      await db
        .update(schema.homeInvites)
        .set({ status: "accepted" })
        .where(eq(schema.homeInvites.id, invite.id));

      return c.json({ homeId, role: invite.role });
    },
  );

  router.openapi(
    createRoute({
      method: "delete",
      path: "/v1/homes/{homeId}/invites/{id}",
      tags: ["Invites"],
      summary: "Revoke a pending invite (owner only)",
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        204: { description: "Revoked" },
        403: { description: "Forbidden" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      requireOwner(c.get("userRole"));
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .update(schema.homeInvites)
        .set({ status: "revoked" })
        .where(and(eq(schema.homeInvites.id, id), eq(schema.homeInvites.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Invite");
      return c.body(null, 204);
    },
  );

  export default router;
  ```

- [ ] **Step 2: Mount in `apps/api/src/index.ts`**

  Add `import invitesRouter from "./routes/invites";` and `app.route("/", invitesRouter);`.

- [ ] **Step 3: Typecheck + lint + commit**

  ```bash
  cd apps/api && bun typecheck && bun lint
  git add apps/api/src/routes/invites.ts apps/api/src/index.ts
  git commit -m "feat(api): invites routes"
  ```

---

## Task 15: Report links routes (owner-managed + public report)

**Files:**
- Create: `apps/api/src/routes/report-links.ts`
- Modify: `apps/api/src/index.ts` (mount)

- [ ] **Step 1: Create `apps/api/src/routes/report-links.ts`**

  ```typescript
  import * as schema from "@honeydew/db";
  import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
  import { and, eq, gt, isNull } from "drizzle-orm";
  import { getDb, ser, serMany } from "../lib/db";
  import { ApiError, notFound } from "../lib/errors";
  import { homeMiddleware, requireOwner } from "../middleware/home";
  import type { AppEnv } from "../types";

  const router = new OpenAPIHono<AppEnv>();
  router.use("/v1/homes/:homeId/report-links", homeMiddleware);
  router.use("/v1/homes/:homeId/report-links/*", homeMiddleware);
  // /v1/report/:token is NOT behind homeMiddleware — it's public.

  const ReportLinkSchema = z
    .object({
      id: z.string(),
      homeId: z.string(),
      createdByUserId: z.string(),
      token: z.string(),
      expiresAt: z.string(),
      revokedAt: z.string().nullable(),
      createdAt: z.string(),
    })
    .openapi("ReportLink");

  const CreateReportLinkSchema = z.object({
    expiresInDays: z.number().int().min(1).max(365).optional(),
  });

  const DEFAULT_EXPIRY_DAYS = 30;

  const HomeIdParams = z.object({ homeId: z.string() });
  const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
  const TokenParams = z.object({ token: z.string() });

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/homes/{homeId}/report-links",
      tags: ["Report Links"],
      summary: "List active report links (owner only)",
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdParams },
      responses: {
        200: { content: { "application/json": { schema: z.array(ReportLinkSchema) } }, description: "OK" },
        403: { description: "Forbidden" },
      },
    }),
    async (c) => {
      requireOwner(c.get("userRole"));
      const { homeId } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const now = new Date();
      const rows = await db
        .select()
        .from(schema.homeReportLinks)
        .where(
          and(
            eq(schema.homeReportLinks.homeId, homeId),
            isNull(schema.homeReportLinks.revokedAt),
            gt(schema.homeReportLinks.expiresAt, now),
          ),
        )
        .orderBy(schema.homeReportLinks.createdAt);
      return c.json(serMany(rows));
    },
  );

  router.openapi(
    createRoute({
      method: "post",
      path: "/v1/homes/{homeId}/report-links",
      tags: ["Report Links"],
      summary: "Create a report link (owner only)",
      security: [{ bearerAuth: [] }],
      request: {
        params: HomeIdParams,
        body: { content: { "application/json": { schema: CreateReportLinkSchema } } },
      },
      responses: {
        201: { content: { "application/json": { schema: ReportLinkSchema } }, description: "Created" },
        403: { description: "Forbidden" },
      },
    }),
    async (c) => {
      requireOwner(c.get("userRole"));
      const { homeId } = c.req.valid("param");
      const body = c.req.valid("json");
      const userId = c.get("userId");
      const db = getDb(c.env.DB);

      const ttlDays = body.expiresInDays ?? DEFAULT_EXPIRY_DAYS;
      const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
      const token = crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");

      const [row] = await db
        .insert(schema.homeReportLinks)
        .values({ homeId, createdByUserId: userId, token, expiresAt })
        .returning();
      if (!row) throw new Error("insert failed");
      return c.json(ser(row), 201);
    },
  );

  router.openapi(
    createRoute({
      method: "patch",
      path: "/v1/homes/{homeId}/report-links/{id}",
      tags: ["Report Links"],
      summary: "Revoke a report link (owner only)",
      security: [{ bearerAuth: [] }],
      request: { params: HomeIdWithIdParams },
      responses: {
        200: { content: { "application/json": { schema: ReportLinkSchema } }, description: "Revoked" },
        403: { description: "Forbidden" },
        404: { description: "Not found" },
      },
    }),
    async (c) => {
      requireOwner(c.get("userRole"));
      const { homeId, id } = c.req.valid("param");
      const db = getDb(c.env.DB);
      const [row] = await db
        .update(schema.homeReportLinks)
        .set({ revokedAt: new Date() })
        .where(and(eq(schema.homeReportLinks.id, id), eq(schema.homeReportLinks.homeId, homeId)))
        .returning();
      if (!row) throw notFound("Report link");
      return c.json(ser(row));
    },
  );

  // ─── Public read-only report ───────────────────────────────────────────────

  const ReportResponseSchema = z.object({
    home: z.record(z.unknown()).nullable(),
    rooms: z.array(z.record(z.unknown())),
    inventory: z.array(z.record(z.unknown())),
    warranties: z.array(z.record(z.unknown())),
    maintenance: z.array(z.record(z.unknown())),
    completions: z.array(z.record(z.unknown())),
    contractors: z.array(z.record(z.unknown())),
    documents: z.array(z.record(z.unknown())),
    plants: z.array(z.record(z.unknown())),
    reportLink: z.object({ createdAt: z.string(), expiresAt: z.string() }),
  });

  router.openapi(
    createRoute({
      method: "get",
      path: "/v1/report/{token}",
      tags: ["Report Links"],
      summary: "Public read-only home report (no auth)",
      request: { params: TokenParams },
      responses: {
        200: { content: { "application/json": { schema: ReportResponseSchema } }, description: "OK" },
        404: { description: "Not found" },
        410: { description: "Expired or revoked" },
      },
    }),
    async (c) => {
      const { token } = c.req.valid("param");
      const db = getDb(c.env.DB);

      const [link] = await db
        .select()
        .from(schema.homeReportLinks)
        .where(eq(schema.homeReportLinks.token, token))
        .limit(1);

      if (!link) throw notFound("Report");
      if (link.revokedAt) throw new ApiError(410, "GONE", "Report link revoked");
      if (link.expiresAt < new Date()) throw new ApiError(410, "GONE", "Report link expired");

      const homeId = link.homeId;

      const [
        homeRows,
        roomRows,
        inventoryRows,
        warrantyRows,
        maintenanceRows,
        completionRows,
        contractorRows,
        documentRows,
        plantRows,
      ] = await Promise.all([
        db.select().from(schema.homes).where(eq(schema.homes.id, homeId)).limit(1),
        db
          .select()
          .from(schema.rooms)
          .where(eq(schema.rooms.homeId, homeId))
          .orderBy(schema.rooms.sortOrder),
        db.select().from(schema.inventoryItems).where(eq(schema.inventoryItems.homeId, homeId)),
        db.select().from(schema.warranties).where(eq(schema.warranties.homeId, homeId)),
        db.select().from(schema.maintenanceItems).where(eq(schema.maintenanceItems.homeId, homeId)),
        db
          .select({
            id: schema.maintenanceCompletions.id,
            itemId: schema.maintenanceCompletions.itemId,
            completedAt: schema.maintenanceCompletions.completedAt,
            notes: schema.maintenanceCompletions.notes,
            contractorId: schema.maintenanceCompletions.contractorId,
          })
          .from(schema.maintenanceCompletions)
          .where(eq(schema.maintenanceCompletions.homeId, homeId)),
        db.select().from(schema.contractors).where(eq(schema.contractors.homeId, homeId)),
        db.select().from(schema.documents).where(eq(schema.documents.homeId, homeId)),
        db
          .select()
          .from(schema.plants)
          .where(and(eq(schema.plants.homeId, homeId), eq(schema.plants.isFixture, true))),
      ]);

      return c.json({
        home: homeRows[0] ? ser(homeRows[0]) : null,
        rooms: serMany(roomRows),
        inventory: serMany(inventoryRows),
        warranties: serMany(warrantyRows),
        maintenance: serMany(maintenanceRows),
        completions: serMany(completionRows),
        contractors: serMany(contractorRows),
        documents: serMany(documentRows),
        plants: serMany(plantRows),
        reportLink: {
          createdAt: link.createdAt.toISOString(),
          expiresAt: link.expiresAt.toISOString(),
        },
      });
    },
  );

  export default router;
  ```

- [ ] **Step 2: Mount in `apps/api/src/index.ts`**

  Add `import reportLinksRouter from "./routes/report-links";` and `app.route("/", reportLinksRouter);`.

- [ ] **Step 3: Typecheck + lint + commit**

  ```bash
  cd apps/api && bun typecheck && bun lint
  git add apps/api/src/routes/report-links.ts apps/api/src/index.ts
  git commit -m "feat(api): report-links and public report routes"
  ```

---

## Task 16: Rate limiting middleware

**Files:**
- Create: `apps/api/src/lib/rate-limit.ts`
- Modify: `apps/api/src/index.ts` (wire up)

- [ ] **Step 1: Create `apps/api/src/lib/rate-limit.ts`**

  ```typescript
  import { createMiddleware } from "hono/factory";
  import { ApiError } from "./errors";
  import type { AppEnv } from "../types";

  /**
   * Apply the Cloudflare native RateLimit binding.
   *
   * Keying:
   * - Authenticated routes key by `userId` (set by authMiddleware)
   * - Public routes key by client IP (CF-Connecting-IP header)
   *
   * On breach, throws an ApiError with 429; Cloudflare's binding doesn't
   * expose a Retry-After value, so we advertise a flat 60s (matches the
   * binding's configured period in wrangler.jsonc).
   */
  export const rateLimitMiddleware = createMiddleware<AppEnv>(async (c, next) => {
    const userId = c.get("userId");
    const key =
      userId ??
      c.req.header("CF-Connecting-IP") ??
      c.req.header("X-Forwarded-For") ??
      "anonymous";

    const result = await c.env.RATE_LIMITER.limit({ key });
    if (!result.success) {
      c.header("Retry-After", "60");
      throw new ApiError(429, "RATE_LIMITED", "Too many requests");
    }

    return next();
  });
  ```

- [ ] **Step 2: Wire into `apps/api/src/index.ts`**

  Add the import alongside the other middleware import:

  ```typescript
  import { rateLimitMiddleware } from "./lib/rate-limit";
  ```

  Add this `app.use()` line directly BELOW the existing `app.use("/v1/*", authMiddleware);` line (rate limit runs after auth so we can key by `userId` when present):

  ```typescript
  app.use("/v1/*", rateLimitMiddleware);
  ```

- [ ] **Step 3: Typecheck + lint + commit**

  ```bash
  cd apps/api && bun typecheck && bun lint
  git add apps/api/src/lib/rate-limit.ts apps/api/src/index.ts
  git commit -m "feat(api): rate limiting middleware"
  ```

---

## Task 17: Final verification (types, lint, local smoke test)

**Files:** none

- [ ] **Step 1: Full typecheck**

  ```bash
  cd /Users/mmcnees/Developer/honeydew && bun run typecheck
  ```

  Expected: no errors across all packages.

- [ ] **Step 2: Full lint**

  ```bash
  cd /Users/mmcnees/Developer/honeydew && bun run lint
  ```

  Expected: no errors. If Biome complains about formatting, run `bun check:fix`.

- [ ] **Step 3: Local dev server boots**

  ```bash
  cd /Users/mmcnees/Developer/honeydew/apps/api && bun dev
  ```

  Expected: Wrangler prints `Ready on http://localhost:8787`. Curl the health check:

  ```bash
  curl http://localhost:8787/
  ```

  Expected: `{"service":"honeydew-api","status":"ok"}`

  Visit `http://localhost:8787/docs` in a browser — Scalar UI should render with every resource group (Homes, Rooms, Inventory, Tasks, Maintenance, Contractors, Warranties, Plants, Documents, Invites, Report Links) visible.

  Curl the OpenAPI JSON:

  ```bash
  curl -s http://localhost:8787/openapi.json | head -80
  ```

  Expected: valid OpenAPI 3.1 JSON with paths for all resources.

  Curl an authenticated route without auth — expect 401:

  ```bash
  curl -i http://localhost:8787/v1/homes
  ```

  Expected: `HTTP/1.1 401 Unauthorized` with body `{"error":{"code":"UNAUTHORIZED","message":"Unauthorized"}}`.

  Stop the dev server (Ctrl+C).

- [ ] **Step 4: No commit needed**

  This task is pure verification; any formatting fixes should already be committed under their originating task.

---

## Task 18: Deploy to production

> **Gate:** Do NOT run this task until either (a) Plan 2 is ready to deploy immediately after, or (b) the user has explicitly authorized taking `sync.honeydewdone.app` offline. This deploy replaces the sync-engine worker.

**Files:** none

- [ ] **Step 1: Deploy the new API worker**

  ```bash
  cd /Users/mmcnees/Developer/honeydew/apps/api && bun deploy
  ```

  Expected output:

  ```
  ✨ Deployed honeydew-api triggers (0.00 sec)
    https://api.honeydewdone.app
  ```

  The old `honeydew-sync` worker still exists in Cloudflare at this point — deploying the renamed worker creates a new Worker with a new name. The `sync.honeydewdone.app` custom domain is still bound to `honeydew-sync`.

- [ ] **Step 2: Verify the deployment responds**

  ```bash
  curl https://api.honeydewdone.app/
  ```

  Expected: `{"service":"honeydew-api","status":"ok"}`.

  ```bash
  curl https://api.honeydewdone.app/openapi.json | head -20
  ```

  Expected: OpenAPI JSON begins with `{"openapi":"3.1.0","info":{"title":"Honeydew API"...`.

  Visit `https://api.honeydewdone.app/docs` — Scalar UI renders.

- [ ] **Step 3: Verify auth end-to-end**

  Using an existing test account, obtain a session token from the browser (DevTools → Application → Cookies → `honeydew.session_token`), then:

  ```bash
  curl -i https://api.honeydewdone.app/v1/homes -H "Authorization: Bearer <token>"
  ```

  Expected: `HTTP/1.1 200 OK` and a JSON array of homes the test user belongs to.

- [ ] **Step 4: Delete the old sync worker (after Plan 2 ships)**

  > This step ONLY runs after Plan 2 (web app migration) has been deployed and the web app no longer talks to `sync.honeydewdone.app`.

  In the Cloudflare dashboard (or via MCP), delete the `honeydew-sync` Worker. This also frees the `sync.honeydewdone.app` custom domain if you want to remove the DNS record.

- [ ] **Step 5: No commit needed**

  Production state is now aligned with committed code.

---

## Notes on the deleted sync engine

The prior `HomeSyncDO` Durable Object and its KV storage contain stale, duplicate copies of rows already written to D1 (the D1 sync fix in commit `9a9f064` guaranteed that every accepted mutation also reached D1). When the sync worker is deleted, the DO storage goes with it. No data migration is required.

The `packages/sync-client` package, `apps/web/src/lib/db/`, and all Next.js API routes under `apps/web/src/app/api/` remain in place through Plan 1 — they are removed in Plan 2.
