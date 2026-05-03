import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { ApiError, notFound } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

// D1 binds query parameters into the prepared statement; SQLite's default
// limit is 999, but D1's HTTP envelope is more conservative. Keep the chunk
// size well under any plausible limit so a panel with hundreds of circuits
// (or a future bulk caller) doesn't silently fail the SELECT.
const D1_PARAM_CHUNK = 80;

function chunk<T>(arr: T[], size: number): T[][] {
  if (arr.length <= size) return [arr];
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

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
  const byCircuit = new Map<string, string[]>();
  // Chunk inArray() to stay under D1's parameter limit. For a typical panel
  // (~40 circuits) this is one query; the loop only matters for very large
  // panels or future bulk callers.
  for (const slice of chunk(ids, D1_PARAM_CHUNK)) {
    const links = await db
      .select()
      .from(schema.electricalCircuitRooms)
      .where(inArray(schema.electricalCircuitRooms.circuitId, slice));
    for (const l of links) {
      const list = byCircuit.get(l.circuitId) ?? [];
      list.push(l.roomId);
      byCircuit.set(l.circuitId, list);
    }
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
 *
 * Throws 422 if any roomId in the input doesn't belong to the home, rather
 * than silently dropping it: callers shouldn't have to compare the response
 * back to their input to discover their request was partially honored.
 *
 * The delete + insert pair runs as a single D1 batch so a concurrent edit
 * to the same circuit can't interleave half-way and lose links.
 */
async function setCircuitRooms(
  db: ReturnType<typeof getDb>,
  circuitId: string,
  homeId: string,
  roomIds: string[],
): Promise<void> {
  const unique = Array.from(new Set(roomIds));

  if (unique.length > 0) {
    const validIds = new Set<string>();
    for (const slice of chunk(unique, D1_PARAM_CHUNK)) {
      const rows = await db
        .select({ id: schema.rooms.id })
        .from(schema.rooms)
        .where(and(inArray(schema.rooms.id, slice), eq(schema.rooms.homeId, homeId)));
      for (const r of rows) validIds.add(r.id);
    }
    const invalid = unique.filter((id) => !validIds.has(id));
    if (invalid.length > 0) {
      throw new ApiError(
        422,
        "VALIDATION_ERROR",
        `Some room IDs don't belong to this home: ${invalid.join(", ")}`,
        { invalidRoomIds: invalid },
      );
    }
  }

  // Atomic delete-then-insert via D1 batch. The batch API serializes the
  // statements as a single SQLite transaction inside D1's runtime; without
  // it, two concurrent setCircuitRooms calls for the same circuit could
  // interleave delete/insert and drop or duplicate-PK each other.
  //
  // Drizzle's batch() is tuple-typed — we need the literal-array shape so
  // TypeScript infers the heterogeneous (delete, insert) pair correctly.
  const del = db
    .delete(schema.electricalCircuitRooms)
    .where(eq(schema.electricalCircuitRooms.circuitId, circuitId));
  if (unique.length === 0) {
    await db.batch([del]);
    return;
  }
  const ins = db
    .insert(schema.electricalCircuitRooms)
    .values(unique.map((roomId) => ({ circuitId, roomId })));
  await db.batch([del, ins]);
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

// ─── Reorder (transactional bulk PATCH) ────────────────────────────────────

const ReorderSchema = z.object({
  // Caller MUST send the full set of circuits in the panel — see the
  // permutation check in the handler. The 100-entry cap is well above any
  // realistic panel (residential mains top out around 40 slots); larger
  // bodies are almost certainly a buggy or malicious caller.
  order: z
    .array(z.object({ id: z.string(), sortOrder: z.number().int().min(0) }))
    .min(1)
    .max(100),
});

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/panels/{id}/circuits/reorder",
    tags: ["Electrical"],
    summary: "Reorder circuits in a panel atomically.",
    description:
      "Replaces sortOrder for every supplied circuit in a single D1 batch — either every row updates or none, eliminating the partial-application risk of parallel PATCHes (DVFLW-317).",
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: ReorderSchema } } },
    },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(CircuitSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Panel or circuit not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const { order } = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [panel] = await db
      .select()
      .from(schema.electricalPanels)
      .where(and(eq(schema.electricalPanels.id, id), eq(schema.electricalPanels.homeId, homeId)))
      .limit(1);
    if (!panel) throw notFound("Panel");

    // Reject duplicates up front — two rows with the same ID would let the
    // caller silently set conflicting values.
    const seen = new Set<string>();
    for (const entry of order) {
      if (seen.has(entry.id)) {
        throw new ApiError(422, "VALIDATION_ERROR", `Duplicate circuit ID: ${entry.id}`, {
          duplicateId: entry.id,
        });
      }
      seen.add(entry.id);
    }

    // Validate sortOrders are a permutation of [0..n-1]. Anything else
    // (gaps, duplicate positions, out-of-range values) is either a buggy
    // client or a forging attempt, and would leave stable-sort ties.
    const sortOrders = order.map((o) => o.sortOrder).sort((a, b) => a - b);
    for (let i = 0; i < sortOrders.length; i++) {
      if (sortOrders[i] !== i) {
        throw new ApiError(
          422,
          "VALIDATION_ERROR",
          `sortOrder values must be a permutation of [0..${order.length - 1}]`,
          { receivedSortOrders: order.map((o) => o.sortOrder) },
        );
      }
    }

    // Verify every targeted circuit belongs to this panel + home AND that
    // the caller sent every circuit in the panel. The full-set requirement
    // prevents a 1-entry reorder from being used to push another circuit's
    // stable position around without naming it.
    const ids = order.map((o) => o.id);
    const panelCircuitRows = await db
      .select({ id: schema.electricalCircuits.id })
      .from(schema.electricalCircuits)
      .where(
        and(
          eq(schema.electricalCircuits.panelId, id),
          eq(schema.electricalCircuits.homeId, homeId),
        ),
      );
    if (panelCircuitRows.length !== order.length) {
      throw new ApiError(
        422,
        "VALIDATION_ERROR",
        `Reorder must cover every circuit in the panel (got ${order.length}, expected ${panelCircuitRows.length})`,
        { panelCircuitCount: panelCircuitRows.length, suppliedCount: order.length },
      );
    }
    const validIds = new Set(panelCircuitRows.map((r) => r.id));
    const missing = ids.filter((cid) => !validIds.has(cid));
    if (missing.length > 0) {
      throw new ApiError(
        422,
        "VALIDATION_ERROR",
        `Some circuit IDs don't belong to this panel: ${missing.join(", ")}`,
        { invalidIds: missing },
      );
    }

    // db.batch serializes the UPDATE statements as a single SQLite
    // transaction inside D1's runtime — atomic across the whole reorder.
    const statements = order.map((o) =>
      db
        .update(schema.electricalCircuits)
        .set({ sortOrder: o.sortOrder })
        .where(
          and(
            eq(schema.electricalCircuits.id, o.id),
            eq(schema.electricalCircuits.panelId, id),
            eq(schema.electricalCircuits.homeId, homeId),
          ),
        ),
    );
    await db.batch(statements as [(typeof statements)[number], ...typeof statements]);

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
    if (roomIds !== undefined) {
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
