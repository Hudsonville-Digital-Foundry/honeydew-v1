import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, desc, eq, getTableColumns } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { notFound } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/plants", homeMiddleware);
router.use("/v1/homes/:homeId/plants/*", homeMiddleware);

const CareTypeEnum = z.enum([
  "water",
  "fertilize",
  "prune",
  "repot",
  "mow",
  "aerate",
  "weed",
  "harvest",
  "inspect",
  "other",
]);
const IntervalTypeEnum = z.enum(["days", "weeks", "months", "seasonal"]);
const SeasonEnum = z.enum(["spring", "summer", "fall", "winter"]);
const UnitEnum = z.enum(["lbs", "oz", "kg", "g", "count", "bunches", "other"]);

const PlantSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    name: z.string(),
    species: z.string().nullable(),
    type: z.string(),
    location: z.string().nullable(),
    roomId: z.string().nullable(),
    zone: z.string().nullable(),
    isEdible: z.boolean(),
    isFixture: z.boolean(),
    notes: z.string().nullable(),
    plantedAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("Plant");

const CreatePlantSchema = z.object({
  name: z.string().min(1).max(200),
  species: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  type: z.string().min(1).max(100),
  location: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  roomId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  zone: z
    .string()
    .max(50)
    .nullish()
    .transform((v) => v ?? undefined),
  isEdible: z
    .boolean()
    .nullish()
    .transform((v) => v ?? undefined),
  isFixture: z
    .boolean()
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  plantedAt: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdatePlantSchema = CreatePlantSchema.partial();

const CareScheduleSchema = z
  .object({
    id: z.string(),
    plantId: z.string(),
    careType: CareTypeEnum,
    intervalType: IntervalTypeEnum,
    intervalValue: z.number().int(),
    season: SeasonEnum.nullable(),
    assignedTo: z.string().nullable(),
    lastCompletedAt: z.string().nullable(),
    nextDueAt: z.string().nullable(),
    createdAt: z.string(),
  })
  .openapi("PlantCareSchedule");

const CreateScheduleSchema = z.object({
  careType: CareTypeEnum,
  intervalType: IntervalTypeEnum,
  intervalValue: z.number().int().positive(),
  season: SeasonEnum.nullish().transform((v) => v ?? undefined),
  assignedTo: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  nextDueAt: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateScheduleSchema = CreateScheduleSchema.partial().extend({
  lastCompletedAt: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
});

const CompletionSchema = z
  .object({
    id: z.string(),
    scheduleId: z.string(),
    completedById: z.string(),
    completedAt: z.string(),
    notes: z.string().nullable(),
  })
  .openapi("PlantCareCompletion");
const CreateCompletionSchema = z.object({
  completedAt: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
});

const HarvestSchema = z
  .object({
    id: z.string(),
    plantId: z.string(),
    harvestedById: z.string(),
    harvestedAt: z.string(),
    quantity: z.number().nullable(),
    unit: UnitEnum.nullable(),
    notes: z.string().nullable(),
  })
  .openapi("Harvest");
const CreateHarvestSchema = z.object({
  harvestedAt: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
  quantity: z
    .number()
    .min(0)
    .nullish()
    .transform((v) => v ?? undefined),
  unit: UnitEnum.nullish().transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
});

const TaskStatusEnum = z.enum(["todo", "in_progress", "done", "cancelled"]);
const TaskPriorityEnum = z.enum(["low", "medium", "high", "urgent"]);
const TaskSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    title: z.string(),
    description: z.string().nullable(),
    status: TaskStatusEnum,
    priority: TaskPriorityEnum,
    dueDate: z.string().nullable(),
    assignedTo: z.string().nullable(),
    completedAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("PlantTaskTask");

const PlantTaskLinkSchema = z
  .object({
    id: z.string(),
    plantId: z.string(),
    taskId: z.string(),
    homeId: z.string(),
    createdAt: z.string(),
  })
  .openapi("PlantTaskLink");

const CreatePlantTaskSchema = z.object({
  taskId: z.string(),
});

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
const ScheduleParams = z.object({ homeId: z.string(), id: z.string(), sid: z.string() });
const HarvestParams = z.object({ homeId: z.string(), id: z.string(), hid: z.string() });
const PlantTaskParams = z.object({ homeId: z.string(), id: z.string(), linkId: z.string() });

// ─── Plants CRUD ───────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/plants",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: { content: { "application/json": { schema: z.array(PlantSchema) } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const rows = await db
      .select()
      .from(schema.plants)
      .where(eq(schema.plants.homeId, homeId))
      .orderBy(desc(schema.plants.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/plants",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreatePlantSchema } } },
    },
    responses: {
      201: { content: { "application/json": { schema: PlantSchema } }, description: "Created" },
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
      .insert(schema.plants)
      .values({ ...data, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

// Overdue summary — lists plant IDs that have at least one overdue linked task.
// Must be registered BEFORE the /plants/{id} singleton routes so the literal
// path takes precedence.
const PlantOverdueSummarySchema = z.object({ plantId: z.string() }).openapi("PlantOverdueSummary");

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/plants/overdue-summary",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(PlantOverdueSummarySchema) } },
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
      .select({
        plantId: schema.plantTasks.plantId,
        dueDate: schema.tasks.dueDate,
        status: schema.tasks.status,
      })
      .from(schema.plantTasks)
      .innerJoin(schema.tasks, eq(schema.tasks.id, schema.plantTasks.taskId))
      .where(eq(schema.plantTasks.homeId, homeId));

    const now = new Date();
    const overdue = new Set<string>();
    for (const r of rows) {
      if (
        r.dueDate &&
        new Date(r.dueDate).getTime() < now.getTime() &&
        r.status !== "done" &&
        r.status !== "cancelled"
      ) {
        overdue.add(r.plantId);
      }
    }
    return c.json([...overdue].map((plantId) => ({ plantId })));
  },
);

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/plants/{id}",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: { content: { "application/json": { schema: PlantSchema } }, description: "OK" },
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
      .from(schema.plants)
      .where(and(eq(schema.plants.id, id), eq(schema.plants.homeId, homeId)))
      .limit(1);
    if (!row) throw notFound("Plant");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/plants/{id}",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdatePlantSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: PlantSchema } }, description: "OK" },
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
      .update(schema.plants)
      .set(data)
      .where(and(eq(schema.plants.id, id), eq(schema.plants.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Plant");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/plants/{id}",
    tags: ["Plants"],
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
      .delete(schema.plants)
      .where(and(eq(schema.plants.id, id), eq(schema.plants.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Plant");
    return c.body(null, 204);
  },
);

// ─── Care schedules ────────────────────────────────────────────────────────

async function ensurePlant(c: { env: AppEnv["Bindings"] }, homeId: string, plantId: string) {
  const db = getDb(c.env.DB);
  const [plant] = await db
    .select()
    .from(schema.plants)
    .where(and(eq(schema.plants.id, plantId), eq(schema.plants.homeId, homeId)))
    .limit(1);
  if (!plant) throw notFound("Plant");
}

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/plants/{id}/care-schedules",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(CareScheduleSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Plant not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    await ensurePlant(c, homeId, id);
    const db = getDb(c.env.DB);
    const rows = await db
      .select()
      .from(schema.plantCareSchedules)
      .where(eq(schema.plantCareSchedules.plantId, id));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/plants/{id}/care-schedules",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: CreateScheduleSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: CareScheduleSchema } },
        description: "Created",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Plant not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    await ensurePlant(c, homeId, id);
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .insert(schema.plantCareSchedules)
      .values({ ...data, plantId: id })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/plants/{id}/care-schedules/{sid}",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: {
      params: ScheduleParams,
      body: { content: { "application/json": { schema: UpdateScheduleSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: CareScheduleSchema } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id, sid } = c.req.valid("param");
    await ensurePlant(c, homeId, id);
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .update(schema.plantCareSchedules)
      .set(data)
      .where(and(eq(schema.plantCareSchedules.id, sid), eq(schema.plantCareSchedules.plantId, id)))
      .returning();
    if (!row) throw notFound("Care schedule");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/plants/{id}/care-schedules/{sid}",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: { params: ScheduleParams },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, sid } = c.req.valid("param");
    await ensurePlant(c, homeId, id);
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.plantCareSchedules)
      .where(and(eq(schema.plantCareSchedules.id, sid), eq(schema.plantCareSchedules.plantId, id)))
      .returning();
    if (!row) throw notFound("Care schedule");
    return c.body(null, 204);
  },
);

// ─── Care completions (sub-sub-resource) ───────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/plants/{id}/care-schedules/{sid}/completions",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: {
      params: ScheduleParams,
      body: { content: { "application/json": { schema: CreateCompletionSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: CompletionSchema } },
        description: "Created",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id, sid } = c.req.valid("param");
    await ensurePlant(c, homeId, id);
    const data = c.req.valid("json");
    const userId = c.get("userId");
    const db = getDb(c.env.DB);

    const [schedule] = await db
      .select()
      .from(schema.plantCareSchedules)
      .where(and(eq(schema.plantCareSchedules.id, sid), eq(schema.plantCareSchedules.plantId, id)))
      .limit(1);
    if (!schedule) throw notFound("Care schedule");

    const [row] = await db
      .insert(schema.plantCareCompletions)
      .values({ ...data, scheduleId: sid, completedById: userId })
      .returning();
    if (!row) throw new Error("insert failed");

    await db
      .update(schema.plantCareSchedules)
      .set({ lastCompletedAt: row.completedAt })
      .where(eq(schema.plantCareSchedules.id, sid));

    return c.json(ser(row), 201);
  },
);

// ─── Harvests ──────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/plants/{id}/harvests",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(HarvestSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Plant not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    await ensurePlant(c, homeId, id);
    const db = getDb(c.env.DB);
    const rows = await db
      .select()
      .from(schema.harvests)
      .where(eq(schema.harvests.plantId, id))
      .orderBy(desc(schema.harvests.harvestedAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/plants/{id}/harvests",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: CreateHarvestSchema } } },
    },
    responses: {
      201: { content: { "application/json": { schema: HarvestSchema } }, description: "Created" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Plant not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    await ensurePlant(c, homeId, id);
    const data = c.req.valid("json");
    const userId = c.get("userId");
    const db = getDb(c.env.DB);
    const [row] = await db
      .insert(schema.harvests)
      .values({ ...data, plantId: id, harvestedById: userId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/plants/{id}/harvests/{hid}",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: { params: HarvestParams },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, hid } = c.req.valid("param");
    await ensurePlant(c, homeId, id);
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.harvests)
      .where(and(eq(schema.harvests.id, hid), eq(schema.harvests.plantId, id)))
      .returning();
    if (!row) throw notFound("Harvest");
    return c.body(null, 204);
  },
);

// ─── Plant tasks ───────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/plants/{id}/tasks",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(TaskSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Plant not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    await ensurePlant(c, homeId, id);
    const db = getDb(c.env.DB);
    const rows = await db
      .select(getTableColumns(schema.tasks))
      .from(schema.tasks)
      .innerJoin(schema.plantTasks, eq(schema.plantTasks.taskId, schema.tasks.id))
      .where(eq(schema.plantTasks.plantId, id));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/plants/{id}/tasks",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: CreatePlantTaskSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: PlantTaskLinkSchema } },
        description: "Created",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    await ensurePlant(c, homeId, id);
    const { taskId } = c.req.valid("json");
    const db = getDb(c.env.DB);

    const [task] = await db
      .select()
      .from(schema.tasks)
      .where(and(eq(schema.tasks.id, taskId), eq(schema.tasks.homeId, homeId)))
      .limit(1);
    if (!task) throw notFound("Task");

    const [row] = await db
      .insert(schema.plantTasks)
      .values({ plantId: id, taskId, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/plants/{id}/tasks/{linkId}",
    tags: ["Plants"],
    security: [{ bearerAuth: [] }],
    request: { params: PlantTaskParams },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, linkId } = c.req.valid("param");
    await ensurePlant(c, homeId, id);
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.plantTasks)
      .where(and(eq(schema.plantTasks.id, linkId), eq(schema.plantTasks.plantId, id)))
      .returning();
    if (!row) throw notFound("Plant task");
    return c.body(null, 204);
  },
);

export default router;
