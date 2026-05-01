import { FIXTURE_TYPES, PLUMBING_EQUIPMENT_TYPES, SHUTOFF_TYPES } from "@honeydew/core";
import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, desc, eq } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { ApiError, notFound } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/plumbing/*", homeMiddleware);

const ShutoffTypeEnum = z.enum(SHUTOFF_TYPES);
const FixtureTypeEnum = z.enum(FIXTURE_TYPES);
const EquipmentTypeEnum = z.enum(PLUMBING_EQUIPMENT_TYPES);

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });

/**
 * Verify a roomId (if provided) belongs to the home — same pattern used
 * elsewhere when an FK touches `rooms` from a child table. The schema FK
 * doesn't enforce the home boundary, so without this check a member of
 * home A could attach a plumbing entity to a room in home B.
 */
async function assertRoomInHome(
  db: ReturnType<typeof getDb>,
  roomId: string | null | undefined,
  homeId: string,
): Promise<void> {
  if (!roomId) return;
  const [row] = await db
    .select({ id: schema.rooms.id })
    .from(schema.rooms)
    .where(and(eq(schema.rooms.id, roomId), eq(schema.rooms.homeId, homeId)))
    .limit(1);
  if (!row) {
    throw new ApiError(422, "VALIDATION_ERROR", "Room does not belong to this home", {
      roomId,
    });
  }
}

// ─── Shutoffs ─────────────────────────────────────────────────────────────

const ShutoffSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    name: z.string(),
    shutoffType: ShutoffTypeEnum,
    location: z.string().nullable(),
    roomId: z.string().nullable(),
    notes: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("PlumbingShutoff");

const CreateShutoffSchema = z.object({
  name: z.string().min(1).max(200),
  shutoffType: ShutoffTypeEnum,
  location: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  roomId: z.string().nullable().optional(),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateShutoffSchema = CreateShutoffSchema.partial();

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/plumbing/shutoffs",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: z.array(ShutoffSchema) } },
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
      .from(schema.plumbingShutoffs)
      .where(eq(schema.plumbingShutoffs.homeId, homeId))
      .orderBy(desc(schema.plumbingShutoffs.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/plumbing/shutoffs",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateShutoffSchema } } },
    },
    responses: {
      200: { description: "OK", content: { "application/json": { schema: ShutoffSchema } } },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);
    await assertRoomInHome(db, body.roomId, homeId);
    const [row] = await db
      .insert(schema.plumbingShutoffs)
      .values({ ...body, homeId, roomId: body.roomId ?? null })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/plumbing/shutoffs/{id}",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdateShutoffSchema } } },
    },
    responses: {
      200: { description: "OK", content: { "application/json": { schema: ShutoffSchema } } },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);
    if (body.roomId !== undefined) await assertRoomInHome(db, body.roomId, homeId);
    const [row] = await db
      .update(schema.plumbingShutoffs)
      .set(body)
      .where(and(eq(schema.plumbingShutoffs.id, id), eq(schema.plumbingShutoffs.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Shutoff");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/plumbing/shutoffs/{id}",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      204: { description: "No Content" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const result = await db
      .delete(schema.plumbingShutoffs)
      .where(and(eq(schema.plumbingShutoffs.id, id), eq(schema.plumbingShutoffs.homeId, homeId)));
    const changes = (result as { meta?: { changes?: number } })?.meta?.changes ?? 0;
    if (changes === 0) throw notFound("Shutoff");
    return c.body(null, 204);
  },
);

// ─── Fixtures ─────────────────────────────────────────────────────────────

const FixtureSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    name: z.string(),
    fixtureType: FixtureTypeEnum,
    roomId: z.string().nullable(),
    manufacturer: z.string().nullable(),
    modelNumber: z.string().nullable(),
    finish: z.string().nullable(),
    installDate: z.string().nullable(),
    notes: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("PlumbingFixture");

const CreateFixtureSchema = z.object({
  name: z.string().min(1).max(200),
  fixtureType: FixtureTypeEnum,
  roomId: z.string().nullable().optional(),
  manufacturer: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  modelNumber: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  finish: z
    .string()
    .max(100)
    .nullish()
    .transform((v) => v ?? undefined),
  installDate: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateFixtureSchema = CreateFixtureSchema.partial();

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/plumbing/fixtures",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: z.array(FixtureSchema) } },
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
      .from(schema.plumbingFixtures)
      .where(eq(schema.plumbingFixtures.homeId, homeId))
      .orderBy(desc(schema.plumbingFixtures.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/plumbing/fixtures",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateFixtureSchema } } },
    },
    responses: {
      200: { description: "OK", content: { "application/json": { schema: FixtureSchema } } },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);
    await assertRoomInHome(db, body.roomId, homeId);
    const [row] = await db
      .insert(schema.plumbingFixtures)
      .values({ ...body, homeId, roomId: body.roomId ?? null })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/plumbing/fixtures/{id}",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdateFixtureSchema } } },
    },
    responses: {
      200: { description: "OK", content: { "application/json": { schema: FixtureSchema } } },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);
    if (body.roomId !== undefined) await assertRoomInHome(db, body.roomId, homeId);
    const [row] = await db
      .update(schema.plumbingFixtures)
      .set(body)
      .where(and(eq(schema.plumbingFixtures.id, id), eq(schema.plumbingFixtures.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Fixture");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/plumbing/fixtures/{id}",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      204: { description: "No Content" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const result = await db
      .delete(schema.plumbingFixtures)
      .where(and(eq(schema.plumbingFixtures.id, id), eq(schema.plumbingFixtures.homeId, homeId)));
    const changes = (result as { meta?: { changes?: number } })?.meta?.changes ?? 0;
    if (changes === 0) throw notFound("Fixture");
    return c.body(null, 204);
  },
);

// ─── Equipment ────────────────────────────────────────────────────────────

const EquipmentSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    name: z.string(),
    equipmentType: EquipmentTypeEnum,
    location: z.string().nullable(),
    roomId: z.string().nullable(),
    manufacturer: z.string().nullable(),
    modelNumber: z.string().nullable(),
    serialNumber: z.string().nullable(),
    installDate: z.string().nullable(),
    capacity: z.string().nullable(),
    serviceNotes: z.string().nullable(),
    notes: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("PlumbingEquipment");

const CreateEquipmentSchema = z.object({
  name: z.string().min(1).max(200),
  equipmentType: EquipmentTypeEnum,
  location: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  roomId: z.string().nullable().optional(),
  manufacturer: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  modelNumber: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  serialNumber: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  installDate: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
  capacity: z
    .string()
    .max(100)
    .nullish()
    .transform((v) => v ?? undefined),
  serviceNotes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateEquipmentSchema = CreateEquipmentSchema.partial();

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/plumbing/equipment",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: z.array(EquipmentSchema) } },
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
      .from(schema.plumbingEquipment)
      .where(eq(schema.plumbingEquipment.homeId, homeId))
      .orderBy(desc(schema.plumbingEquipment.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/plumbing/equipment",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateEquipmentSchema } } },
    },
    responses: {
      200: { description: "OK", content: { "application/json": { schema: EquipmentSchema } } },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);
    await assertRoomInHome(db, body.roomId, homeId);
    const [row] = await db
      .insert(schema.plumbingEquipment)
      .values({ ...body, homeId, roomId: body.roomId ?? null })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/plumbing/equipment/{id}",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdateEquipmentSchema } } },
    },
    responses: {
      200: { description: "OK", content: { "application/json": { schema: EquipmentSchema } } },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);
    if (body.roomId !== undefined) await assertRoomInHome(db, body.roomId, homeId);
    const [row] = await db
      .update(schema.plumbingEquipment)
      .set(body)
      .where(and(eq(schema.plumbingEquipment.id, id), eq(schema.plumbingEquipment.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Equipment");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/plumbing/equipment/{id}",
    tags: ["Plumbing"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      204: { description: "No Content" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const result = await db
      .delete(schema.plumbingEquipment)
      .where(and(eq(schema.plumbingEquipment.id, id), eq(schema.plumbingEquipment.homeId, homeId)));
    const changes = (result as { meta?: { changes?: number } })?.meta?.changes ?? 0;
    if (changes === 0) throw notFound("Equipment");
    return c.body(null, 204);
  },
);

export default router;
