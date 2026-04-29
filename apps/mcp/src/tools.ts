import { z } from "zod";
import { ApiError, api } from "./api-client";
import type { ToolCtx, ToolResult } from "./types";

/**
 * Tool registry. Each entry is a thin wrapper around an api worker endpoint.
 * Auth + validation already happen in the api worker — these handlers just
 * forward params, format errors, and serialize the response as text content
 * for the MCP client.
 */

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
    return ok(await fn());
  } catch (e) {
    if (e instanceof ApiError) return err(`API ${e.status}: ${e.message}`);
    return err(e instanceof Error ? e.message : String(e));
  }
}

// ─── Schemas ──────────────────────────────────────────────────────────────

const HomeId = z.object({ homeId: z.string().describe("Home id (UUID)") });
const Empty = z.object({});

// ─── Read tools ───────────────────────────────────────────────────────────

const list_homes: Tool<typeof Empty> = {
  name: "list_homes",
  description: "List all homes the user has access to across their households.",
  inputSchema: Empty,
  handler: (ctx) => safe(() => api.get(ctx, "/v1/homes")),
};

const list_rooms: Tool<typeof HomeId> = {
  name: "list_rooms",
  description: "List rooms in a home, ordered by sortOrder.",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/rooms`)),
};

const list_inventory: Tool<typeof HomeId> = {
  name: "list_inventory",
  description:
    "List inventory items in a home (appliances, fixtures, gear). Each item includes roomId so you can group by room.",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/inventory`)),
};

const list_panels: Tool<typeof HomeId> = {
  name: "list_panels",
  description: "List electrical panels in a home.",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/panels`)),
};

const PanelId = HomeId.extend({ panelId: z.string().describe("Panel id (UUID)") });
const list_circuits: Tool<typeof PanelId> = {
  name: "list_circuits",
  description: "List circuits in an electrical panel.",
  inputSchema: PanelId,
  handler: (ctx, { homeId, panelId }) =>
    safe(() => api.get(ctx, `/v1/homes/${homeId}/panels/${panelId}/circuits`)),
};

const list_maintenance: Tool<typeof HomeId> = {
  name: "list_maintenance",
  description:
    "List recurring maintenance items in a home with next-due dates and intervals (e.g. filter changes, gutter cleanings).",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/maintenance`)),
};

const list_completions: Tool<typeof HomeId> = {
  name: "list_completions",
  description: "List recent maintenance completion log entries for a home.",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) =>
    safe(() => api.get(ctx, `/v1/homes/${homeId}/maintenance/completions`)),
};

const list_plants: Tool<typeof HomeId> = {
  name: "list_plants",
  description: "List plants registered in a home with care metadata.",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/plants`)),
};

const list_contractors: Tool<typeof HomeId> = {
  name: "list_contractors",
  description: "List contractors saved on a home (HVAC, electrician, etc.).",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/contractors`)),
};

const list_tasks: Tool<typeof HomeId> = {
  name: "list_tasks",
  description: "List tasks (todos) in a home, including their status and due dates.",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/tasks`)),
};

const list_warranties: Tool<typeof HomeId> = {
  name: "list_warranties",
  description: "List warranties tied to inventory items in a home.",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/warranties`)),
};

const list_documents: Tool<typeof HomeId> = {
  name: "list_documents",
  description:
    "List document metadata for a home (manuals, receipts, etc.) — file contents are not returned, only metadata.",
  inputSchema: HomeId,
  handler: (ctx, { homeId }) => safe(() => api.get(ctx, `/v1/homes/${homeId}/documents`)),
};

// ─── Write tools ──────────────────────────────────────────────────────────

const CreateTaskInput = HomeId.extend({
  title: z.string().min(1).max(200).describe("Short title for the task"),
  description: z.string().max(5000).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  dueDate: z.string().datetime().optional().describe("ISO 8601 due date"),
  assignedTo: z.string().optional().describe("Free-text assignee name"),
});

const create_task: Tool<typeof CreateTaskInput> = {
  name: "create_task",
  description: "Create a new task (todo) in a home.",
  inputSchema: CreateTaskInput,
  handler: (ctx, { homeId, ...input }) =>
    safe(() => api.post(ctx, `/v1/homes/${homeId}/tasks`, input)),
};

const LogCompletionInput = HomeId.extend({
  itemId: z.string().describe("Maintenance item id to mark complete"),
  notes: z.string().max(2000).optional(),
  contractorId: z.string().optional().describe("Contractor who performed the work, if any"),
  completedAt: z.string().datetime().optional().describe("Defaults to now if omitted"),
});

const log_maintenance_completion: Tool<typeof LogCompletionInput> = {
  name: "log_maintenance_completion",
  description:
    "Log that a maintenance item was completed. Recomputes nextDueAt based on the item's interval.",
  inputSchema: LogCompletionInput,
  handler: (ctx, { homeId, itemId, ...input }) =>
    safe(() => api.post(ctx, `/v1/homes/${homeId}/maintenance/${itemId}/completions`, input)),
};

const CreateInventoryInput = HomeId.extend({
  name: z.string().min(1).max(200),
  roomId: z.string().optional().describe("Room id; omit for unassigned"),
  brand: z.string().max(200).optional(),
  model: z.string().max(200).optional(),
  serialNumber: z.string().max(200).optional(),
  purchasedAt: z.string().datetime().optional(),
  notes: z.string().max(5000).optional(),
});

const create_inventory_item: Tool<typeof CreateInventoryInput> = {
  name: "create_inventory_item",
  description:
    "Create a new inventory item in a home (e.g. an appliance, fixture, or piece of gear).",
  inputSchema: CreateInventoryInput,
  handler: (ctx, { homeId, ...input }) =>
    safe(() => api.post(ctx, `/v1/homes/${homeId}/inventory`, input)),
};

// ─── Registry ─────────────────────────────────────────────────────────────

export const TOOLS = [
  list_homes,
  list_rooms,
  list_inventory,
  list_panels,
  list_circuits,
  list_maintenance,
  list_completions,
  list_plants,
  list_contractors,
  list_tasks,
  list_warranties,
  list_documents,
  create_task,
  log_maintenance_completion,
  create_inventory_item,
  // biome-ignore lint/suspicious/noExplicitAny: heterogeneous Zod-typed entries; the dispatcher uses each tool's own schema for parsing
] as Tool<any>[];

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

// Minimal Zod → JSON Schema for MCP `inputSchema`. We only emit what the
// MCP spec needs (type, properties, required, description, enum) — full
// Zod-to-JSON-Schema would be overkill for this tool surface.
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
