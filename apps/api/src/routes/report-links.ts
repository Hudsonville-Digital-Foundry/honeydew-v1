import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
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
  expiresInDays: z
    .number()
    .int()
    .min(1)
    .max(365)
    .nullish()
    .transform((v) => v ?? undefined),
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
      200: {
        content: { "application/json": { schema: z.array(ReportLinkSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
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
      201: {
        content: { "application/json": { schema: ReportLinkSchema } },
        description: "Created",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      422: { description: "Validation error" },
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
      200: {
        content: { "application/json": { schema: ReportLinkSchema } },
        description: "Revoked",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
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
  documentLinks: z.array(z.record(z.unknown())),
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
      200: {
        content: { "application/json": { schema: ReportResponseSchema } },
        description: "OK",
      },
      404: { description: "Not found" },
      410: { description: "Expired or revoked" },
    },
  }),
  async (c) => {
    const { token } = c.req.valid("param");

    // Per-token rate limit (10/60s — Workers Rate Limiter only accepts a
    // 10s or 60s period). Genuine readers won't refresh more than 10x/min;
    // scrapers get blocked. If we ever want hourly caps, we can switch to a
    // KV-backed counter.
    const rl = await c.env.REPORT_LIMITER.limit({ key: `report:${token}` });
    if (!rl.success) {
      c.header("Retry-After", "60");
      throw new ApiError(429, "RATE_LIMITED", "Too many requests");
    }

    const db = getDb(c.env.DB);

    const [link] = await db
      .select()
      .from(schema.homeReportLinks)
      .where(eq(schema.homeReportLinks.token, token))
      .limit(1);

    if (!link) throw notFound("Report");
    if (link.revokedAt) throw new ApiError(410, "GONE", "Report link revoked");
    if (link.expiresAt < new Date()) throw new ApiError(410, "GONE", "Report link expired");

    // Cache at the edge so repeat fetches don't hit D1. The token is opaque
    // and unguessable, so cache by URL is safe.
    c.header("Cache-Control", "s-maxage=60, stale-while-revalidate=300");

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
      documentLinkRows,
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
      db.select().from(schema.documentLinks).where(eq(schema.documentLinks.homeId, homeId)),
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
      documentLinks: serMany(documentLinkRows),
      plants: serMany(plantRows),
      reportLink: {
        createdAt: link.createdAt.toISOString(),
        expiresAt: link.expiresAt.toISOString(),
      },
    });
  },
);

export default router;
