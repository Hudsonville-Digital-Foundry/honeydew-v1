import { z } from "zod";
import { ApiError, api } from "./api-client";
import type { ToolCtx, ToolResult } from "./types";

/**
 * Tool registry. Each entry is a thin wrapper around an api worker endpoint.
 * Auth + validation already happen in the api worker — these handlers just
 * forward params, format errors, and serialize the response as text content
 * for the MCP client.
 *
 * Adding a new tool: drop it into the relevant section below. The CRUD helper
 * (`crud()`) emits the standard list/get/create/update/delete tools for
 * entities that follow the `/v1/homes/{homeId}/{entity}/{id}` pattern.
 */

// biome-ignore lint/suspicious/noExplicitAny: heterogeneous tool registry
type AnyTool = Tool<any>;

type Tool<T extends z.ZodTypeAny> = {
  name: string;
  description: string;
  inputSchema: T;
  handler: (ctx: ToolCtx, args: z.infer<T>) => Promise<ToolResult>;
};

function ok(data: unknown): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function err(message: string): ToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

async function safe<T>(fn: () => Promise<T>): Promise<ToolResult> {
  try {
    const data = await fn();
    return data === undefined ? { content: [{ type: "text", text: "OK" }] } : ok(data);
  } catch (e) {
    if (e instanceof ApiError) return err(`API ${e.status}: ${e.message}`);
    return err(e instanceof Error ? e.message : String(e));
  }
}

// ─── Common param shapes ──────────────────────────────────────────────────

const HomeId = z.object({ homeId: z.string().describe("Home id (UUID)") });
const HomeIdId = HomeId.extend({ id: z.string().describe("Entity id (UUID)") });
const Empty = z.object({});

// ─── Generic CRUD helper ──────────────────────────────────────────────────

type CrudOptions<C extends z.ZodObject<z.ZodRawShape>> = {
  /** Singular noun used in tool names: list_<entity>s, get_<entity>, etc. */
  entity: string;
  /** Path segment after homes/{homeId}/. e.g. "rooms" → /v1/homes/{homeId}/rooms */
  path: string;
  /** Human-readable plural for descriptions. */
  plural: string;
  /** Body schema for create. update uses .partial() of this. */
  createSchema: C;
};

function crud<C extends z.ZodObject<z.ZodRawShape>>(opts: CrudOptions<C>): AnyTool[] {
  const { entity, path, plural, createSchema } = opts;
  const updateSchema = createSchema.partial();
  const CreateInput = HomeId.merge(createSchema);
  const UpdateInput = HomeIdId.merge(updateSchema);

  return [
    {
      name: `list_${plural}`,
      description: `List ${plural} in a home.`,
      inputSchema: HomeId,
      handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/${path}`)),
    },
    {
      name: `get_${entity}`,
      description: `Get a ${entity} by id.`,
      inputSchema: HomeIdId,
      handler: (ctx, { homeId, id }) =>
        safe(() => api.get(ctx, `/v1/homes/${homeId}/${path}/${id}`)),
    },
    {
      name: `create_${entity}`,
      description: `Create a new ${entity} in a home.`,
      inputSchema: CreateInput,
      handler: (ctx, { homeId, ...input }) =>
        safe(() => api.post(ctx, `/v1/homes/${homeId}/${path}`, input)),
    },
    {
      name: `update_${entity}`,
      description: `Update fields on a ${entity}. Omit a field to leave it unchanged.`,
      inputSchema: UpdateInput,
      handler: (ctx, { homeId, id, ...input }) =>
        safe(() => api.patch(ctx, `/v1/homes/${homeId}/${path}/${id}`, input)),
    },
    {
      name: `delete_${entity}`,
      description: `Delete a ${entity} by id.`,
      inputSchema: HomeIdId,
      handler: (ctx, { homeId, id }) =>
        safe(() => api.delete(ctx, `/v1/homes/${homeId}/${path}/${id}`)),
    },
  ];
}

// ─── Schemas mirror api routes (apps/api/src/routes/*.ts) ─────────────────

const RoomCreate = z.object({
  name: z.string().min(1).max(100).describe("Room name (e.g. 'Kitchen')"),
  floor: z.string().max(100).optional().describe("Floor or level (e.g. 'Main', 'Upstairs')"),
  sortOrder: z.number().int().optional(),
});

const InventoryCategoryEnum = z.enum([
  "appliance",
  "fixture",
  "furniture",
  "tool",
  "supply",
  "other",
]);

const InventoryConditionEnum = z.enum(["new", "good", "fair", "poor", "needs_replacement"]);

const InventoryCreate = z.object({
  name: z.string().min(1).max(200),
  category: InventoryCategoryEnum.optional(),
  manufacturer: z.string().max(200).optional().describe("Brand or manufacturer (e.g. 'Whirlpool')"),
  modelNumber: z.string().max(200).optional(),
  serialNumber: z.string().max(200).optional(),
  roomId: z.string().optional(),
  location: z.string().max(200).optional(),
  installDate: z.string().datetime().optional().describe("ISO 8601"),
  purchasePrice: z.number().int().nonnegative().optional().describe("Price in cents"),
  condition: InventoryConditionEnum.optional(),
  color: z.string().max(100).optional(),
  dimensions: z.string().max(200).optional(),
  notes: z.string().max(5000).optional(),
});

const TaskStatusEnum = z.enum(["todo", "in_progress", "done", "cancelled"]);
const PriorityEnum = z.enum(["low", "medium", "high", "urgent"]);

const TaskCreate = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  status: TaskStatusEnum.optional(),
  priority: PriorityEnum.optional(),
  dueDate: z.string().datetime().optional(),
  assignedTo: z.string().optional(),
});

const IntervalTypeEnum = z.enum(["days", "weeks", "months", "seasonal"]);
const SeasonEnum = z.enum(["spring", "summer", "fall", "winter"]);

const MaintenanceCreate = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  intervalType: IntervalTypeEnum,
  intervalValue: z.number().int().positive(),
  season: SeasonEnum.optional(),
  nextDueAt: z.string().datetime().optional(),
  category: z.string().max(100).optional(),
  assignedTo: z.string().optional(),
  contractorId: z.string().optional(),
  inventoryItemId: z.string().optional(),
});

const PlantCreate = z.object({
  name: z.string().min(1).max(200),
  species: z.string().max(200).optional(),
  type: z.string().min(1).max(100).describe("e.g. 'tree', 'shrub', 'houseplant', 'lawn'"),
  location: z.string().max(200).optional(),
  roomId: z.string().optional(),
  zone: z.string().max(50).optional().describe("USDA hardiness zone"),
  isEdible: z.boolean().optional(),
  isFixture: z.boolean().optional().describe("Lives outside; counts as part of the property"),
  notes: z.string().max(5000).optional(),
});

const ContractorCreate = z.object({
  name: z.string().min(1).max(200),
  company: z.string().max(200).optional(),
  specialty: z.string().max(200).optional().describe("Trade or service specialty"),
  phone: z.string().max(50).optional(),
  email: z.string().email().max(200).optional(),
  notes: z.string().max(5000).optional(),
  lastServiceDate: z.string().datetime().optional(),
});

const WarrantyCreate = z.object({
  inventoryItemId: z.string().describe("Required: inventory item this warranty covers"),
  name: z.string().min(1).max(200),
  provider: z.string().max(200).optional(),
  expiresAt: z.string().datetime().describe("Required: ISO 8601 expiration"),
  documentId: z.string().optional(),
  notes: z.string().max(5000).optional(),
});

const ProjectTypeEnum = z.enum(["repair", "renovation", "other"]);
const ProjectStatusEnum = z.enum([
  "reported",
  "planning",
  "in_progress",
  "on_hold",
  "done",
  "cancelled",
]);

// Note: startDate/targetDate/notes are intentionally update-only on the api
// (see apps/api/src/routes/projects.ts). Use update_project to set them after
// create.
const ProjectCreate = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  type: ProjectTypeEnum.optional().describe("Defaults to 'renovation'"),
  status: ProjectStatusEnum.optional(),
  initialPhases: z.array(z.string().min(1).max(200)).optional(),
});

const PanelTypeEnum = z.enum(["main", "subpanel", "transfer", "other"]);

const PanelCreate = z.object({
  name: z.string().min(1).max(200),
  roomId: z.string().optional(),
  location: z.string().max(200).optional(),
  panelType: PanelTypeEnum.optional(),
  serviceSize: z.number().int().positive().optional().describe("Amperage"),
  manufacturer: z.string().max(200).optional(),
  modelNumber: z.string().max(200).optional(),
  installDate: z.string().datetime().optional(),
  notes: z.string().max(5000).optional(),
});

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

const HomeUpdate = z.object({
  name: z.string().min(1).max(200).optional(),
  address: z.string().max(500).optional(),
  homeType: HomeTypeEnum.optional(),
  yearBuilt: z.number().int().min(1600).max(2100).optional(),
  squareFootage: z.number().int().min(0).max(1_000_000).optional(),
  bedrooms: z.number().int().min(0).max(50).optional(),
  bathrooms: z.number().min(0).max(50).optional(),
  lotSize: z.number().min(0).optional(),
  heatingType: HeatingEnum.optional(),
  coolingType: CoolingEnum.optional(),
  roofType: RoofEnum.optional(),
  climateZone: z.string().max(50).optional(),
});

// ─── Read-only and write tools that don't fit the standard CRUD shape ─────

const list_homes: AnyTool = {
  name: "list_homes",
  description: "List all homes the user has access to across their households.",
  inputSchema: Empty,
  handler: (ctx) => safe(() => api.get(ctx, "/v1/homes")),
};

const get_home: AnyTool = {
  name: "get_home",
  description: "Get a home by id (includes type, address, climate zone, etc.).",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}`)),
};

const update_home: AnyTool = {
  name: "update_home",
  description: "Update a home's metadata.",
  inputSchema: HomeId.merge(HomeUpdate),
  handler: (ctx, { homeId, ...input }) => safe(() => api.patch(ctx, `/v1/homes/${homeId}`, input)),
};

// Maintenance completions ──────────────────────────────────────────────────

const list_maintenance_completions: AnyTool = {
  name: "list_maintenance_completions",
  description: "List recent maintenance completion log entries for a home.",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) =>
    safe(() => api.get(ctx, `/v1/homes/${homeId}/maintenance/completions`)),
};

const LogCompletionInput = HomeIdId.extend({
  notes: z.string().max(2000).optional(),
  contractorId: z.string().optional(),
  completedAt: z.string().datetime().optional().describe("Defaults to now if omitted"),
  cost: z.number().int().nonnegative().optional().describe("Cost in cents"),
});

const log_maintenance_completion: AnyTool = {
  name: "log_maintenance_completion",
  description:
    "Log that a maintenance item was completed. Recomputes nextDueAt based on the item's interval. The id arg is the maintenance item id.",
  inputSchema: LogCompletionInput,
  handler: (ctx, { homeId, id, ...input }) =>
    safe(() => api.post(ctx, `/v1/homes/${homeId}/maintenance/${id}/completions`, input)),
};

// Tasks: convenience for "mark this task done" ─────────────────────────────

const complete_task: AnyTool = {
  name: "complete_task",
  description: "Convenience: mark a task as done (equivalent to update_task with status='done').",
  inputSchema: HomeIdId,
  handler: (ctx, { homeId, id }) =>
    safe(() => api.patch(ctx, `/v1/homes/${homeId}/tasks/${id}`, { status: "done" })),
};

// Documents: list + delete only (upload is multipart, out of scope for MCP) ─

const list_documents: AnyTool = {
  name: "list_documents",
  description:
    "List document metadata for a home (manuals, receipts, etc.). File contents are not returned, only metadata.",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/documents`)),
};

const delete_document: AnyTool = {
  name: "delete_document",
  description: "Delete a document and its underlying file storage.",
  inputSchema: HomeIdId,
  handler: (ctx, { homeId, id }) =>
    safe(() => api.delete(ctx, `/v1/homes/${homeId}/documents/${id}`)),
};

// Electrical circuits — nested under panels ────────────────────────────────

const PanelIdId = HomeId.extend({
  panelId: z.string().describe("Panel id"),
  id: z.string().describe("Circuit id"),
});

const PanelIdOnly = HomeId.extend({ panelId: z.string().describe("Panel id") });

const CircuitCreateBody = z.object({
  label: z.string().min(1).max(200),
  slotNumber: z.string().max(50).optional(),
  breakerSize: z.number().int().positive().optional().describe("Amperage"),
  breakerType: z.enum(["standard", "gfci", "afci", "gfci_afci", "other"]).optional(),
  poles: z.enum(["single", "double", "triple"]).optional(),
  notes: z.string().max(5000).optional(),
  sortOrder: z.number().int().optional(),
});

const list_circuits: AnyTool = {
  name: "list_circuits",
  description: "List circuits in an electrical panel.",
  inputSchema: PanelIdOnly,
  handler: (ctx, { homeId, panelId }) =>
    safe(() => api.get(ctx, `/v1/homes/${homeId}/panels/${panelId}/circuits`)),
};

const create_circuit: AnyTool = {
  name: "create_circuit",
  description: "Add a circuit to an electrical panel.",
  inputSchema: PanelIdOnly.merge(CircuitCreateBody),
  handler: (ctx, { homeId, panelId, ...input }) =>
    safe(() => api.post(ctx, `/v1/homes/${homeId}/panels/${panelId}/circuits`, input)),
};

const update_circuit: AnyTool = {
  name: "update_circuit",
  description: "Update fields on a circuit.",
  inputSchema: PanelIdId.merge(CircuitCreateBody.partial()),
  handler: (ctx, { homeId, panelId, id, ...input }) =>
    safe(() => api.patch(ctx, `/v1/homes/${homeId}/panels/${panelId}/circuits/${id}`, input)),
};

const delete_circuit: AnyTool = {
  name: "delete_circuit",
  description: "Delete a circuit from an electrical panel.",
  inputSchema: PanelIdId,
  handler: (ctx, { homeId, panelId, id }) =>
    safe(() => api.delete(ctx, `/v1/homes/${homeId}/panels/${panelId}/circuits/${id}`)),
};

// Care plans (read-only for now — install is destructive enough to leave to the UI) ─

const list_care_plans: AnyTool = {
  name: "list_care_plans",
  description: "List available care plan presets and any custom plans for the user's homes.",
  inputSchema: Empty,
  handler: (ctx) => safe(() => api.get(ctx, "/v1/care-plans")),
};

const list_care_plan_installations: AnyTool = {
  name: "list_care_plan_installations",
  description: "List care plans installed on a home with their default plant + contractor.",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) =>
    safe(() => api.get(ctx, `/v1/homes/${homeId}/care-plans/installations`)),
};

// Report links ─────────────────────────────────────────────────────────────

const list_report_links: AnyTool = {
  name: "list_report_links",
  description: "List active public report-share links for a home (owner only).",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/report-links`)),
};

const CreateReportLinkInput = HomeId.extend({
  expiresInDays: z.number().int().min(1).max(365).optional().describe("Defaults to 30 days"),
});

const create_report_link: AnyTool = {
  name: "create_report_link",
  description:
    "Create a new public read-only report link for a home (owner only). Returns the token and URL.",
  inputSchema: CreateReportLinkInput,
  handler: (ctx, { homeId, ...input }) =>
    safe(() => api.post(ctx, `/v1/homes/${homeId}/report-links`, input)),
};

const revoke_report_link: AnyTool = {
  name: "revoke_report_link",
  description: "Revoke a public report link so it can no longer be used.",
  inputSchema: HomeIdId,
  handler: (ctx, { homeId, id }) =>
    safe(() => api.patch(ctx, `/v1/homes/${homeId}/report-links/${id}`, {})),
};

// User settings ────────────────────────────────────────────────────────────

const update_default_home: AnyTool = {
  name: "update_default_home",
  description:
    "Set the user's default home (the one selected on next sign-in). Pass null to clear it.",
  inputSchema: z.object({
    defaultHomeId: z.string().nullable().describe("Home id, or null to clear"),
  }),
  handler: (ctx, { defaultHomeId }) =>
    safe(() => api.patch(ctx, "/v1/me/settings", { defaultHomeId })),
};

// ─── Registry ─────────────────────────────────────────────────────────────

export const TOOLS: AnyTool[] = [
  // Homes
  list_homes,
  get_home,
  update_home,

  // Standard CRUD entities (each entry emits 5 tools).
  ...crud({ entity: "room", plural: "rooms", path: "rooms", createSchema: RoomCreate }),
  ...crud({
    entity: "inventory_item",
    plural: "inventory_items",
    path: "inventory",
    createSchema: InventoryCreate,
  }),
  ...crud({ entity: "task", plural: "tasks", path: "tasks", createSchema: TaskCreate }),
  ...crud({
    entity: "maintenance_item",
    plural: "maintenance_items",
    path: "maintenance",
    createSchema: MaintenanceCreate,
  }),
  ...crud({ entity: "plant", plural: "plants", path: "plants", createSchema: PlantCreate }),
  ...crud({
    entity: "contractor",
    plural: "contractors",
    path: "contractors",
    createSchema: ContractorCreate,
  }),
  ...crud({
    entity: "warranty",
    plural: "warranties",
    path: "warranties",
    createSchema: WarrantyCreate,
  }),
  ...crud({
    entity: "project",
    plural: "projects",
    path: "projects",
    createSchema: ProjectCreate,
  }),
  ...crud({
    entity: "panel",
    plural: "panels",
    path: "panels",
    createSchema: PanelCreate,
  }),

  // Maintenance: list + log completion
  list_maintenance_completions,
  log_maintenance_completion,

  // Task convenience
  complete_task,

  // Documents (upload not exposed)
  list_documents,
  delete_document,

  // Circuits (nested under panel)
  list_circuits,
  create_circuit,
  update_circuit,
  delete_circuit,

  // Care plans (read-only)
  list_care_plans,
  list_care_plan_installations,

  // Report links
  list_report_links,
  create_report_link,
  revoke_report_link,

  // Settings
  update_default_home,
];

const TOOL_INDEX = new Map(TOOLS.map((t) => [t.name, t]));

export function listToolDescriptors() {
  return TOOLS.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: zodToJsonSchema(t.inputSchema),
  }));
}

export async function callTool(name: string, rawArgs: unknown, ctx: ToolCtx): Promise<ToolResult> {
  const tool = TOOL_INDEX.get(name);
  if (!tool) return err(`Unknown tool: ${name}`);
  const parsed = tool.inputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return err(
      `Invalid arguments: ${parsed.error.issues.map((i: z.ZodIssue) => i.message).join("; ")}`,
    );
  }
  return tool.handler(ctx, parsed.data);
}

// Minimal Zod → JSON Schema for MCP `inputSchema`. Covers the shapes we use.
// biome-ignore lint/suspicious/noExplicitAny: walking arbitrary Zod nodes
function zodToJsonSchema(schema: z.ZodTypeAny): any {
  if (schema instanceof z.ZodObject) {
    const shape = schema.shape;
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const [key, value] of Object.entries(shape)) {
      const v = value as z.ZodTypeAny;
      properties[key] = zodToJsonSchema(v);
      if (!v.isOptional()) required.push(key);
    }
    return {
      type: "object",
      properties,
      ...(required.length ? { required } : {}),
    };
  }
  if (schema instanceof z.ZodOptional) return zodToJsonSchema(schema.unwrap());
  if (schema instanceof z.ZodNullable) {
    const inner = zodToJsonSchema(schema.unwrap());
    return { ...inner, nullable: true };
  }
  if (schema instanceof z.ZodArray)
    return { type: "array", items: zodToJsonSchema(schema.element) };
  if (schema instanceof z.ZodString) {
    const s: Record<string, unknown> = { type: "string" };
    if (schema.description) s.description = schema.description;
    return s;
  }
  if (schema instanceof z.ZodNumber) return { type: "number" };
  if (schema instanceof z.ZodBoolean) return { type: "boolean" };
  if (schema instanceof z.ZodEnum) return { type: "string", enum: schema.options };
  return {};
}
