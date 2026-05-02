import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, desc, eq } from "drizzle-orm";
import { getDb, ser } from "../lib/db";
import { ApiError, notFound } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

/**
 * Verify a roomId (if provided) belongs to the same home as the keypad.
 * Without this, a member of home A could attach their keypad to a room in
 * home B since the FK only enforces row existence, not the home boundary.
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

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/keypads", homeMiddleware);
router.use("/v1/homes/:homeId/keypads/*", homeMiddleware);

const KeypadButtonSchema = z.object({
  button: z.string().min(1).max(50),
  action: z.string().max(500),
});

const KeypadResponseSchema = z
  .object({
    id: z.string(),
    controlSystemId: z.string(),
    homeId: z.string(),
    name: z.string(),
    roomId: z.string().nullable(),
    location: z.string().nullable(),
    manufacturer: z.string().nullable(),
    modelNumber: z.string().nullable(),
    buttons: z.array(KeypadButtonSchema),
    notes: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("ControlKeypad");

const CreateKeypadSchema = z.object({
  controlSystemId: z.string().min(1),
  name: z.string().min(1).max(200),
  roomId: z.string().nullable().optional(),
  location: z
    .string()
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
  buttons: z.array(KeypadButtonSchema).max(32).optional(),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateKeypadSchema = CreateKeypadSchema.partial().omit({ controlSystemId: true });

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
const ListQuerySchema = z.object({
  controlSystemId: z.string().min(1).optional(),
});

/**
 * Hydrate the JSON `buttons` column into a typed array. Defensive: a row
 * with a malformed JSON blob shouldn't 500 the entire list — log + return
 * an empty array so the UI keeps rendering.
 */
function rowToResponse(row: typeof schema.controlKeypads.$inferSelect) {
  let buttons: { button: string; action: string }[] = [];
  if (row.buttons) {
    try {
      const parsed = JSON.parse(row.buttons);
      if (Array.isArray(parsed)) {
        buttons = parsed
          .filter(
            (b): b is { button: string; action: string } =>
              b &&
              typeof b === "object" &&
              typeof b.button === "string" &&
              typeof b.action === "string",
          )
          .slice(0, 32);
      }
    } catch (err) {
      console.error("[keypads] failed to parse buttons JSON", { id: row.id, err });
    }
  }
  return ser({ ...row, buttons });
}

// ─── List ────────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/keypads",
    tags: ["Electrical"],
    summary: "List control-system keypads in the home.",
    description:
      "Optionally filter by `controlSystemId` so a ControlSystem card only fetches its own keypads instead of the whole home's set.",
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams, query: ListQuerySchema },
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: z.array(KeypadResponseSchema) } },
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const { controlSystemId } = c.req.valid("query");
    const db = getDb(c.env.DB);
    const where = controlSystemId
      ? and(
          eq(schema.controlKeypads.homeId, homeId),
          eq(schema.controlKeypads.controlSystemId, controlSystemId),
        )
      : eq(schema.controlKeypads.homeId, homeId);
    const rows = await db
      .select()
      .from(schema.controlKeypads)
      .where(where)
      .orderBy(desc(schema.controlKeypads.createdAt));
    return c.json(rows.map(rowToResponse));
  },
);

// ─── Create ──────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/keypads",
    tags: ["Electrical"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateKeypadSchema } } },
    },
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: KeypadResponseSchema } },
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Control system not found in this home" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);

    // Verify the parent control system belongs to this home — protects against
    // creating a keypad against another home's system if a homeId is forged.
    const [system] = await db
      .select({ id: schema.controlSystems.id })
      .from(schema.controlSystems)
      .where(
        and(
          eq(schema.controlSystems.id, body.controlSystemId),
          eq(schema.controlSystems.homeId, homeId),
        ),
      )
      .limit(1);
    if (!system) throw notFound("Control system");

    await assertRoomInHome(db, body.roomId, homeId);

    const id = crypto.randomUUID();
    const now = new Date();
    await db.insert(schema.controlKeypads).values({
      id,
      controlSystemId: body.controlSystemId,
      homeId,
      name: body.name,
      roomId: body.roomId ?? null,
      location: body.location ?? null,
      manufacturer: body.manufacturer ?? null,
      modelNumber: body.modelNumber ?? null,
      buttons: body.buttons ? JSON.stringify(body.buttons) : null,
      notes: body.notes ?? null,
      createdAt: now,
      updatedAt: now,
    });
    const [row] = await db
      .select()
      .from(schema.controlKeypads)
      .where(eq(schema.controlKeypads.id, id))
      .limit(1);
    if (!row) throw notFound("Keypad");
    return c.json(rowToResponse(row));
  },
);

// ─── Update ──────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/keypads/{id}",
    tags: ["Electrical"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdateKeypadSchema } } },
    },
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: KeypadResponseSchema } },
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);

    if (body.roomId !== undefined) {
      await assertRoomInHome(db, body.roomId, homeId);
    }

    const patch: Partial<typeof schema.controlKeypads.$inferInsert> = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.roomId !== undefined) patch.roomId = body.roomId;
    if (body.location !== undefined) patch.location = body.location;
    if (body.manufacturer !== undefined) patch.manufacturer = body.manufacturer;
    if (body.modelNumber !== undefined) patch.modelNumber = body.modelNumber;
    if (body.buttons !== undefined) patch.buttons = JSON.stringify(body.buttons);
    if (body.notes !== undefined) patch.notes = body.notes;
    if (Object.keys(patch).length === 0) {
      // No-op: just refetch and return the current row.
      const [row] = await db
        .select()
        .from(schema.controlKeypads)
        .where(and(eq(schema.controlKeypads.id, id), eq(schema.controlKeypads.homeId, homeId)))
        .limit(1);
      if (!row) throw notFound("Keypad");
      return c.json(rowToResponse(row));
    }

    await db
      .update(schema.controlKeypads)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(schema.controlKeypads.id, id), eq(schema.controlKeypads.homeId, homeId)));

    const [row] = await db
      .select()
      .from(schema.controlKeypads)
      .where(and(eq(schema.controlKeypads.id, id), eq(schema.controlKeypads.homeId, homeId)))
      .limit(1);
    if (!row) throw notFound("Keypad");
    return c.json(rowToResponse(row));
  },
);

// ─── Delete ──────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/keypads/{id}",
    tags: ["Electrical"],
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
      .delete(schema.controlKeypads)
      .where(and(eq(schema.controlKeypads.id, id), eq(schema.controlKeypads.homeId, homeId)));
    const changes = (result as { meta?: { changes?: number } })?.meta?.changes ?? 0;
    if (changes === 0) throw notFound("Keypad");
    return c.body(null, 204);
  },
);

export default router;
