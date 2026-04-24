import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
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
  provider: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  expiresAt: z.coerce.date(),
  documentId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  provider: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  expiresAt: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
  documentId: z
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

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/warranties",
    tags: ["Warranties"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(WarrantySchema) } },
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
    responses: {
      201: { content: { "application/json": { schema: WarrantySchema } }, description: "Created" },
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
