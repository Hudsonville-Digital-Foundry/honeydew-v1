import { type CarePlanPreset, getPresetBySlug } from "@honeydew/core";
import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, ser, serMany } from "../lib/db";
import { conflict, notFound } from "../lib/errors";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/care-plans", homeMiddleware);
router.use("/v1/homes/:homeId/care-plans/*", homeMiddleware);

// ─── Common enums ──────────────────────────────────────────────────────────

const IntervalTypeEnum = z.enum(["days", "weeks", "months", "seasonal"]);
const SeasonEnum = z.enum(["spring", "summer", "fall", "winter"]);

// ─── Helpers ───────────────────────────────────────────────────────────────

function computeNextDueAt(
  intervalType: "days" | "weeks" | "months" | "seasonal",
  intervalValue: number,
  season: "spring" | "summer" | "fall" | "winter" | null | undefined,
  now: Date = new Date(),
): Date {
  if (intervalType === "seasonal" && season) {
    const year = now.getUTCFullYear();
    const seasonStart: Record<string, Date> = {
      spring: new Date(Date.UTC(year, 2, 20)),
      summer: new Date(Date.UTC(year, 5, 21)),
      fall: new Date(Date.UTC(year, 8, 22)),
      winter: new Date(Date.UTC(year, 11, 21)),
    };
    let target = seasonStart[season];
    if (target.getTime() < now.getTime()) {
      target = new Date(Date.UTC(year + 1, target.getUTCMonth(), target.getUTCDate()));
    }
    return target;
  }
  const ms = (() => {
    switch (intervalType) {
      case "days":
        return intervalValue * 24 * 60 * 60 * 1000;
      case "weeks":
        return intervalValue * 7 * 24 * 60 * 60 * 1000;
      case "months":
        return intervalValue * 30 * 24 * 60 * 60 * 1000;
      default:
        return 0;
    }
  })();
  return new Date(now.getTime() + ms);
}

async function createInstallationItems(
  db: ReturnType<typeof getDb>,
  args: {
    installationId: string;
    homeId: string;
    userId: string;
    defaultPlantId: string | undefined;
    defaultContractorId: string | undefined;
    steps: Array<{
      title: string;
      description?: string | null;
      category?: string | null;
      intervalType: "days" | "weeks" | "months" | "seasonal";
      intervalValue: number;
      season?: "spring" | "summer" | "fall" | "winter" | null;
      needsPlant: boolean;
    }>;
  },
) {
  const now = new Date();
  for (const step of args.steps) {
    const [item] = await db
      .insert(schema.maintenanceItems)
      .values({
        homeId: args.homeId,
        title: step.title,
        description: step.description ?? null,
        category: step.category ?? null,
        intervalType: step.intervalType,
        intervalValue: step.intervalValue,
        season: step.season ?? null,
        nextDueAt: computeNextDueAt(
          step.intervalType,
          step.intervalValue,
          step.season ?? null,
          now,
        ),
        assignedTo: args.userId,
        contractorId: args.defaultContractorId ?? null,
        installationId: args.installationId,
      })
      .returning();
    if (!item) continue;
    if (step.needsPlant && args.defaultPlantId) {
      // onConflictDoNothing so re-running install after a partial failure
      // doesn't error on the (itemId, plantId) unique constraint.
      await db
        .insert(schema.maintenanceItemPlants)
        .values({
          itemId: item.id,
          plantId: args.defaultPlantId,
          homeId: args.homeId,
        })
        .onConflictDoNothing();
    }
  }
}

// ─── Schemas ───────────────────────────────────────────────────────────────

const InstallationSchema = z
  .object({
    id: z.string(),
    homeId: z.string(),
    planId: z.string().nullable(),
    presetSlug: z.string().nullable(),
    installedAt: z.string(),
    installedById: z.string(),
    defaultPlantId: z.string().nullable(),
    defaultContractorId: z.string().nullable(),
    notes: z.string().nullable(),
  })
  .openapi("CarePlanInstallation");

const CarePlanSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    category: z.string(),
    applicableZonesMin: z.number().nullable(),
    applicableZonesMax: z.number().nullable(),
    isPreset: z.boolean(),
    presetSlug: z.string().nullable(),
    homeId: z.string().nullable(),
    createdById: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi("CarePlan");

const CreateCarePlanSchema = z.object({
  name: z.string().min(1).max(200),
  description: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  category: z.string().min(1).max(50),
  applicableZonesMin: z
    .number()
    .int()
    .min(1)
    .max(13)
    .nullish()
    .transform((v) => v ?? undefined),
  applicableZonesMax: z
    .number()
    .int()
    .min(1)
    .max(13)
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateCarePlanSchema = CreateCarePlanSchema.partial();

const CarePlanStepSchema = z
  .object({
    id: z.string(),
    planId: z.string(),
    order: z.number(),
    title: z.string(),
    description: z.string().nullable(),
    intervalType: IntervalTypeEnum,
    intervalValue: z.number(),
    season: SeasonEnum.nullable(),
    estimatedMinutes: z.number().nullable(),
    notes: z.string().nullable(),
    needsPlant: z.boolean(),
    category: z.string().nullable(),
    createdAt: z.string(),
  })
  .openapi("CarePlanStep");

const CreateCarePlanStepSchema = z.object({
  order: z.number().int().min(0),
  title: z.string().min(1).max(200),
  description: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  intervalType: IntervalTypeEnum,
  intervalValue: z.number().int().min(1),
  season: SeasonEnum.nullish().transform((v) => v ?? undefined),
  estimatedMinutes: z
    .number()
    .int()
    .min(1)
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
  needsPlant: z.boolean().default(false),
  category: z
    .string()
    .max(50)
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateCarePlanStepSchema = CreateCarePlanStepSchema.partial();
const ReorderStepsSchema = z.object({ orderedIds: z.array(z.string()).min(1) });

const MaterialSchema = z
  .object({
    id: z.string(),
    stepId: z.string(),
    name: z.string(),
    brand: z.string().nullable(),
    quantity: z.number().nullable(),
    unit: z.string().nullable(),
    notes: z.string().nullable(),
    purchaseLink: z.string().nullable(),
    inventoryItemId: z.string().nullable(),
  })
  .openapi("CarePlanStepMaterial");

const CreateMaterialSchema = z.object({
  name: z.string().min(1).max(200),
  brand: z
    .string()
    .max(200)
    .nullish()
    .transform((v) => v ?? undefined),
  quantity: z
    .number()
    .min(0)
    .nullish()
    .transform((v) => v ?? undefined),
  unit: z
    .string()
    .max(50)
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(2000)
    .nullish()
    .transform((v) => v ?? undefined),
  purchaseLink: z
    .string()
    .url()
    .max(500)
    .nullish()
    .transform((v) => v ?? undefined),
  inventoryItemId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
});
const UpdateMaterialSchema = CreateMaterialSchema.partial();

const InstallPresetSchema = z.object({
  slug: z.string().min(1),
  defaultPlantId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  defaultContractorId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
});

const InstallCustomSchema = z.object({
  planId: z.string().min(1),
  defaultPlantId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  defaultContractorId: z
    .string()
    .nullish()
    .transform((v) => v ?? undefined),
  notes: z
    .string()
    .max(5000)
    .nullish()
    .transform((v) => v ?? undefined),
});

// ─── Param schemas ─────────────────────────────────────────────────────────

const HomeIdParams = z.object({ homeId: z.string() });
const InstallationParams = z.object({ homeId: z.string(), installationId: z.string() });
const PlanParams = z.object({ homeId: z.string(), planId: z.string() });
const StepParams = z.object({ homeId: z.string(), planId: z.string(), stepId: z.string() });
const MaterialParams = z.object({
  homeId: z.string(),
  planId: z.string(),
  stepId: z.string(),
  materialId: z.string(),
});

// ─── Internal helpers ──────────────────────────────────────────────────────

async function ensurePlan(c: { env: AppEnv["Bindings"] }, homeId: string, planId: string) {
  const db = getDb(c.env.DB);
  const [plan] = await db
    .select()
    .from(schema.carePlans)
    .where(and(eq(schema.carePlans.id, planId), eq(schema.carePlans.homeId, homeId)))
    .limit(1);
  if (!plan) throw notFound("Care plan");
  return plan;
}

async function ensureStep(
  c: { env: AppEnv["Bindings"] },
  homeId: string,
  planId: string,
  stepId: string,
) {
  await ensurePlan(c, homeId, planId);
  const db = getDb(c.env.DB);
  const [step] = await db
    .select()
    .from(schema.carePlanSteps)
    .where(and(eq(schema.carePlanSteps.id, stepId), eq(schema.carePlanSteps.planId, planId)))
    .limit(1);
  if (!step) throw notFound("Care plan step");
  return step;
}

// ─── Installations: list + detail ──────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/care-plans/installations",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(InstallationSchema) } },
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
      .from(schema.homeCarePlanInstallations)
      .where(eq(schema.homeCarePlanInstallations.homeId, homeId))
      .orderBy(desc(schema.homeCarePlanInstallations.installedAt));
    return c.json(serMany(rows));
  },
);

const InstallationDetailSchema = z
  .object({
    installation: InstallationSchema,
    presetData: z.any().nullable(),
    customPlan: z
      .object({
        plan: CarePlanSchema,
        steps: z.array(CarePlanStepSchema),
        materials: z.array(MaterialSchema),
      })
      .nullable(),
    generatedItems: z.array(z.any()),
  })
  .openapi("CarePlanInstallationDetail");

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/care-plans/installations/{installationId}",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: { params: InstallationParams },
    responses: {
      200: {
        content: { "application/json": { schema: InstallationDetailSchema } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, installationId } = c.req.valid("param");
    const db = getDb(c.env.DB);

    const [installation] = await db
      .select()
      .from(schema.homeCarePlanInstallations)
      .where(
        and(
          eq(schema.homeCarePlanInstallations.id, installationId),
          eq(schema.homeCarePlanInstallations.homeId, homeId),
        ),
      )
      .limit(1);
    if (!installation) throw notFound("Installation");

    let presetData: CarePlanPreset | null = null;
    if (installation.presetSlug) {
      presetData = getPresetBySlug(installation.presetSlug) ?? null;
    }

    let customPlan: {
      plan: Record<string, unknown>;
      steps: Record<string, unknown>[];
      materials: Record<string, unknown>[];
    } | null = null;
    if (installation.planId) {
      const [plan] = await db
        .select()
        .from(schema.carePlans)
        .where(eq(schema.carePlans.id, installation.planId))
        .limit(1);
      if (plan) {
        const steps = await db
          .select()
          .from(schema.carePlanSteps)
          .where(eq(schema.carePlanSteps.planId, plan.id))
          .orderBy(schema.carePlanSteps.order);
        const stepIds = steps.map((s) => s.id);
        const materials =
          stepIds.length > 0
            ? await db
                .select()
                .from(schema.carePlanStepMaterials)
                .where(inArray(schema.carePlanStepMaterials.stepId, stepIds))
            : [];
        customPlan = {
          plan: ser(plan),
          steps: serMany(steps),
          materials: serMany(materials),
        };
      }
    }

    const generatedItems = await db
      .select()
      .from(schema.maintenanceItems)
      .where(
        and(
          eq(schema.maintenanceItems.installationId, installationId),
          eq(schema.maintenanceItems.homeId, homeId),
        ),
      )
      .orderBy(schema.maintenanceItems.nextDueAt);

    return c.json({
      installation: ser(installation),
      presetData,
      customPlan,
      generatedItems: serMany(generatedItems),
    });
  },
);

// ─── Custom plan CRUD ──────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/care-plans/custom",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams },
    responses: {
      200: {
        content: { "application/json": { schema: z.array(CarePlanSchema) } },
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
      .from(schema.carePlans)
      .where(and(eq(schema.carePlans.homeId, homeId), eq(schema.carePlans.isPreset, false)))
      .orderBy(desc(schema.carePlans.createdAt));
    return c.json(serMany(rows));
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/care-plans/custom",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: CreateCarePlanSchema } } },
    },
    responses: {
      201: { content: { "application/json": { schema: CarePlanSchema } }, description: "Created" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const data = c.req.valid("json");
    const userId = c.get("userId");
    const db = getDb(c.env.DB);
    const [row] = await db
      .insert(schema.carePlans)
      .values({ ...data, homeId, isPreset: false, createdById: userId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

const CustomPlanDetailSchema = z
  .object({
    plan: CarePlanSchema,
    steps: z.array(CarePlanStepSchema),
    materials: z.array(MaterialSchema),
  })
  .openapi("CarePlanCustomDetail");

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/care-plans/custom/{planId}",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: { params: PlanParams },
    responses: {
      200: {
        content: { "application/json": { schema: CustomPlanDetailSchema } },
        description: "OK",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, planId } = c.req.valid("param");
    const plan = await ensurePlan(c, homeId, planId);
    const db = getDb(c.env.DB);

    const steps = await db
      .select()
      .from(schema.carePlanSteps)
      .where(eq(schema.carePlanSteps.planId, planId))
      .orderBy(schema.carePlanSteps.order);
    const stepIds = steps.map((s) => s.id);
    const materials =
      stepIds.length > 0
        ? await db
            .select()
            .from(schema.carePlanStepMaterials)
            .where(inArray(schema.carePlanStepMaterials.stepId, stepIds))
        : [];
    return c.json({
      plan: ser(plan),
      steps: serMany(steps),
      materials: serMany(materials),
    });
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/care-plans/custom/{planId}",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: {
      params: PlanParams,
      body: { content: { "application/json": { schema: UpdateCarePlanSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: CarePlanSchema } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, planId } = c.req.valid("param");
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .update(schema.carePlans)
      .set(data)
      .where(and(eq(schema.carePlans.id, planId), eq(schema.carePlans.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Care plan");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/care-plans/custom/{planId}",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: { params: PlanParams },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      409: { description: "Plan has active installations" },
    },
  }),
  async (c) => {
    const { homeId, planId } = c.req.valid("param");
    await ensurePlan(c, homeId, planId);
    const db = getDb(c.env.DB);

    const [existingInstall] = await db
      .select({ id: schema.homeCarePlanInstallations.id })
      .from(schema.homeCarePlanInstallations)
      .where(eq(schema.homeCarePlanInstallations.planId, planId))
      .limit(1);
    if (existingInstall) throw conflict("Plan has active installations.");

    const [row] = await db
      .delete(schema.carePlans)
      .where(and(eq(schema.carePlans.id, planId), eq(schema.carePlans.homeId, homeId)))
      .returning();
    if (!row) throw notFound("Care plan");
    return c.body(null, 204);
  },
);

// ─── Steps CRUD + reorder ──────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/care-plans/custom/{planId}/steps",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: {
      params: PlanParams,
      body: { content: { "application/json": { schema: CreateCarePlanStepSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: CarePlanStepSchema } },
        description: "Created",
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, planId } = c.req.valid("param");
    await ensurePlan(c, homeId, planId);
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .insert(schema.carePlanSteps)
      .values({ ...data, planId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/care-plans/custom/{planId}/steps/{stepId}",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: {
      params: StepParams,
      body: { content: { "application/json": { schema: UpdateCarePlanStepSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: CarePlanStepSchema } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, planId, stepId } = c.req.valid("param");
    await ensurePlan(c, homeId, planId);
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .update(schema.carePlanSteps)
      .set(data)
      .where(and(eq(schema.carePlanSteps.id, stepId), eq(schema.carePlanSteps.planId, planId)))
      .returning();
    if (!row) throw notFound("Care plan step");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/care-plans/custom/{planId}/steps/{stepId}",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: { params: StepParams },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, planId, stepId } = c.req.valid("param");
    await ensurePlan(c, homeId, planId);
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.carePlanSteps)
      .where(and(eq(schema.carePlanSteps.id, stepId), eq(schema.carePlanSteps.planId, planId)))
      .returning();
    if (!row) throw notFound("Care plan step");
    return c.body(null, 204);
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/care-plans/custom/{planId}/steps/reorder",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: {
      params: PlanParams,
      body: { content: { "application/json": { schema: ReorderStepsSchema } } },
    },
    responses: {
      204: { description: "Reordered" },
      400: { description: "orderedIds doesn't match plan's steps" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, planId } = c.req.valid("param");
    await ensurePlan(c, homeId, planId);
    const { orderedIds } = c.req.valid("json");
    const db = getDb(c.env.DB);
    const existing = await db
      .select({ id: schema.carePlanSteps.id })
      .from(schema.carePlanSteps)
      .where(eq(schema.carePlanSteps.planId, planId));
    const existingIds = new Set(existing.map((s) => s.id));
    const orderedSet = new Set(orderedIds);
    if (
      orderedIds.length !== existingIds.size ||
      orderedSet.size !== orderedIds.length ||
      [...existingIds].some((id) => !orderedSet.has(id))
    ) {
      return c.json({ error: "orderedIds must contain all step IDs for this plan" }, 400);
    }
    // Batch the N updates so they execute atomically on D1 instead of N
    // sequential round trips (and partial failure leaving the order
    // half-applied). Drizzle's db.batch requires at least one statement.
    const statements = orderedIds
      .map((id, i) =>
        id
          ? db
              .update(schema.carePlanSteps)
              .set({ order: i })
              .where(and(eq(schema.carePlanSteps.id, id), eq(schema.carePlanSteps.planId, planId)))
          : null,
      )
      .filter((s): s is NonNullable<typeof s> => s !== null);
    if (statements.length > 0) {
      await db.batch(statements as [(typeof statements)[number], ...typeof statements]);
    }
    return c.body(null, 204);
  },
);

// ─── Material CRUD ─────────────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/care-plans/custom/{planId}/steps/{stepId}/materials",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: {
      params: StepParams,
      body: { content: { "application/json": { schema: CreateMaterialSchema } } },
    },
    responses: {
      201: { content: { "application/json": { schema: MaterialSchema } }, description: "Created" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, planId, stepId } = c.req.valid("param");
    await ensureStep(c, homeId, planId, stepId);
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .insert(schema.carePlanStepMaterials)
      .values({ ...data, stepId })
      .returning();
    if (!row) throw new Error("insert failed");
    return c.json(ser(row), 201);
  },
);

router.openapi(
  createRoute({
    method: "patch",
    path: "/v1/homes/{homeId}/care-plans/custom/{planId}/steps/{stepId}/materials/{materialId}",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: {
      params: MaterialParams,
      body: { content: { "application/json": { schema: UpdateMaterialSchema } } },
    },
    responses: {
      200: { content: { "application/json": { schema: MaterialSchema } }, description: "OK" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId, planId, stepId, materialId } = c.req.valid("param");
    await ensureStep(c, homeId, planId, stepId);
    const data = c.req.valid("json");
    const db = getDb(c.env.DB);
    const [row] = await db
      .update(schema.carePlanStepMaterials)
      .set(data)
      .where(
        and(
          eq(schema.carePlanStepMaterials.id, materialId),
          eq(schema.carePlanStepMaterials.stepId, stepId),
        ),
      )
      .returning();
    if (!row) throw notFound("Material");
    return c.json(ser(row));
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/care-plans/custom/{planId}/steps/{stepId}/materials/{materialId}",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: { params: MaterialParams },
    responses: {
      204: { description: "Deleted" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, planId, stepId, materialId } = c.req.valid("param");
    await ensureStep(c, homeId, planId, stepId);
    const db = getDb(c.env.DB);
    const [row] = await db
      .delete(schema.carePlanStepMaterials)
      .where(
        and(
          eq(schema.carePlanStepMaterials.id, materialId),
          eq(schema.carePlanStepMaterials.stepId, stepId),
        ),
      )
      .returning();
    if (!row) throw notFound("Material");
    return c.body(null, 204);
  },
);

// ─── Install / uninstall ───────────────────────────────────────────────────

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/care-plans/install-preset",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: InstallPresetSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: InstallationSchema } },
        description: "Installed",
      },
      400: { description: "defaultPlantId required" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Preset not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const body = c.req.valid("json");
    const userId = c.get("userId");

    const preset = getPresetBySlug(body.slug);
    if (!preset) throw notFound("Preset");

    const needsPlantSomewhere = preset.steps.some((s) => s.needsPlant);
    if (needsPlantSomewhere && !body.defaultPlantId) {
      return c.json(
        { error: "This plan has plant-needing steps; defaultPlantId is required." },
        400,
      );
    }

    const db = getDb(c.env.DB);
    const [installation] = await db
      .insert(schema.homeCarePlanInstallations)
      .values({
        homeId,
        presetSlug: preset.slug,
        planId: null,
        installedById: userId,
        defaultPlantId: body.defaultPlantId ?? null,
        defaultContractorId: body.defaultContractorId ?? null,
        notes: body.notes ?? null,
      })
      .returning();
    if (!installation) throw new Error("install failed");

    await createInstallationItems(db, {
      installationId: installation.id,
      homeId,
      userId,
      defaultPlantId: body.defaultPlantId,
      defaultContractorId: body.defaultContractorId,
      steps: preset.steps,
    });

    return c.json(ser(installation), 201);
  },
);

router.openapi(
  createRoute({
    method: "post",
    path: "/v1/homes/{homeId}/care-plans/install-custom",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: {
      params: HomeIdParams,
      body: { content: { "application/json": { schema: InstallCustomSchema } } },
    },
    responses: {
      201: {
        content: { "application/json": { schema: InstallationSchema } },
        description: "Installed",
      },
      400: { description: "defaultPlantId required" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Plan not found" },
      422: { description: "Validation error" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const body = c.req.valid("json");
    const userId = c.get("userId");
    const plan = await ensurePlan(c, homeId, body.planId);

    const db = getDb(c.env.DB);
    const steps = await db
      .select()
      .from(schema.carePlanSteps)
      .where(eq(schema.carePlanSteps.planId, plan.id))
      .orderBy(schema.carePlanSteps.order);

    if (steps.length === 0) {
      return c.json(
        { error: "This plan has no steps. Add at least one step before installing." },
        400,
      );
    }

    const needsPlantSomewhere = steps.some((s) => s.needsPlant);
    if (needsPlantSomewhere && !body.defaultPlantId) {
      return c.json(
        { error: "This plan has plant-needing steps; defaultPlantId is required." },
        400,
      );
    }

    const [installation] = await db
      .insert(schema.homeCarePlanInstallations)
      .values({
        homeId,
        planId: plan.id,
        presetSlug: null,
        installedById: userId,
        defaultPlantId: body.defaultPlantId ?? null,
        defaultContractorId: body.defaultContractorId ?? null,
        notes: body.notes ?? null,
      })
      .returning();
    if (!installation) throw new Error("install failed");

    await createInstallationItems(db, {
      installationId: installation.id,
      homeId,
      userId,
      defaultPlantId: body.defaultPlantId,
      defaultContractorId: body.defaultContractorId,
      steps,
    });

    return c.json(ser(installation), 201);
  },
);

router.openapi(
  createRoute({
    method: "delete",
    path: "/v1/homes/{homeId}/care-plans/installations/{installationId}",
    tags: ["CarePlans"],
    security: [{ bearerAuth: [] }],
    request: { params: InstallationParams },
    responses: {
      204: { description: "Uninstalled" },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
      404: { description: "Not found" },
    },
  }),
  async (c) => {
    const { homeId, installationId } = c.req.valid("param");
    const db = getDb(c.env.DB);

    await db
      .delete(schema.maintenanceItems)
      .where(
        and(
          eq(schema.maintenanceItems.installationId, installationId),
          eq(schema.maintenanceItems.homeId, homeId),
        ),
      );

    const [row] = await db
      .delete(schema.homeCarePlanInstallations)
      .where(
        and(
          eq(schema.homeCarePlanInstallations.id, installationId),
          eq(schema.homeCarePlanInstallations.homeId, homeId),
        ),
      )
      .returning();
    if (!row) throw notFound("Installation");
    return c.body(null, 204);
  },
);

export default router;
