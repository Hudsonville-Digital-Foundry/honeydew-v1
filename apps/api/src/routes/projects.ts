import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { notFound } from "../lib/errors";
import { notifyMemberActivity } from "../lib/notify";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/projects", homeMiddleware);
router.use("/v1/homes/:homeId/projects/*", homeMiddleware);

const ProjectStatusEnum = z.enum([
  "reported",
  "planning",
  "in_progress",
  "on_hold",
  "done",
  "cancelled",
]);

const ProjectTypeEnum = z.enum(["repair", "renovation", "other"]);

const ProjectSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    type: ProjectTypeEnum,
    name: z.string(),
    description: z.string().nullable(),
    status: ProjectStatusEnum,
    startDate: z.string().nullable(),
    targetDate: z.string().nullable(),
    completedAt: z.string().nullable(),
    notes: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("Project");

const PhaseSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    name: z.string(),
    position: z.number().int(),
    status: z.enum(["pending", "in_progress", "done"]),
    budgetCents: z.number().int().nullable(),
    spentOverrideCents: z.number().int().nullable(),
    startedAt: z.string().nullable(),
    completedAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("ProjectPhase");

const ExpenseSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    phaseId: z.string().nullable(),
    amountCents: z.number().int(),
    occurredAt: z.string(),
    description: z.string(),
    contractorId: z.string().nullable(),
    documentId: z.string().nullable(),
    createdAt: z.string(),
  })
  .openapi("ProjectExpense");

const LinkSchema = z
  .object({
    id: z.string(),
    projectId: z.string(),
    phaseId: z.string().nullable(),
    entityType: z.enum(["task", "contractor", "document", "inventory_item"]),
    entityId: z.string(),
    createdAt: z.string(),
  })
  .openapi("ProjectLink");

const ProjectSummarySchema = z
  .object({
    project: ProjectSchema,
    phaseCount: z.number().int(),
    currentPhase: z
      .object({
        id: z.string(),
        name: z.string(),
      })
      .nullable(),
    budgetCents: z.number().int(),
    spentCents: z.number().int(),
    linkCounts: z.object({
      task: z.number().int(),
      contractor: z.number().int(),
      document: z.number().int(),
      inventory_item: z.number().int(),
    }),
    redactedFinancials: z.boolean().optional(),
  })
  .openapi("ProjectSummary");

const ProjectFullSchema = z
  .object({
    project: ProjectSchema,
    phases: z.array(PhaseSchema.extend({ spentCents: z.number().int() })),
    expenses: z.array(ExpenseSchema),
    links: z.array(LinkSchema),
    redactedFinancials: z.boolean().optional(),
  })
  .openapi("ProjectFull");

const CreateSchema = z.object({
  type: ProjectTypeEnum.optional(),
  name: z.string().min(1).max(200),
  description: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  status: ProjectStatusEnum.optional(),
  initialPhases: z.array(z.string().min(1).max(200)).optional(),
});

const UpdateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).nullable().optional(),
  status: ProjectStatusEnum.optional(),
  startDate: z.string().nullable().optional(),
  targetDate: z.string().nullable().optional(),
  notes: z.string().max(10000).nullable().optional(),
});

const HomeIdParams = z.object({ homeId: z.string() });
const HomeIdWithIdParams = z.object({ homeId: z.string(), id: z.string() });

// ─── Helpers ────────────────────────────────────────────────────────────────

type ProjectRow = typeof schema.projects.$inferSelect;

async function buildProjectSummaries(db: ReturnType<typeof getDb>, rows: ProjectRow[]) {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

  const allPhases = await db
    .select()
    .from(schema.projectPhases)
    .where(inArray(schema.projectPhases.projectId, ids))
    .orderBy(asc(schema.projectPhases.position));

  const allExpenses = await db
    .select()
    .from(schema.projectExpenses)
    .where(inArray(schema.projectExpenses.projectId, ids));

  const allLinks = await db
    .select()
    .from(schema.projectLinks)
    .where(inArray(schema.projectLinks.projectId, ids));

  type Phase = (typeof allPhases)[number];
  type Expense = (typeof allExpenses)[number];
  type Link = (typeof allLinks)[number];

  const phasesByProject = new Map<string, Phase[]>();
  for (const ph of allPhases) {
    const arr = phasesByProject.get(ph.projectId) ?? [];
    arr.push(ph);
    phasesByProject.set(ph.projectId, arr);
  }

  const expensesByPhase = new Map<string, Expense[]>();
  for (const e of allExpenses) {
    if (!e.phaseId) continue;
    const phaseArr = expensesByPhase.get(e.phaseId) ?? [];
    phaseArr.push(e);
    expensesByPhase.set(e.phaseId, phaseArr);
  }

  const linksByProject = new Map<string, Link[]>();
  for (const l of allLinks) {
    const arr = linksByProject.get(l.projectId) ?? [];
    arr.push(l);
    linksByProject.set(l.projectId, arr);
  }

  return rows.map((p) => {
    const phases = phasesByProject.get(p.id) ?? [];
    const links = linksByProject.get(p.id) ?? [];

    let budgetCents = 0;
    let spentCents = 0;
    for (const ph of phases) {
      budgetCents += ph.budgetCents ?? 0;
      const phExp = expensesByPhase.get(ph.id);
      spentCents +=
        phExp && phExp.length > 0
          ? phExp.reduce((a, e) => a + e.amountCents, 0)
          : (ph.spentOverrideCents ?? 0);
    }

    const linkCounts = { task: 0, contractor: 0, document: 0, inventory_item: 0 };
    for (const l of links) {
      if (l.entityType === "task") linkCounts.task++;
      else if (l.entityType === "contractor") linkCounts.contractor++;
      else if (l.entityType === "document") linkCounts.document++;
      else if (l.entityType === "inventory_item") linkCounts.inventory_item++;
    }

    const currentPhase =
      phases.find((ph) => ph.status === "in_progress") ??
      phases.find((ph) => ph.status === "pending") ??
      null;

    return {
      project: ser(p),
      phaseCount: phases.length,
      currentPhase: currentPhase ? { id: currentPhase.id, name: currentPhase.name } : null,
      budgetCents,
      spentCents,
      linkCounts,
    };
  });
}

// ─── List ───────────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/projects",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      query: z.object({ type: ProjectTypeEnum.optional() }),
    },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(ProjectSummarySchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const { type } = c.req.valid("query");
    const db = getDb(c.env.DB);

    const whereClause = type
      ? and(eq(schema.projects.homeId, homeId), eq(schema.projects.type, type))
      : eq(schema.projects.homeId, homeId);

    const rows = await db
      .select()
      .from(schema.projects)
      .where(whereClause)
      .orderBy(desc(schema.projects.updatedAt));

    const summaries = await buildProjectSummaries(db, rows);
    // Zero out financial roll-ups for guests — every dollar amount on a
    // project is owner-private. Project metadata (name, status, phase
    // counts) stays visible so a guest can still see what's in flight.
    // The `redactedFinancials` flag lets the UI render "Hidden — owner
    // only" instead of a misleading $0 (DVFLW-325).
    const scrubbed =
      c.get("userRole") === "guest"
        ? summaries.map((s) => ({
            ...s,
            budgetCents: 0,
            spentCents: 0,
            redactedFinancials: true,
          }))
        : summaries;
    return c.json(scrubbed);
  },
);

// ─── List by link ───────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/projects/by-link",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      query: z.object({
        entityType: z.enum(["task", "contractor", "document", "inventory_item"]),
        entityId: z.string(),
      }),
    },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(ProjectSummarySchema) } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const { entityType, entityId } = c.req.valid("query");
    const db = getDb(c.env.DB);

    const linkRows = await db
      .select({ projectId: schema.projectLinks.projectId })
      .from(schema.projectLinks)
      .where(
        and(
          eq(schema.projectLinks.entityType, entityType),
          eq(schema.projectLinks.entityId, entityId),
        ),
      );

    const ids = linkRows.map((l) => l.projectId);
    if (ids.length === 0) return c.json([]);

    const rows = await db
      .select()
      .from(schema.projects)
      .where(and(eq(schema.projects.homeId, homeId), inArray(schema.projects.id, ids)))
      .orderBy(desc(schema.projects.updatedAt));

    const summaries = await buildProjectSummaries(db, rows);
    const scrubbed =
      c.get("userRole") === "guest"
        ? summaries.map((s) => ({
            ...s,
            budgetCents: 0,
            spentCents: 0,
            redactedFinancials: true,
          }))
        : summaries;
    return c.json(scrubbed);
  },
);

// ─── Create ─────────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/projects",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: ProjectSchema } },
        description: "Created",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);

    const type = body.type ?? "renovation";
    const status = body.status ?? (type === "renovation" ? "planning" : "reported");

    const [project] = await db
      .insert(schema.projects)
      .values({
        homeId,
        type,
        status,
        name: body.name,
        description: body.description ?? null,
      })
      .returning();

    if (!project) throw new Error("insert failed");

    if (body.initialPhases && body.initialPhases.length > 0) {
      await db.insert(schema.projectPhases).values(
        body.initialPhases.map((name, i) => ({
          projectId: project.id,
          name,
          position: i,
        })),
      );
    }

    const userId = c.get("userId");
    c.executionCtx.waitUntil(
      notifyMemberActivity(c.env, {
        actorUserId: userId,
        homeId,
        title: type === "repair" ? `New repair: ${project.name}` : `New project: ${project.name}`,
        link: `/projects/${project.id}`,
      }),
    );

    return c.json(ser(project), 201);
  },
);

// ─── Get full ────────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/projects/{id}",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdWithIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: ProjectFullSchema } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const db = getDb(c.env.DB);

    const [project] = await db
      .select()
      .from(schema.projects)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .limit(1);

    if (!project) throw notFound("Project");

    const phases = await db
      .select()
      .from(schema.projectPhases)
      .where(eq(schema.projectPhases.projectId, id))
      .orderBy(asc(schema.projectPhases.position));

    const expenses = await db
      .select()
      .from(schema.projectExpenses)
      .where(eq(schema.projectExpenses.projectId, id))
      .orderBy(desc(schema.projectExpenses.occurredAt));

    const links = await db
      .select()
      .from(schema.projectLinks)
      .where(eq(schema.projectLinks.projectId, id));

    const isGuest = c.get("userRole") === "guest";

    const phasesWithSpent = phases.map((ph) => {
      const phaseExpenses = expenses.filter((e) => e.phaseId === ph.id);
      const spentCents = isGuest
        ? 0
        : phaseExpenses.length > 0
          ? phaseExpenses.reduce((s, e) => s + e.amountCents, 0)
          : (ph.spentOverrideCents ?? 0);
      // budgetCents on the phase row is also financial — null it for guests
      // so even the "planned spend" line stays owner-private.
      const phaseSer = ser(ph);
      if (isGuest) phaseSer.budgetCents = null;
      return { ...phaseSer, spentCents };
    });

    return c.json({
      project: ser(project),
      phases: phasesWithSpent,
      // Empty expenses list for guests — every field on a project_expense
      // row is financial detail.
      expenses: isGuest ? [] : serMany(expenses),
      links: serMany(links),
      // Explicit signal so the UI can render a "Hidden — owner only" state
      // instead of a misleading $0/empty list (DVFLW-325).
      ...(isGuest ? { redactedFinancials: true as const } : {}),
    });
  },
);

// ─── Patch ───────────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/projects/{id}",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdWithIdParams,
      body: { content: { "application/json": { schema: UpdateSchema } } },
    },
    responses: {
      200: {
        content: { "application/json": { schema: ProjectSchema } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);

    const updates: Record<string, unknown> = { ...body };

    if (body.startDate !== undefined) {
      updates.startDate = body.startDate ? new Date(body.startDate) : null;
    }
    if (body.targetDate !== undefined) {
      updates.targetDate = body.targetDate ? new Date(body.targetDate) : null;
    }
    if (body.status === "done") {
      updates.completedAt = new Date();
    } else if (body.status !== undefined) {
      updates.completedAt = null;
    }

    const [updated] = await db
      .update(schema.projects)
      .set(updates)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .returning();

    if (!updated) throw notFound("Project");

    return c.json(ser(updated));
  },
);

// ─── Delete ──────────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/projects/{id}",
    tags: ["Projects"],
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

    const [deleted] = await db
      .delete(schema.projects)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .returning();

    if (!deleted) throw notFound("Project");

    return c.body(null, 204);
  },
);

// ─── Create Phase ────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/projects/{id}/phases",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ homeId: z.string(), id: z.string() }),
      body: {
        content: {
          "application/json": {
            schema: z.object({
              name: z.string().min(1),
              budgetCents: z.number().int().nullable().optional(),
            }),
          },
        },
      },
    },
    responses: {
      201: {
        content: { "application/json": { schema: z.unknown() } },
        description: "Created phase",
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

    const [project] = await db
      .select({ id: schema.projects.id })
      .from(schema.projects)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .limit(1);
    if (!project) throw notFound("Project");

    const existing = await db
      .select({ position: schema.projectPhases.position })
      .from(schema.projectPhases)
      .where(eq(schema.projectPhases.projectId, id))
      .orderBy(desc(schema.projectPhases.position))
      .limit(1);
    const nextPosition = existing.length > 0 ? existing[0].position + 1 : 0;

    const [phase] = await db
      .insert(schema.projectPhases)
      .values({
        projectId: id,
        name: body.name,
        position: nextPosition,
        budgetCents: body.budgetCents ?? null,
      })
      .returning();

    return c.json(ser(phase), 201);
  },
);

// ─── Update Phase ────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/projects/{id}/phases/{phaseId}",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ homeId: z.string(), id: z.string(), phaseId: z.string() }),
      body: {
        content: {
          "application/json": {
            schema: z.object({
              name: z.string().min(1).optional(),
              status: z.enum(["pending", "in_progress", "done"]).optional(),
              budgetCents: z.number().int().nullable().optional(),
              spentOverrideCents: z.number().int().nullable().optional(),
              startedAt: z.string().datetime().nullable().optional(),
              completedAt: z.string().datetime().nullable().optional(),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        content: { "application/json": { schema: z.unknown() } },
        description: "Updated phase",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, phaseId } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);

    const [project] = await db
      .select({ id: schema.projects.id })
      .from(schema.projects)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .limit(1);
    if (!project) throw notFound("Project");

    const updates: Record<string, unknown> = { ...body };
    if (body.startedAt !== undefined) {
      updates.startedAt = body.startedAt ? new Date(body.startedAt) : null;
    }
    if (body.completedAt !== undefined) {
      updates.completedAt = body.completedAt ? new Date(body.completedAt) : null;
    }
    // Status transitions own their own timestamps unless the caller is
    // setting them explicitly. Going backward (e.g. done -> pending) must
    // clear the matching timestamp so we never report stale dates.
    if (body.status === "done") {
      if (body.completedAt === undefined) updates.completedAt = new Date();
    } else if (body.status !== undefined && body.completedAt === undefined) {
      updates.completedAt = null;
    }
    if (body.status === "in_progress") {
      if (body.startedAt === undefined) updates.startedAt = new Date();
    } else if (body.status === "pending" && body.startedAt === undefined) {
      updates.startedAt = null;
    }

    const [updated] = await db
      .update(schema.projectPhases)
      .set(updates)
      .where(and(eq(schema.projectPhases.id, phaseId), eq(schema.projectPhases.projectId, id)))
      .returning();

    if (!updated) throw notFound("Phase");
    return c.json(ser(updated));
  },
);

// ─── Delete Phase ────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/projects/{id}/phases/{phaseId}",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ homeId: z.string(), id: z.string(), phaseId: z.string() }),
    },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, phaseId } = c.req.valid("param");
    const db = getDb(c.env.DB);

    const [project] = await db
      .select({ id: schema.projects.id })
      .from(schema.projects)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .limit(1);
    if (!project) throw notFound("Project");

    const [deleted] = await db
      .delete(schema.projectPhases)
      .where(and(eq(schema.projectPhases.id, phaseId), eq(schema.projectPhases.projectId, id)))
      .returning();

    if (!deleted) throw notFound("Phase");
    return c.body(null, 204);
  },
);

// ─── Reorder Phases ──────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/projects/{id}/phases/reorder",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ homeId: z.string(), id: z.string() }),
      body: {
        content: {
          "application/json": {
            schema: z.object({ phaseIds: z.array(z.string()) }),
          },
        },
      },
    },
    responses: {
      200: {
        content: { "application/json": { schema: z.unknown() } },
        description: "Updated phases",
      },
      400: { description: "Invalid phase id" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id } = c.req.valid("param");
    const { phaseIds } = c.req.valid("json");
    const db = getDb(c.env.DB);

    const [project] = await db
      .select({ id: schema.projects.id })
      .from(schema.projects)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .limit(1);
    if (!project) throw notFound("Project");

    const existing = await db
      .select({ id: schema.projectPhases.id })
      .from(schema.projectPhases)
      .where(eq(schema.projectPhases.projectId, id));
    const existingIds = new Set(existing.map((p) => p.id));
    const submittedIds = new Set(phaseIds);
    // Must be the exact same set — duplicates or omissions corrupt ordering.
    if (submittedIds.size !== phaseIds.length || submittedIds.size !== existingIds.size) {
      return c.json({ error: "phaseIds must include every phase exactly once" }, 400);
    }
    for (const pid of phaseIds) {
      if (!existingIds.has(pid)) {
        return c.json({ error: "Invalid phase id" }, 400);
      }
    }

    if (phaseIds.length > 0) {
      // Single CASE-WHEN UPDATE so positions land atomically; avoids partial
      // reorder if the request is interrupted mid-loop.
      await db.run(
        sql`update ${schema.projectPhases}
            set position = case ${schema.projectPhases.id}
              ${sql.join(
                phaseIds.map((pid, idx) => sql`when ${pid} then ${idx}`),
                sql` `,
              )}
            end
            where ${schema.projectPhases.projectId} = ${id}
              and ${schema.projectPhases.id} in (${sql.join(
                phaseIds.map((pid) => sql`${pid}`),
                sql`, `,
              )})`,
      );
    }

    const updated = await db
      .select()
      .from(schema.projectPhases)
      .where(eq(schema.projectPhases.projectId, id))
      .orderBy(asc(schema.projectPhases.position));

    return c.json(serMany(updated));
  },
);

// ─── Create Expense ──────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/projects/{id}/expenses",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ homeId: z.string(), id: z.string() }),
      body: {
        content: {
          "application/json": {
            schema: z.object({
              phaseId: z.string().nullable().optional(),
              amountCents: z.number().int(),
              occurredAt: z.string().datetime(),
              description: z.string().min(1),
              contractorId: z.string().nullable().optional(),
              documentId: z.string().nullable().optional(),
            }),
          },
        },
      },
    },
    responses: {
      201: {
        content: { "application/json": { schema: z.unknown() } },
        description: "Created expense",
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

    const [project] = await db
      .select({ id: schema.projects.id })
      .from(schema.projects)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .limit(1);
    if (!project) throw notFound("Project");

    if (body.phaseId) {
      const [phase] = await db
        .select({ id: schema.projectPhases.id })
        .from(schema.projectPhases)
        .where(
          and(eq(schema.projectPhases.id, body.phaseId), eq(schema.projectPhases.projectId, id)),
        )
        .limit(1);
      if (!phase) throw notFound("Phase");
    }

    const [expense] = await db
      .insert(schema.projectExpenses)
      .values({
        projectId: id,
        phaseId: body.phaseId ?? null,
        amountCents: body.amountCents,
        occurredAt: new Date(body.occurredAt),
        description: body.description,
        contractorId: body.contractorId ?? null,
        documentId: body.documentId ?? null,
      })
      .returning();

    return c.json(ser(expense), 201);
  },
);

// ─── Update Expense ──────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/projects/{id}/expenses/{expenseId}",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ homeId: z.string(), id: z.string(), expenseId: z.string() }),
      body: {
        content: {
          "application/json": {
            schema: z.object({
              phaseId: z.string().nullable().optional(),
              amountCents: z.number().int().optional(),
              occurredAt: z.string().datetime().optional(),
              description: z.string().min(1).optional(),
              contractorId: z.string().nullable().optional(),
              documentId: z.string().nullable().optional(),
            }),
          },
        },
      },
    },
    responses: {
      200: {
        content: { "application/json": { schema: z.unknown() } },
        description: "Updated expense",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, expenseId } = c.req.valid("param");
    const body = c.req.valid("json");
    const db = getDb(c.env.DB);

    const [project] = await db
      .select({ id: schema.projects.id })
      .from(schema.projects)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .limit(1);
    if (!project) throw notFound("Project");

    if (body.phaseId) {
      const [phase] = await db
        .select({ id: schema.projectPhases.id })
        .from(schema.projectPhases)
        .where(
          and(eq(schema.projectPhases.id, body.phaseId), eq(schema.projectPhases.projectId, id)),
        )
        .limit(1);
      if (!phase) throw notFound("Phase");
    }

    const updates: Record<string, unknown> = { ...body };
    if (body.occurredAt) updates.occurredAt = new Date(body.occurredAt);

    const [updated] = await db
      .update(schema.projectExpenses)
      .set(updates)
      .where(
        and(eq(schema.projectExpenses.id, expenseId), eq(schema.projectExpenses.projectId, id)),
      )
      .returning();

    if (!updated) throw notFound("Expense");
    return c.json(ser(updated));
  },
);

// ─── Delete Expense ──────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/projects/{id}/expenses/{expenseId}",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ homeId: z.string(), id: z.string(), expenseId: z.string() }),
    },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, expenseId } = c.req.valid("param");
    const db = getDb(c.env.DB);

    const [project] = await db
      .select({ id: schema.projects.id })
      .from(schema.projects)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .limit(1);
    if (!project) throw notFound("Project");

    const [deleted] = await db
      .delete(schema.projectExpenses)
      .where(
        and(eq(schema.projectExpenses.id, expenseId), eq(schema.projectExpenses.projectId, id)),
      )
      .returning();

    if (!deleted) throw notFound("Expense");
    return c.body(null, 204);
  },
);

// ─── Create Link (idempotent) ────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/projects/{id}/links",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ homeId: z.string(), id: z.string() }),
      body: {
        content: {
          "application/json": {
            schema: z.object({
              entityType: z.enum(["task", "contractor", "document", "inventory_item"]),
              entityId: z.string(),
              phaseId: z.string().nullable().optional(),
            }),
          },
        },
      },
    },
    responses: {
      201: {
        content: { "application/json": { schema: z.unknown() } },
        description: "Created (or existing) link",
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

    const [project] = await db
      .select({ id: schema.projects.id })
      .from(schema.projects)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .limit(1);
    if (!project) throw notFound("Project");

    const [link] = await db
      .insert(schema.projectLinks)
      .values({
        projectId: id,
        phaseId: body.phaseId ?? null,
        entityType: body.entityType,
        entityId: body.entityId,
      })
      .onConflictDoNothing({
        target: [
          schema.projectLinks.projectId,
          schema.projectLinks.entityType,
          schema.projectLinks.entityId,
        ],
      })
      .returning();

    if (link) return c.json(ser(link), 201);

    // Already exists — return the existing row
    const [existing] = await db
      .select()
      .from(schema.projectLinks)
      .where(
        and(
          eq(schema.projectLinks.projectId, id),
          eq(schema.projectLinks.entityType, body.entityType),
          eq(schema.projectLinks.entityId, body.entityId),
        ),
      )
      .limit(1);
    return c.json(ser(existing), 201);
  },
);

// ─── Delete Link ─────────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/projects/{id}/links/{linkId}",
    tags: ["Projects"],
    security: [{ bearerAuth: [] }],
    request: {
      params: z.object({ homeId: z.string(), id: z.string(), linkId: z.string() }),
    },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, id, linkId } = c.req.valid("param");
    const db = getDb(c.env.DB);

    const [project] = await db
      .select({ id: schema.projects.id })
      .from(schema.projects)
      .where(and(eq(schema.projects.id, id), eq(schema.projects.homeId, homeId)))
      .limit(1);
    if (!project) throw notFound("Project");

    const [deleted] = await db
      .delete(schema.projectLinks)
      .where(and(eq(schema.projectLinks.id, linkId), eq(schema.projectLinks.projectId, id)))
      .returning();

    if (!deleted) throw notFound("Link");
    return c.body(null, 204);
  },
);

export default router;
