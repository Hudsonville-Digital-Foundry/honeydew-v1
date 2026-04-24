import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, desc, eq } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { notFound } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/tasks", homeMiddleware);
router.use("/v1/homes/:homeId/tasks/*", homeMiddleware);

const StatusEnum = z.enum(["todo", "in_progress", "done", "cancelled"]);
const PriorityEnum = z.enum(["low", "medium", "high", "urgent"]);

const TaskSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    title: z.string(),
    description: z.string().nullable(),
    status: StatusEnum,
    priority: PriorityEnum,
    dueDate: z.string().nullable(),
    assignedTo: z.string().nullable(),
    completedAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("Task");

const CreateSchema = z.object({
  title: z.string().min(1).max(200),
  description: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  status: StatusEnum.nullish().transform((v) => v ?? undefined),
  priority: PriorityEnum.nullish().transform((v) => v ?? undefined),
  dueDate: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
  assignedTo: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateSchema = z.object({
  title: z
    .string()
    .min(1)
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  description: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  status: StatusEnum.nullish().transform((v) => v ?? undefined),
  priority: PriorityEnum.nullish().transform((v) => v ?? undefined),
  dueDate: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
  assignedTo: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  completedAt: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
});

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/tasks",
    tags: ["Tasks"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: { content: { "application/json": { schema: z.array(TaskSchema) } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const rows = await db
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.homeId, homeId))
      .orderBy(desc(schema.tasks.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/tasks",
    tags: ["Tasks"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateSchema } } },
    },
    responses: {
      201: { content: { "application/json": { schema: TaskSchema } }, description: "Created" },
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
      .insert(schema.tasks)
      .values({ ...data, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/tasks/{id}",
    tags: ["Tasks"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: { content: { "application/json": { schema: TaskSchema } }, description: "OK" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [row] = await db
      .select()
      .from(schema.tasks)
      .where(and(eq(schema.tasks.id, id), eq(schema.tasks.homeId, homeId)))
      .limit(1);
    if (!row) throw notFound("Task");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/tasks/{id}",
    tags: ["Tasks"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdateSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: TaskSchema } }, description: "OK" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .update(schema.tasks)
      .set(data)
      .where(and(eq(schema.tasks.id, id), eq(schema.tasks.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Task");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/tasks/{id}",
    tags: ["Tasks"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.tasks)
      .where(and(eq(schema.tasks.id, id), eq(schema.tasks.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Task");
    return c.body(null, 204);
  },
);

export default router;
