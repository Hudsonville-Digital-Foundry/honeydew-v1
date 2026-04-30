import {
  HOME_ICON_KEYS,
  parseUsdaZoneNumber,
  selectDefaultMaintenanceForZone,
} from "@honeydew/core";
import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { count, eq, inArray } from "drizzle-orm";
import { createAuth } from "../auth";
import { getDb, ser, serMany } from "../lib/db";
import { internalError, notFound } from "../lib/errors";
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
    organizationId: z.string(),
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
    iconKey: z.string().nullable(),
    imageUrl: z.string().nullable(),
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
    .min(0)
    .max(1_000_000)
    .nullish()
    .transform((v) => v ?? undefined),
  bedrooms: z
    .number()
    .int()
    .min(0)
    .max(50)
    .nullish()
    .transform((v) => v ?? undefined),
  bathrooms: z
    .number()
    .min(0)
    .max(50)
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

const UpdateHomeSchema = CreateHomeSchema.partial().extend({
  // Picking an icon clears any uploaded photo (the upload endpoint is the
  // only thing that sets imageUrl directly; null on iconKey here means
  // "leave as-is" for partial-update consumers).
  iconKey: z.enum(HOME_ICON_KEYS).nullish(),
});

const listRoute = createRoute({
  method: "get",
  path: "/v1/homes",
  tags: ["Homes"],
  summary: "List homes accessible to the authenticated user (across all their orgs)",
  security: [{ bearerAuth: [] }],
  responses: {
    200: { content: { "application/json": { schema: z.array(HomeSchema) } }, description: "OK" },
    401: { description: "Unauthorized" },
  },
});

router.openapi(listRoute, async (c) => {
  // Source orgs from the member table directly (Better Auth org plugin's
  // table, mirrored via auth-codegen). Avoids a session lookup so this
  // works whether the caller authenticated via cookie, bearer, or the MCP
  // trust-header path.
  const userId = c.get("userId");
  const db = getDb(c.env.DB);

  const memberOrgs = await db
    .select({ organizationId: schema.member.organizationId })
    .from(schema.member)
    .where(eq(schema.member.userId, userId));
  if (memberOrgs.length === 0) return c.json([]);

  const rows = await db
    .select()
    .from(schema.homes)
    .where(
      inArray(
        schema.homes.organizationId,
        memberOrgs.map((m) => m.organizationId),
      ),
    );
  return c.json(serMany(rows));
});

const createRouteDef = createRoute({
  method: "post",
  path: "/v1/homes",
  tags: ["Homes"],
  summary:
    "Create a home. If the user has no organization, one is created automatically (onboarding). Otherwise the home is added to the user's currently active organization.",
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: { "application/json": { schema: CreateHomeSchema } },
    },
  },
  responses: {
    201: { content: { "application/json": { schema: HomeSchema } }, description: "Created" },
    401: { description: "Unauthorized" },
    402: { description: "Plan home limit reached" },
    422: { description: "Validation error" },
  },
});

router.openapi(createRouteDef, async (c) => {
  const data = c.req.valid("json");
  const db = getDb(c.env.DB);
  const auth = createAuth(c.env);
  const headers = c.req.raw.headers;

  // Resolve (or create) the organization this home belongs to.
  const session = await auth.api.getSession({ headers });
  if (!session) throw internalError("Session lost mid-request");

  const existingOrgs = (await auth.api.listOrganizations({ headers })) ?? [];
  const activeOrgId =
    (session.session as { activeOrganizationId?: string | null }).activeOrganizationId ?? null;

  let organizationId = activeOrgId;

  // Validate the active org actually belongs to this user (defense in depth).
  if (organizationId && !existingOrgs.some((o) => o.id === organizationId)) {
    organizationId = null;
  }

  // Fall back to the user's first org if the active one isn't usable.
  if (!organizationId && existingOrgs.length > 0) {
    organizationId = existingOrgs[0].id;
    await auth.api.setActiveOrganization({ headers, body: { organizationId } });
  }

  // Onboarding: no org yet — create one named after the home.
  if (!organizationId) {
    const baseSlug =
      data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40) || "home";
    const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;
    const created = await auth.api.createOrganization({
      headers,
      body: { name: data.name, slug },
    });
    if (!created) throw internalError("Could not create organization");
    organizationId = created.id;
    await auth.api.setActiveOrganization({ headers, body: { organizationId } });
  }

  // Ensure the org has a billing row. New orgs get a 7-day trial starting now;
  // pre-existing orgs without a row get the same fresh trial (one-time
  // backfill — prod cutover handled manually if a longer trial is desired for
  // grandfathered orgs).
  const trialEndsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db
    .insert(schema.orgBilling)
    .values({ organizationId, trialEndsAt })
    .onConflictDoNothing({ target: schema.orgBilling.organizationId });

  // Plan-aware home cap: Free = 1, Family/Founder = 2. Pro tier (future)
  // will lift this with per-home pricing and bulk discounts.
  {
    const [billingRow] = await db
      .select({
        status: schema.orgBilling.status,
        isFounder: schema.orgBilling.isFounder,
      })
      .from(schema.orgBilling)
      .where(eq(schema.orgBilling.organizationId, organizationId))
      .limit(1);
    const status = billingRow?.status ?? "free";
    const effective = status === "trialing" || status === "active" || status === "past_due";
    const tier: "free" | "family" | "founder" = !effective
      ? "free"
      : billingRow?.isFounder
        ? "founder"
        : "family";
    const limit = tier === "free" ? 1 : 2;

    const [homesRow] = await db
      .select({ n: count() })
      .from(schema.homes)
      .where(eq(schema.homes.organizationId, organizationId));
    const homesUsed = homesRow?.n ?? 0;

    if (homesUsed >= limit) {
      return c.json({ error: { code: "PLAN_HOME_LIMIT", limit, tier } }, 402);
    }
  }

  const [home] = await db
    .insert(schema.homes)
    .values({ ...data, organizationId })
    .returning();
  if (!home) throw internalError("Could not create home");

  // Best-effort: seed default maintenance items, filtered by USDA zone when set.
  // D1 caps bound parameters at 100 per statement. maintenanceItems has 16
  // columns, so we insert in chunks of 6 rows (96 params worst case) to stay
  // under the limit with headroom for future columns.
  try {
    const zone = parseUsdaZoneNumber(home.climateZone);
    const seed = selectDefaultMaintenanceForZone(zone);
    const rows = seed.map(({ zones: _zones, ...item }) => ({ ...item, homeId: home.id }));
    const CHUNK = 6;
    for (let i = 0; i < rows.length; i += CHUNK) {
      await db.insert(schema.maintenanceItems).values(rows.slice(i, i + CHUNK));
    }
  } catch (err) {
    console.error(`[api] seed default maintenance failed for home ${home.id}:`, err);
  }

  return c.json(ser(home), 201);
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

  // Picking an icon clears any uploaded photo. The R2 object is left in
  // place — re-uploading just overwrites it. Cleanup happens on home delete
  // (cascades) or via the explicit DELETE upload endpoint.
  const patch =
    data.iconKey !== undefined && data.iconKey !== null
      ? { ...data, imageUrl: null }
      : data;

  const [home] = await db
    .update(schema.homes)
    .set(patch)
    .where(eq(schema.homes.id, homeId))
    .returning();
  if (!home) throw notFound("Home");
  return c.json(ser(home));
});

const deleteRoute = createRoute({
  method: "delete",
  path: "/v1/homes/{homeId}",
  tags: ["Homes"],
  summary:
    "Delete a home. Owner role required. Cascades to all home-scoped data (rooms, inventory, tasks, maintenance, plants, projects, contractors, panels, documents, etc.).",
  security: [{ bearerAuth: [] }],
  request: { params: z.object({ homeId: z.string() }) },
  responses: {
    204: { description: "Deleted" },
    401: { description: "Unauthorized" },
    403: { description: "Owner role required" },
    404: { description: "Not found" },
  },
});

router.openapi(deleteRoute, async (c) => {
  requireOwner(c.get("userRole"));
  const { homeId } = c.req.valid("param");
  const db = getDb(c.env.DB);

  const [home] = await db
    .delete(schema.homes)
    .where(eq(schema.homes.id, homeId))
    .returning({ id: schema.homes.id });
  if (!home) throw notFound("Home");

  return c.body(null, 204);
});

export default router;
