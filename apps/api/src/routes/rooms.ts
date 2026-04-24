import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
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
  floor: z
    .string()
    .max(50)
    .nullish()
    .transform((v) => v ?? undefined),
  sortOrder: z
    .number()
    .int()
    .nullish()
    .transform((v) => v ?? undefined),
});

const UpdateRoomSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(100)
    .nullish()
    .transform((v) => v ?? undefined),
  floor: z
    .string()
    .max(50)
    .nullish()
    .transform((v) => v ?? undefined),
  sortOrder: z
    .number()
    .int()
    .nullish()
    .transform((v) => v ?? undefined),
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
