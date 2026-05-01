import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { notFound } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/cabinets", homeMiddleware);
router.use("/v1/homes/:homeId/cabinets/*", homeMiddleware);

const CableTypeEnum = z.enum([
  "cat5e",
  "cat6",
  "cat6a",
  "cat7",
  "rg6",
  "rg11",
  "fiber_multimode",
  "fiber_singlemode",
  "speaker_wire",
  "hdmi",
  "other",
]);

const CabinetSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    name: z.string(),
    roomId: z.string().nullable(),
    location: z.string().nullable(),
    notes: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("LvCabinet");

const CreateCabinetSchema = z.object({
  name: z.string().min(1).max(200),
  roomId: z.string().nullable().optional(),
  location: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateCabinetSchema = CreateCabinetSchema.partial();

const RunSchema = z
  .object({
    id: z.string(),
    cabinetId: z.string(),
    homeId: z.string(),
    cableType: CableTypeEnum,
    label: z.string(),
    destination: z.string().nullable(),
    roomId: z.string().nullable(),
    notes: z.string().nullable(),
    sortOrder: z.number().int(),
    createdAt: z.string(),
  })
  .openapi("LvRun");

const CreateRunSchema = z.object({
  cableType: CableTypeEnum,
  label: z.string().min(1).max(200),
  destination: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  roomId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  sortOrder: z
    .number()
    .int()
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateRunSchema = CreateRunSchema.partial();

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
const RunParams = z.object({ homeId: z.string(), id: z.string(), rid: z.string() });

// ─── Cabinets ──────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/cabinets",
    tags: ["Network"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(CabinetSchema) } },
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
      .from(schema.lvCabinets)
      .where(eq(schema.lvCabinets.homeId, homeId))
      .orderBy(desc(schema.lvCabinets.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/cabinets",
    tags: ["Network"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateCabinetSchema } } },
    },
    responses: {
      201: { content: { "application/json": { schema: CabinetSchema } }, description: "Created" },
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
      .insert(schema.lvCabinets)
      .values({ ...data, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

// ─── Runs (nested — registered before singleton cabinet routes) ────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/cabinets/{id}/runs",
    tags: ["Network"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(RunSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Cabinet not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [cabinet] = await db
      .select()
      .from(schema.lvCabinets)
      .where(and(eq(schema.lvCabinets.id, id), eq(schema.lvCabinets.homeId, homeId)))
      .limit(1);
    if (!cabinet) throw notFound("Cabinet");
    const rows = await db
      .select()
      .from(schema.lvRuns)
      .where(and(eq(schema.lvRuns.cabinetId, id), eq(schema.lvRuns.homeId, homeId)))
      .orderBy(asc(schema.lvRuns.sortOrder), asc(schema.lvRuns.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/cabinets/{id}/runs",
    tags: ["Network"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: CreateRunSchema } } },
    },
    responses: {
      201: { content: { "application/json": { schema: RunSchema } }, description: "Created" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Cabinet not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [cabinet] = await db
      .select()
      .from(schema.lvCabinets)
      .where(and(eq(schema.lvCabinets.id, id), eq(schema.lvCabinets.homeId, homeId)))
      .limit(1);
    if (!cabinet) throw notFound("Cabinet");
    const [row] = await db
      .insert(schema.lvRuns)
      .values({ ...data, cabinetId: id, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/cabinets/{id}/runs/{rid}",
    tags: ["Network"],
    security: [{ bearerAuth: [] }],
    request: {
      params: RunParams,
      body: { content: { "application/json": { schema: UpdateRunSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: RunSchema } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id, rid } = c.req.valid("param");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .update(schema.lvRuns)
      .set(data)
      .where(
        and(
          eq(schema.lvRuns.id, rid),
          eq(schema.lvRuns.cabinetId, id),
          eq(schema.lvRuns.homeId, homeId),
        ),
      )
      .returning();
    if (!row) throw notFound("Run");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/cabinets/{id}/runs/{rid}",
    tags: ["Network"],
    security: [{ bearerAuth: [] }],
    request: { params: RunParams },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, rid } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.lvRuns)
      .where(
        and(
          eq(schema.lvRuns.id, rid),
          eq(schema.lvRuns.cabinetId, id),
          eq(schema.lvRuns.homeId, homeId),
        ),
      )
      .returning();
    if (!row) throw notFound("Run");
    return c.body(null, 204);
  },
);

// ─── Cabinet singletons (registered after nested) ──────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/cabinets/{id}",
    tags: ["Network"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: { content: { "application/json": { schema: CabinetSchema } }, description: "OK" },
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
      .from(schema.lvCabinets)
      .where(and(eq(schema.lvCabinets.id, id), eq(schema.lvCabinets.homeId, homeId)))
      .limit(1);
    if (!row) throw notFound("Cabinet");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/cabinets/{id}",
    tags: ["Network"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdateCabinetSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: CabinetSchema } }, description: "OK" },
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
      .update(schema.lvCabinets)
      .set(data)
      .where(and(eq(schema.lvCabinets.id, id), eq(schema.lvCabinets.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Cabinet");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/cabinets/{id}",
    tags: ["Network"],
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
      .delete(schema.lvCabinets)
      .where(and(eq(schema.lvCabinets.id, id), eq(schema.lvCabinets.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Cabinet");
    return c.body(null, 204);
  },
);

export default router;
