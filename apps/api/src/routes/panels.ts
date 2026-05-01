import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { notFound } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/panels", homeMiddleware);
router.use("/v1/homes/:homeId/panels/*", homeMiddleware);

const PanelTypeEnum = z.enum(["main", "subpanel", "transfer_switch", "other"]);
const BreakerTypeEnum = z.enum(["standard", "gfci", "afci", "dual_function", "tandem", "other"]);
const BreakerPolesEnum = z.enum(["single", "double", "triple"]);

const PanelSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    name: z.string(),
    roomId: z.string().nullable(),
    location: z.string().nullable(),
    panelType: PanelTypeEnum.nullable(),
    serviceSize: z.number().int().nullable(),
    slotCount: z.number().int().nullable(),
    manufacturer: z.string().nullable(),
    modelNumber: z.string().nullable(),
    installDate: z.string().nullable(),
    notes: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("ElectricalPanel");

const CreatePanelSchema = z.object({
  name: z.string().min(1).max(200),
  roomId: z.string().nullable().optional(),
  location: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  panelType: PanelTypeEnum.nullish().transform((v) => v ?? undefined),
  serviceSize: z
    .number()
    .int()
    .positive()
    .nullish()
    .transform((v) => v ?? undefined),
  slotCount: z
    .number()
    .int()
    .positive()
    .max(200)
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
const UpdatePanelSchema = CreatePanelSchema.partial();

const CircuitSchema = z
  .object({
    id: z.string(),
    panelId: z.string(),
    homeId: z.string(),
    slotNumber: z.string().nullable(),
    label: z.string(),
    breakerSize: z.number().int().nullable(),
    breakerType: BreakerTypeEnum.nullable(),
    poles: BreakerPolesEnum.nullable(),
    notes: z.string().nullable(),
    roomIds: z.array(z.string()),
    sortOrder: z.number().int(),
    createdAt: z.string(),
  })
  .openapi("ElectricalCircuit");

const CreateCircuitSchema = z.object({
  label: z.string().min(1).max(200),
  slotNumber: z
    .string()
    .max(50)
    .nullish()
    .transform((v) => v ?? undefined),
  breakerSize: z
    .number()
    .int()
    .positive()
    .nullish()
    .transform((v) => v ?? undefined),
  breakerType: BreakerTypeEnum.nullish().transform((v) => v ?? undefined),
  poles: BreakerPolesEnum.nullish().transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  // Optional on create/update. Undefined means "leave unchanged"; an empty
  // array clears all room links.
  roomIds: z.array(z.string()).max(50).optional(),
  sortOrder: z
    .number()
    .int()
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateCircuitSchema = CreateCircuitSchema.partial();

/**
 * Hydrate a list of circuit rows with their roomIds in one pass. Single
 * SELECT against the junction table bounded by the circuits we just
 * fetched — avoids N+1 across the list endpoint.
 */
async function hydrateRoomIds(
  db: ReturnType<typeof getDb>,
  rows: (typeof schema.electricalCircuits.$inferSelect)[],
): Promise<Record<string, unknown>[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const links = await db
    .select()
    .from(schema.electricalCircuitRooms)
    .where(inArray(schema.electricalCircuitRooms.circuitId, ids));
  const byCircuit = new Map<string, string[]>();
  for (const l of links) {
    const list = byCircuit.get(l.circuitId) ?? [];
    list.push(l.roomId);
    byCircuit.set(l.circuitId, list);
  }
  return rows.map((r) => ser({ ...r, roomIds: byCircuit.get(r.id) ?? [] }));
}

async function hydrateOneRoomIds(
  db: ReturnType<typeof getDb>,
  row: typeof schema.electricalCircuits.$inferSelect,
): Promise<Record<string, unknown>> {
  const links = await db
    .select({ roomId: schema.electricalCircuitRooms.roomId })
    .from(schema.electricalCircuitRooms)
    .where(eq(schema.electricalCircuitRooms.circuitId, row.id));
  return ser({ ...row, roomIds: links.map((l) => l.roomId) });
}

/**
 * Replace the room-link set for a circuit. Verifies every targeted room
 * belongs to the same home — guards against forging rooms in other orgs.
 */
async function setCircuitRooms(
  db: ReturnType<typeof getDb>,
  circuitId: string,
  homeId: string,
  roomIds: string[],
): Promise<void> {
  const unique = Array.from(new Set(roomIds));
  if (unique.length > 0) {
    const validRooms = await db
      .select({ id: schema.rooms.id })
      .from(schema.rooms)
      .where(and(inArray(schema.rooms.id, unique), eq(schema.rooms.homeId, homeId)));
    const validIds = new Set(validRooms.map((r) => r.id));
    const filtered = unique.filter((id) => validIds.has(id));
    await db
      .delete(schema.electricalCircuitRooms)
      .where(eq(schema.electricalCircuitRooms.circuitId, circuitId));
    if (filtered.length > 0) {
      await db
        .insert(schema.electricalCircuitRooms)
        .values(filtered.map((roomId) => ({ circuitId, roomId })));
    }
  } else {
    await db
      .delete(schema.electricalCircuitRooms)
      .where(eq(schema.electricalCircuitRooms.circuitId, circuitId));
  }
}

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
const CircuitParams = z.object({ homeId: z.string(), id: z.string(), cid: z.string() });

// ─── Panels ────────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/panels",
    tags: ["Electrical"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(PanelSchema) } },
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
      .from(schema.electricalPanels)
      .where(eq(schema.electricalPanels.homeId, homeId))
      .orderBy(desc(schema.electricalPanels.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/panels",
    tags: ["Electrical"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreatePanelSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: PanelSchema } },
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
      .insert(schema.electricalPanels)
      .values({ ...data, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

// ─── Circuits (nested — registered before singleton panel routes) ──────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/panels/{id}/circuits",
    tags: ["Electrical"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(CircuitSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Panel not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [panel] = await db
      .select()
      .from(schema.electricalPanels)
      .where(and(eq(schema.electricalPanels.id, id), eq(schema.electricalPanels.homeId, homeId)))
      .limit(1);
    if (!panel) throw notFound("Panel");
    const rows = await db
      .select()
      .from(schema.electricalCircuits)
      .where(
        and(
          eq(schema.electricalCircuits.panelId, id),
          eq(schema.electricalCircuits.homeId, homeId),
        ),
      )
      .orderBy(asc(schema.electricalCircuits.sortOrder), asc(schema.electricalCircuits.createdAt));
    return c.json(await hydrateRoomIds(db, rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/panels/{id}/circuits",
    tags: ["Electrical"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: CreateCircuitSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: CircuitSchema } },
        description: "Created",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Panel not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [panel] = await db
      .select()
      .from(schema.electricalPanels)
      .where(and(eq(schema.electricalPanels.id, id), eq(schema.electricalPanels.homeId, homeId)))
      .limit(1);
    if (!panel) throw notFound("Panel");
    const { roomIds, ...circuitData } = data;
    const [row] = await db
      .insert(schema.electricalCircuits)
      .values({ ...circuitData, panelId: id, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    if (roomIds && roomIds.length > 0) {
      await setCircuitRooms(db, row.id, homeId, roomIds);
    }
    return c.json(await hydrateOneRoomIds(db, row), 201);
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/panels/{id}/circuits/{cid}",
    tags: ["Electrical"],
    security: [{ bearerAuth: [] }],
    request: {
      params: CircuitParams,
      body: { content: { "application/json": { schema: UpdateCircuitSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: CircuitSchema } }, description: "OK" },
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
    const { roomIds, ...circuitPatch } = data;
    let row: typeof schema.electricalCircuits.$inferSelect | undefined;
    if (Object.keys(circuitPatch).length > 0) {
      const [updated] = await db
        .update(schema.electricalCircuits)
        .set(circuitPatch)
        .where(
          and(
            eq(schema.electricalCircuits.id, cid),
            eq(schema.electricalCircuits.panelId, id),
            eq(schema.electricalCircuits.homeId, homeId),
          ),
        )
        .returning();
      row = updated;
    } else {
      const [existing] = await db
        .select()
        .from(schema.electricalCircuits)
        .where(
          and(
            eq(schema.electricalCircuits.id, cid),
            eq(schema.electricalCircuits.panelId, id),
            eq(schema.electricalCircuits.homeId, homeId),
          ),
        )
        .limit(1);
      row = existing;
    }
    if (!row) throw notFound("Circuit");
    if (roomIds !== undefined) {
      await setCircuitRooms(db, row.id, homeId, roomIds);
    }
    return c.json(await hydrateOneRoomIds(db, row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/panels/{id}/circuits/{cid}",
    tags: ["Electrical"],
    security: [{ bearerAuth: [] }],
    request: { params: CircuitParams },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, cid } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.electricalCircuits)
      .where(
        and(
          eq(schema.electricalCircuits.id, cid),
          eq(schema.electricalCircuits.panelId, id),
          eq(schema.electricalCircuits.homeId, homeId),
        ),
      )
      .returning();
    if (!row) throw notFound("Circuit");
    return c.body(null, 204);
  },
);

// ─── Panel singleton routes (registered after nested) ──────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/panels/{id}",
    tags: ["Electrical"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: { content: { "application/json": { schema: PanelSchema } }, description: "OK" },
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
      .from(schema.electricalPanels)
      .where(and(eq(schema.electricalPanels.id, id), eq(schema.electricalPanels.homeId, homeId)))
      .limit(1);
    if (!row) throw notFound("Panel");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/panels/{id}",
    tags: ["Electrical"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdatePanelSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: PanelSchema } }, description: "OK" },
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
      .update(schema.electricalPanels)
      .set(data)
      .where(and(eq(schema.electricalPanels.id, id), eq(schema.electricalPanels.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Panel");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/panels/{id}",
    tags: ["Electrical"],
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
      .delete(schema.electricalPanels)
      .where(and(eq(schema.electricalPanels.id, id), eq(schema.electricalPanels.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Panel");
    return c.body(null, 204);
  },
);

export default router;
