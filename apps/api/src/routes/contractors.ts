import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, desc, eq, getTableColumns } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { notFound } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/contractors", homeMiddleware);
router.use("/v1/homes/:homeId/contractors/*", homeMiddleware);
router.use("/v1/homes/:homeId/tasks/:id/contractors", homeMiddleware);
router.use("/v1/homes/:homeId/inventory/:id/contractors", homeMiddleware);
router.use("/v1/homes/:homeId/maintenance/:id/contractors", homeMiddleware);
router.use("/v1/homes/:homeId/panels/:id/contractors", homeMiddleware);
router.use("/v1/homes/:homeId/cabinets/:id/contractors", homeMiddleware);
router.use("/v1/homes/:homeId/av/zones/:id/contractors", homeMiddleware);
router.use("/v1/homes/:homeId/control-systems/:id/contractors", homeMiddleware);

const EntityTypeEnum = z.enum([
  "task",
  "maintenance_item",
  "inventory_item",
  "electrical_panel",
  "lv_cabinet",
  "av_zone",
  "control_system",
]);

const ContractorSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    name: z.string(),
    company: z.string().nullable(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
    specialty: z.string().nullable(),
    notes: z.string().nullable(),
    lastServiceDate: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("Contractor");

const CreateSchema = z.object({
  name: z.string().min(1).max(200),
  company: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  phone: z
    .string()
    .max(50)
    .nullish()
    .transform((v) => v ?? undefined),
  email: z
    .string()
    .email()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  specialty: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  lastServiceDate: z.coerce
    .date()
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateSchema = CreateSchema.partial();

const LinkSchema = z
  .object({
    id: z.string(),
    contractorId: z.string(),
    entityType: EntityTypeEnum,
    entityId: z.string(),
    homeId: z.string(),
    createdAt: z.string(),
  })
  .openapi("ContractorLink");

const LinkedContractorSchema = ContractorSchema.extend({
  linkId: z.string(),
}).openapi("LinkedContractor");
const CreateLinkSchema = z.object({
  entityType: EntityTypeEnum,
  entityId: z.string(),
});

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });
const LinkParams = z.object({ homeId: z.string(), id: z.string(), lid: z.string() });

// ─── Contractors ───────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/contractors",
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(ContractorSchema) } },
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
      .from(schema.contractors)
      .where(eq(schema.contractors.homeId, homeId))
      .orderBy(desc(schema.contractors.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/contractors",
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: ContractorSchema } },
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
      .insert(schema.contractors)
      .values({ ...data, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/contractors/{id}/links",
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(LinkSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Contractor not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [contractor] = await db
      .select()
      .from(schema.contractors)
      .where(and(eq(schema.contractors.id, id), eq(schema.contractors.homeId, homeId)))
      .limit(1);
    if (!contractor) throw notFound("Contractor");
    const rows = await db
      .select()
      .from(schema.contractorLinks)
      .where(
        and(eq(schema.contractorLinks.contractorId, id), eq(schema.contractorLinks.homeId, homeId)),
      );
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/contractors/{id}",
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: { content: { "application/json": { schema: ContractorSchema } }, description: "OK" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [row] = await db
      .select()
      .from(schema.contractors)
      .where(and(eq(schema.contractors.id, id), eq(schema.contractors.homeId, homeId)))
      .limit(1);
    if (!row) throw notFound("Contractor");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/contractors/{id}",
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdateSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: ContractorSchema } }, description: "OK" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .update(schema.contractors)
      .set(data)
      .where(and(eq(schema.contractors.id, id), eq(schema.contractors.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Contractor");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/contractors/{id}",
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.contractors)
      .where(and(eq(schema.contractors.id, id), eq(schema.contractors.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Contractor");
    return c.body(null, 204);
  },
);

// ─── Contractor links ──────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/contractors/{id}/links",
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: CreateLinkSchema } } },
    },
    responses: {
      201: { content: { "application/json": { schema: LinkSchema } }, description: "Created" },
      404: { description: "Contractor not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const { entityType, entityId } = c.req.valid("json");
    const db = getDb(c.env.DB);

    const [contractor] = await db
      .select()
      .from(schema.contractors)
      .where(and(eq(schema.contractors.id, id), eq(schema.contractors.homeId, homeId)))
      .limit(1);
    if (!contractor) throw notFound("Contractor");

    const [row] = await db
      .insert(schema.contractorLinks)
      .values({ contractorId: id, entityType, entityId, homeId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/contractors/{id}/links/{lid}",
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: { params: LinkParams },
    responses: { 204: { description: "Deleted" }, 404: { description: "Not found" } },
  }),
  async (c) => {
    const { homeId, id, lid } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.contractorLinks)
      .where(
        and(
          eq(schema.contractorLinks.id, lid),
          eq(schema.contractorLinks.contractorId, id),
          eq(schema.contractorLinks.homeId, homeId),
        ),
      )
      .returning();
    if (!row) throw notFound("Link");
    return c.body(null, 204);
  },
);

// ─── Entity → Contractors lookup ───────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/tasks/{id}/contractors",
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(LinkedContractorSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const rows = await db
      .select({ ...getTableColumns(schema.contractors), linkId: schema.contractorLinks.id })
      .from(schema.contractors)
      .innerJoin(
        schema.contractorLinks,
        eq(schema.contractorLinks.contractorId, schema.contractors.id),
      )
      .where(
        and(
          eq(schema.contractors.homeId, homeId),
          eq(schema.contractorLinks.entityType, "task"),
          eq(schema.contractorLinks.entityId, id),
        ),
      );
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/inventory/{id}/contractors",
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(LinkedContractorSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const rows = await db
      .select({ ...getTableColumns(schema.contractors), linkId: schema.contractorLinks.id })
      .from(schema.contractors)
      .innerJoin(
        schema.contractorLinks,
        eq(schema.contractorLinks.contractorId, schema.contractors.id),
      )
      .where(
        and(
          eq(schema.contractors.homeId, homeId),
          eq(schema.contractorLinks.entityType, "inventory_item"),
          eq(schema.contractorLinks.entityId, id),
        ),
      );
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/maintenance/{id}/contractors",
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(LinkedContractorSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);
    const rows = await db
      .select({ ...getTableColumns(schema.contractors), linkId: schema.contractorLinks.id })
      .from(schema.contractors)
      .innerJoin(
        schema.contractorLinks,
        eq(schema.contractorLinks.contractorId, schema.contractors.id),
      )
      .where(
        and(
          eq(schema.contractors.homeId, homeId),
          eq(schema.contractorLinks.entityType, "maintenance_item"),
          eq(schema.contractorLinks.entityId, id),
        ),
      );
    return c.json(serMany(rows));
  },
);

function makeEntityContractorsRoute(path: string) {
  return createRoute({
    method: "get" as const,
    path,
    tags: ["Contractors"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(LinkedContractorSchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  });
}

async function entityContractorsHandler(
  c: {
    req: { valid: (k: "param") => { homeId: string; id: string } };
    env: { DB: D1Database };
    json: (v: unknown) => Response;
  },
  entityType: z.infer<typeof EntityTypeEnum>,
) {
  const { homeId, id } = c.req.valid("param");
  const db = getDb(c.env.DB);
  const rows = await db
    .select({ ...getTableColumns(schema.contractors), linkId: schema.contractorLinks.id })
    .from(schema.contractors)
    .innerJoin(
      schema.contractorLinks,
      eq(schema.contractorLinks.contractorId, schema.contractors.id),
    )
    .where(
      and(
        eq(schema.contractors.homeId, homeId),
        eq(schema.contractorLinks.entityType, entityType),
        eq(schema.contractorLinks.entityId, id),
      ),
    );
  return c.json(serMany(rows));
}

router.openapi(makeEntityContractorsRoute("/v1/homes/{homeId}/panels/{id}/contractors"), (c) =>
  entityContractorsHandler(c, "electrical_panel"),
);
router.openapi(makeEntityContractorsRoute("/v1/homes/{homeId}/cabinets/{id}/contractors"), (c) =>
  entityContractorsHandler(c, "lv_cabinet"),
);
router.openapi(makeEntityContractorsRoute("/v1/homes/{homeId}/av/zones/{id}/contractors"), (c) =>
  entityContractorsHandler(c, "av_zone"),
);
router.openapi(
  makeEntityContractorsRoute("/v1/homes/{homeId}/control-systems/{id}/contractors"),
  (c) => entityContractorsHandler(c, "control_system"),
);

export default router;
