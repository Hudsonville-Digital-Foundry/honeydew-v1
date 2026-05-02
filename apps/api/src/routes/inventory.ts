import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, desc, eq } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { notFound } from "../lib/errors";
import { guestBlockedMiddleware, homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
// Inventory contains purchase prices, model numbers tied to ownership, and
// other financial detail. Guests are blocked from the entire entity even
// for reads — the sidebar already hides this section for them.
router.use("/v1/homes/:homeId/inventory", homeMiddleware, guestBlockedMiddleware);
router.use("/v1/homes/:homeId/inventory/*", homeMiddleware, guestBlockedMiddleware);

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
  category: CategoryEnum.nullish().transform((v) => v ?? undefined),
  location: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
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
  serialNumber: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  installDate: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
  purchasePrice: z
    .number()
    .int()
    .min(0)
    .nullish()
    .transform((v) => v ?? undefined),
  condition: ConditionEnum.nullish().transform((v) => v ?? undefined),
  color: z
    .string()
    .max(100)
    .nullish()
    .transform((v) => v ?? undefined),
  dimensions: z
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
    responses: {
      200: {
        content: { "application/json": { schema: z.array(InventorySchema) } },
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
    responses: {
      201: { content: { "application/json": { schema: InventorySchema } }, description: "Created" },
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
