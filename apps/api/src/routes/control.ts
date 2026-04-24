import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, desc, eq } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { notFound } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/control-systems", homeMiddleware);
router.use("/v1/homes/:homeId/control-systems/*", homeMiddleware);

const ControlPlatformEnum = z.enum([
  "control4",
  "loxone",
  "crestron",
  "savant",
  "elan",
  "home_assistant",
  "homey",
  "other",
]);

const ControlSystemSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    platform: ControlPlatformEnum,
    hubLocation: z.string().nullable(),
    hubModel: z.string().nullable(),
    contractorId: z.string().nullable(),
    notes: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("ControlSystem");

const CreateControlSystemSchema = z.object({
  platform: ControlPlatformEnum,
  hubLocation: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  hubModel: z
    .string()
    .max(200)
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
const UpdateControlSystemSchema = CreateControlSystemSchema.partial();

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/control-systems",
    tags: ["Control"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(ControlSystemSchema) } },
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
      .from(schema.controlSystems)
      .where(eq(schema.controlSystems.homeId, homeId))
      .orderBy(desc(schema.controlSystems.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/control-systems",
    tags: ["Control"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateControlSystemSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: ControlSystemSchema } },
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
      .insert(schema.controlSystems)
      .values({ ...data, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/control-systems/{id}",
    tags: ["Control"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: ControlSystemSchema } },
        description: "OK",
      },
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
      .from(schema.controlSystems)
      .where(and(eq(schema.controlSystems.id, id), eq(schema.controlSystems.homeId, homeId)))
      .limit(1);
    if (!row) throw notFound("Control system");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/control-systems/{id}",
    tags: ["Control"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdateControlSystemSchema } } },
    },
    responses: {
      200: {
        content: { "application/json": { schema: ControlSystemSchema } },
        description: "OK",
      },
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
      .update(schema.controlSystems)
      .set(data)
      .where(and(eq(schema.controlSystems.id, id), eq(schema.controlSystems.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Control system");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/control-systems/{id}",
    tags: ["Control"],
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
      .delete(schema.controlSystems)
      .where(and(eq(schema.controlSystems.id, id), eq(schema.controlSystems.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Control system");
    return c.body(null, 204);
  },
);

export default router;
