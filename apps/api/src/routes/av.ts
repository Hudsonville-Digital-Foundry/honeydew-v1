import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, asc, desc, eq } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { notFound } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/av/*", homeMiddleware);

const SpeakerMountEnum = z.enum([
  "ceiling",
  "wall",
  "in_wall",
  "outdoor",
  "free_standing",
  "other",
]);

const ZoneSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    name: z.string(),
    notes: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("AvZone");

const CreateZoneSchema = z.object({
  name: z.string().min(1).max(200),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateZoneSchema = CreateZoneSchema.partial();

const SpeakerSchema = z
  .object({
    id: z.string(),
    zoneId: z.string(),
    homeId: z.string(),
    label: z.string(),
    mountType: SpeakerMountEnum.nullable(),
    roomId: z.string().nullable(),
    manufacturer: z.string().nullable(),
    modelNumber: z.string().nullable(),
    notes: z.string().nullable(),
    sortOrder: z.number().int(),
    createdAt: z.string(),
  })
  .openapi("AvSpeaker");

const CreateSpeakerSchema = z.object({
  label: z.string().min(1).max(200),
  mountType: SpeakerMountEnum.nullish().transform((v) => v ?? undefined),
  roomId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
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
const UpdateSpeakerSchema = CreateSpeakerSchema.partial();

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
const SpeakerParams = z.object({ homeId: z.string(), id: z.string(), sid: z.string() });

// ─── Zones ─────────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/av/zones",
    tags: ["AV"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(ZoneSchema) } },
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
      .from(schema.avZones)
      .where(eq(schema.avZones.homeId, homeId))
      .orderBy(desc(schema.avZones.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/av/zones",
    tags: ["AV"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateZoneSchema } } },
    },
    responses: {
      201: { content: { "application/json": { schema: ZoneSchema } }, description: "Created" },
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
      .insert(schema.avZones)
      .values({ ...data, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

// ─── Speakers (nested) ─────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/av/zones/{id}/speakers",
    tags: ["AV"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(SpeakerSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Zone not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [zone] = await db
      .select()
      .from(schema.avZones)
      .where(and(eq(schema.avZones.id, id), eq(schema.avZones.homeId, homeId)))
      .limit(1);
    if (!zone) throw notFound("Zone");
    const rows = await db
      .select()
      .from(schema.avSpeakers)
      .where(and(eq(schema.avSpeakers.zoneId, id), eq(schema.avSpeakers.homeId, homeId)))
      .orderBy(asc(schema.avSpeakers.sortOrder), asc(schema.avSpeakers.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/av/zones/{id}/speakers",
    tags: ["AV"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: CreateSpeakerSchema } } },
    },
    responses: {
      201: { content: { "application/json": { schema: SpeakerSchema } }, description: "Created" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Zone not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [zone] = await db
      .select()
      .from(schema.avZones)
      .where(and(eq(schema.avZones.id, id), eq(schema.avZones.homeId, homeId)))
      .limit(1);
    if (!zone) throw notFound("Zone");
    const [row] = await db
      .insert(schema.avSpeakers)
      .values({ ...data, zoneId: id, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/av/zones/{id}/speakers/{sid}",
    tags: ["AV"],
    security: [{ bearerAuth: [] }],
    request: {
      params: SpeakerParams,
      body: { content: { "application/json": { schema: UpdateSpeakerSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: SpeakerSchema } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id, sid } = c.req.valid("param");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .update(schema.avSpeakers)
      .set(data)
      .where(
        and(
          eq(schema.avSpeakers.id, sid),
          eq(schema.avSpeakers.zoneId, id),
          eq(schema.avSpeakers.homeId, homeId),
        ),
      )
      .returning();
    if (!row) throw notFound("Speaker");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/av/zones/{id}/speakers/{sid}",
    tags: ["AV"],
    security: [{ bearerAuth: [] }],
    request: { params: SpeakerParams },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, sid } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.avSpeakers)
      .where(
        and(
          eq(schema.avSpeakers.id, sid),
          eq(schema.avSpeakers.zoneId, id),
          eq(schema.avSpeakers.homeId, homeId),
        ),
      )
      .returning();
    if (!row) throw notFound("Speaker");
    return c.body(null, 204);
  },
);

// ─── Zone singletons (after nested) ────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/av/zones/{id}",
    tags: ["AV"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: { content: { "application/json": { schema: ZoneSchema } }, description: "OK" },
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
      .from(schema.avZones)
      .where(and(eq(schema.avZones.id, id), eq(schema.avZones.homeId, homeId)))
      .limit(1);
    if (!row) throw notFound("Zone");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/av/zones/{id}",
    tags: ["AV"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdateZoneSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: ZoneSchema } }, description: "OK" },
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
      .update(schema.avZones)
      .set(data)
      .where(and(eq(schema.avZones.id, id), eq(schema.avZones.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Zone");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/av/zones/{id}",
    tags: ["AV"],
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
      .delete(schema.avZones)
      .where(and(eq(schema.avZones.id, id), eq(schema.avZones.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Zone");
    return c.body(null, 204);
  },
);

export default router;
