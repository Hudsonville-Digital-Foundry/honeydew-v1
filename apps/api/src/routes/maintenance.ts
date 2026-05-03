import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, desc, eq } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { notFound } from "../lib/errors";
import { notifyMemberActivity } from "../lib/notify";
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
    category: z.string().nullable(),
    assignedTo: z.string().nullable(),
    contractorId: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("MaintenanceItem");

const CreateSchema = z.object({
  title: z.string().min(1).max(200),
  description: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  intervalType: IntervalTypeEnum,
  intervalValue: z.number().int().positive(),
  season: SeasonEnum.nullish().transform((v) => v ?? undefined),
  nextDueAt: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
  inventoryItemId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  category: z
    .string()
    .max(100)
    .nullish()
    .transform((v) => v ?? undefined),
  assignedTo: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  contractorId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateSchema = CreateSchema.partial().extend({
  lastCompletedAt: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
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
    redactedFinancials: z.boolean().optional(),
  })
  .openapi("MaintenanceCompletion");

const CreateCompletionSchema = z.object({
  completedAt: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
  cost: z
    .number()
    .int()
    .min(0)
    .nullish()
    .transform((v) => v ?? undefined),
  contractorId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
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
    responses: {
      200: {
        content: { "application/json": { schema: z.array(MaintenanceSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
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
    responses: {
      201: {
        content: { "application/json": { schema: MaintenanceSchema } },
        description: "Created",
      },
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
    path: "/v1/homes/{homeId}/maintenance/completions",
    tags: ["Maintenance"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(CompletionSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const rows = await db
      .select()
      .from(schema.maintenanceCompletions)
      .where(eq(schema.maintenanceCompletions.homeId, homeId))
      .orderBy(desc(schema.maintenanceCompletions.completedAt));
    // Strip the cost field for guests — completions are visible to them
    // (so they know what's been done and when), but the dollar amount is
    // owner-private. The schema column allows null, so the scrubbed shape
    // is API-compatible. The `redactedFinancials` flag lets the UI
    // distinguish "no cost recorded" from "redacted for guests"
    // (DVFLW-325).
    const isGuest = c.get("userRole") === "guest";
    if (isGuest) {
      const scrubbed = rows.map((r) => ({ ...r, cost: null }));
      return c.json(serMany(scrubbed).map((r) => ({ ...r, redactedFinancials: true as const })));
    }
    return c.json(serMany(rows));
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
      201: {
        content: { "application/json": { schema: CompletionSchema } },
        description: "Created",
      },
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

    c.executionCtx.waitUntil(
      notifyMemberActivity(c.env, {
        actorUserId: userId,
        homeId,
        title: `Maintenance done: ${item.title}`,
        link: `/maintenance/${item.id}`,
      }),
    );

    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/maintenance/{id}/completions/{cid}",
    tags: ["Maintenance"],
    security: [{ bearerAuth: [] }],
    request: {
      params: CompletionParams,
      body: { content: { "application/json": { schema: CreateCompletionSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: CompletionSchema } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id, cid } = c.req.valid("param");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .update(schema.maintenanceCompletions)
      .set(data)
      .where(
        and(
          eq(schema.maintenanceCompletions.id, cid),
          eq(schema.maintenanceCompletions.itemId, id),
          eq(schema.maintenanceCompletions.homeId, homeId),
        ),
      )
      .returning();
    if (!row) throw notFound("Completion");
    return c.json(ser(row));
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
