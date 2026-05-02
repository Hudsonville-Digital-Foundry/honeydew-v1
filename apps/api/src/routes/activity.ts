import * as schema from "@honeydew/db";
import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../lib/db";
import { homeMiddleware } from "../middleware/home";
import type { AppEnv } from "../types";

const router = new OpenAPIHono<AppEnv>();
router.use("/v1/homes/:homeId/activity", homeMiddleware);

/**
 * v1 activity feed: a chronological union of timestamps already present in
 * existing entity tables. No new persistence — just a server-side merger.
 *
 * Each source SELECTs its own most-recent N rows (bounded by `limit`), and
 * we sort + slice in code. v2 may want a dedicated activity table for
 * richer events (assignments, status changes, comments, updates).
 *
 * Sources covered for v1:
 *   - task completed
 *   - maintenance completed
 *   - project created
 *   - warranty created
 *   - inventory created
 *   - document uploaded
 *   - plant created
 *   - harvest logged
 */

const ActivityKindEnum = z.enum([
  "task_completed",
  "maintenance_completed",
  "project_created",
  "warranty_created",
  "inventory_created",
  "document_uploaded",
  "plant_created",
  "harvest_logged",
]);

const ActivityEventSchema = z
  .object({
    id: z.string(),
    kind: ActivityKindEnum,
    title: z.string(),
    detail: z.string().nullable(),
    actorId: z.string().nullable(),
    link: z.string().nullable(),
    timestamp: z.string(),
  })
  .openapi("ActivityEvent");

const HomeIdParams = z.object({ homeId: z.string() });
const QuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
});

router.openapi(
  createRoute({
    method: "get",
    path: "/v1/homes/{homeId}/activity",
    tags: ["Activity"],
    summary:
      "Cross-entity chronological feed for the home. Read-time union over existing timestamps; no dedicated activity table.",
    security: [{ bearerAuth: [] }],
    request: { params: HomeIdParams, query: QuerySchema },
    responses: {
      200: {
        description: "OK",
        content: { "application/json": { schema: z.array(ActivityEventSchema) } },
      },
      401: { description: "Unauthorized" },
      403: { description: "Forbidden" },
    },
  }),
  async (c) => {
    const { homeId } = c.req.valid("param");
    const { limit } = c.req.valid("query");
    const db = getDb(c.env.DB);

    // Guests are blocked from /v1/homes/{id}/inventory* and /documents*
    // (DVFLW-323) — but the activity feed crosses entities, so without
    // skipping those sources here a guest could enumerate every inventory
    // item name and every document filename via the timeline. Empty the
    // two source rows for guests; the rest stays visible.
    const isGuest = c.get("userRole") === "guest";
    const emptyInventory: { id: string; name: string; createdAt: Date }[] = [];
    const emptyDocuments: { id: string; name: string; createdAt: Date }[] = [];

    // First wave: fan out the eight entity SELECTs in parallel. D1 has no
    // transaction cost benefit from serializing them, and Cloudflare's
    // connection model handles the concurrency without ceremony.
    const [
      taskRows,
      maintCompletionRows,
      projectRows,
      warrantyRows,
      inventoryRows,
      documentRows,
      plantRows,
      harvestRows,
    ] = await Promise.all([
      db
        .select({
          id: schema.tasks.id,
          title: schema.tasks.title,
          completedAt: schema.tasks.completedAt,
          completedById: schema.tasks.completedById,
        })
        .from(schema.tasks)
        .where(eq(schema.tasks.homeId, homeId))
        .orderBy(desc(schema.tasks.completedAt))
        .limit(limit),
      db
        .select()
        .from(schema.maintenanceCompletions)
        .where(eq(schema.maintenanceCompletions.homeId, homeId))
        .orderBy(desc(schema.maintenanceCompletions.completedAt))
        .limit(limit),
      db
        .select({
          id: schema.projects.id,
          name: schema.projects.name,
          createdAt: schema.projects.createdAt,
        })
        .from(schema.projects)
        .where(eq(schema.projects.homeId, homeId))
        .orderBy(desc(schema.projects.createdAt))
        .limit(limit),
      db
        .select({
          id: schema.warranties.id,
          name: schema.warranties.name,
          createdAt: schema.warranties.createdAt,
        })
        .from(schema.warranties)
        .where(eq(schema.warranties.homeId, homeId))
        .orderBy(desc(schema.warranties.createdAt))
        .limit(limit),
      isGuest
        ? Promise.resolve(emptyInventory)
        : db
            .select({
              id: schema.inventoryItems.id,
              name: schema.inventoryItems.name,
              createdAt: schema.inventoryItems.createdAt,
            })
            .from(schema.inventoryItems)
            .where(eq(schema.inventoryItems.homeId, homeId))
            .orderBy(desc(schema.inventoryItems.createdAt))
            .limit(limit),
      isGuest
        ? Promise.resolve(emptyDocuments)
        : db
            .select({
              id: schema.documents.id,
              name: schema.documents.name,
              createdAt: schema.documents.createdAt,
            })
            .from(schema.documents)
            .where(eq(schema.documents.homeId, homeId))
            .orderBy(desc(schema.documents.createdAt))
            .limit(limit),
      db
        .select({
          id: schema.plants.id,
          name: schema.plants.name,
          createdAt: schema.plants.createdAt,
        })
        .from(schema.plants)
        .where(eq(schema.plants.homeId, homeId))
        .orderBy(desc(schema.plants.createdAt))
        .limit(limit),
      // Harvests have no homeId column — join through plants.
      db
        .select({
          id: schema.harvests.id,
          plantId: schema.harvests.plantId,
          harvestedAt: schema.harvests.harvestedAt,
          harvestedById: schema.harvests.harvestedById,
          quantity: schema.harvests.quantity,
          unit: schema.harvests.unit,
        })
        .from(schema.harvests)
        .innerJoin(schema.plants, eq(schema.plants.id, schema.harvests.plantId))
        .where(eq(schema.plants.homeId, homeId))
        .orderBy(desc(schema.harvests.harvestedAt))
        .limit(limit),
    ]);

    // Second wave: fetch only the names of items actually referenced by the
    // first-wave rows so the merger can hydrate display titles. Bounded by N
    // (typically <= limit) instead of "every maintenance_item / plant for the
    // home" — the latter is unbounded and slow on large homes.
    const referencedMaintItemIds = Array.from(new Set(maintCompletionRows.map((c) => c.itemId)));
    const referencedPlantIds = Array.from(new Set(harvestRows.map((h) => h.plantId)));
    const [maintItemRows, harvestPlantRows] = await Promise.all([
      referencedMaintItemIds.length === 0
        ? Promise.resolve([] as { id: string; title: string }[])
        : db
            .select({ id: schema.maintenanceItems.id, title: schema.maintenanceItems.title })
            .from(schema.maintenanceItems)
            .where(inArray(schema.maintenanceItems.id, referencedMaintItemIds)),
      referencedPlantIds.length === 0
        ? Promise.resolve([] as { id: string; name: string }[])
        : db
            .select({ id: schema.plants.id, name: schema.plants.name })
            .from(schema.plants)
            .where(inArray(schema.plants.id, referencedPlantIds)),
    ]);

    const maintTitleById = new Map(maintItemRows.map((m) => [m.id, m.title]));
    const plantNameById = new Map(harvestPlantRows.map((p) => [p.id, p.name]));

    type Event = z.infer<typeof ActivityEventSchema> & { _ts: number };
    const events: Event[] = [];

    for (const t of taskRows) {
      if (!t.completedAt) continue;
      events.push({
        id: `task_completed:${t.id}`,
        kind: "task_completed",
        title: "Task completed",
        detail: t.title,
        actorId: t.completedById ?? null,
        link: `/tasks`,
        timestamp: t.completedAt.toISOString(),
        _ts: t.completedAt.getTime(),
      });
    }
    for (const c of maintCompletionRows) {
      events.push({
        id: `maintenance_completed:${c.id}`,
        kind: "maintenance_completed",
        title: "Maintenance completed",
        detail: maintTitleById.get(c.itemId) ?? "Maintenance task",
        actorId: c.completedById ?? null,
        link: `/maintenance`,
        timestamp: c.completedAt.toISOString(),
        _ts: c.completedAt.getTime(),
      });
    }
    for (const p of projectRows) {
      events.push({
        id: `project_created:${p.id}`,
        kind: "project_created",
        title: "Project added",
        detail: p.name,
        actorId: null,
        link: `/projects/${p.id}`,
        timestamp: p.createdAt.toISOString(),
        _ts: p.createdAt.getTime(),
      });
    }
    for (const w of warrantyRows) {
      events.push({
        id: `warranty_created:${w.id}`,
        kind: "warranty_created",
        title: "Warranty added",
        detail: w.name,
        actorId: null,
        link: `/warranties`,
        timestamp: w.createdAt.toISOString(),
        _ts: w.createdAt.getTime(),
      });
    }
    for (const inv of inventoryRows) {
      events.push({
        id: `inventory_created:${inv.id}`,
        kind: "inventory_created",
        title: "Inventory added",
        detail: inv.name,
        actorId: null,
        link: `/inventory/${inv.id}`,
        timestamp: inv.createdAt.toISOString(),
        _ts: inv.createdAt.getTime(),
      });
    }
    for (const d of documentRows) {
      events.push({
        id: `document_uploaded:${d.id}`,
        kind: "document_uploaded",
        title: "Document uploaded",
        detail: d.name,
        actorId: null,
        link: `/documents`,
        timestamp: d.createdAt.toISOString(),
        _ts: d.createdAt.getTime(),
      });
    }
    for (const p of plantRows) {
      events.push({
        id: `plant_created:${p.id}`,
        kind: "plant_created",
        title: "Plant added",
        detail: p.name,
        actorId: null,
        link: `/plants/${p.id}`,
        timestamp: p.createdAt.toISOString(),
        _ts: p.createdAt.getTime(),
      });
    }
    for (const h of harvestRows) {
      const name = plantNameById.get(h.plantId) ?? "Plant";
      const qty = h.quantity != null && h.unit ? ` — ${h.quantity} ${h.unit}` : "";
      events.push({
        id: `harvest_logged:${h.id}`,
        kind: "harvest_logged",
        title: "Harvest logged",
        detail: `${name}${qty}`,
        actorId: h.harvestedById ?? null,
        link: `/plants/${h.plantId}`,
        timestamp: h.harvestedAt.toISOString(),
        _ts: h.harvestedAt.getTime(),
      });
    }

    // Tiebreaker on id keeps ordering deterministic when two events share a
    // timestamp — important for stable client-side dedup if/when this ever
    // grows pagination support.
    events.sort((a, b) => {
      if (b._ts !== a._ts) return b._ts - a._ts;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    const result = events.slice(0, limit).map(({ _ts, ...rest }) => rest);
    return c.json(result);
  },
);

export default router;
