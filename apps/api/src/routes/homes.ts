import { DEFAULT_MAINTENANCE_ITEMS } from "@honeydew/core";
import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { eq } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { notFound } from "../lib/errors";
import { homeMiddleware, requireOwner } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();

// Home membership check runs for any /v1/homes/:homeId/* path in this router.
router.use("/v1/homes/:homeId", homeMiddleware);
router.use("/v1/homes/:homeId/members", homeMiddleware);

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
const CoolingEnum = z.enum([
  "central_ac",
  "window_unit",
  "mini_split",
  "evaporative",
  "none",
  "other",
]);
const RoofEnum = z.enum([
  "asphalt_shingle",
  "metal",
  "tile",
  "flat",
  "slate",
  "wood_shake",
  "other",
]);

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
  address: z
    .string()
    .max(500)
    .nullish()
    .transform((v) => v ?? undefined),
  homeType: HomeTypeEnum.nullish().transform((v) => v ?? undefined),
  yearBuilt: z
    .number()
    .int()
    .min(1600)
    .max(2100)
    .nullish()
    .transform((v) => v ?? undefined),
  squareFootage: z
    .number()
    .int()
    .positive()
    .nullish()
    .transform((v) => v ?? undefined),
  bedrooms: z
    .number()
    .int()
    .min(0)
    .nullish()
    .transform((v) => v ?? undefined),
  bathrooms: z
    .number()
    .min(0)
    .nullish()
    .transform((v) => v ?? undefined),
  lotSize: z
    .number()
    .min(0)
    .nullish()
    .transform((v) => v ?? undefined),
  heatingType: HeatingEnum.nullish().transform((v) => v ?? undefined),
  coolingType: CoolingEnum.nullish().transform((v) => v ?? undefined),
  roofType: RoofEnum.nullish().transform((v) => v ?? undefined),
  climateZone: z
    .string()
    .max(50)
    .nullish()
    .transform((v) => v ?? undefined),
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

  // Best-effort: seed default maintenance items for new homes. If this fails,
  // the home is still considered created.
  try {
    await db
      .insert(schema.maintenanceItems)
      .values(DEFAULT_MAINTENANCE_ITEMS.map((item) => ({ ...item, homeId: home.id })));
  } catch (err) {
    console.error(`[api] seed default maintenance failed for home ${home.id}:`, err);
  }

  return c.json(ser(home), 201);
});

const HomeMemberSchema = z
  .object({
    homeId: z.string(),
    userId: z.string(),
    role: z.enum(["owner", "member", "guest"]),
    createdAt: z.string(),
    email: z.string().nullable(),
    name: z.string().nullable(),
  })
  .openapi("HomeMember");

const membersRoute = createRoute({
  method: "get",
  path: "/v1/homes/{homeId}/members",
  tags: ["Homes"],
  summary: "List members of a home",
  security: [{ bearerAuth: [] }],
  request: { params: z.object({ homeId: z.string() }) },
  responses: {
    200: {
      content: { "application/json": { schema: z.array(HomeMemberSchema) } },
      description: "OK",
    },
    401: { description: "Unauthorized" },
    403: { description: "Forbidden" },
  },
});

router.openapi(membersRoute, async (c) => {
  const { homeId } = c.req.valid("param");
  const db = getDb(c.env.DB);
  const rows = await db
    .select({
      homeId: schema.homeMembers.homeId,
      userId: schema.homeMembers.userId,
      role: schema.homeMembers.role,
      createdAt: schema.homeMembers.createdAt,
      email: schema.user.email,
      name: schema.user.name,
    })
    .from(schema.homeMembers)
    .leftJoin(schema.user, eq(schema.user.id, schema.homeMembers.userId))
    .where(eq(schema.homeMembers.homeId, homeId));
  return c.json(serMany(rows));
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
