import type { Task } from "@honeydew/core";
import type { SyncClient } from "@honeydew/sync-client";
import { createCollection } from "@tanstack/db";
import { pushMutation } from "../push";
import { fromTs, fromTsRequired, toTs } from "../serialize";
import { createSyncAdapter } from "../sync-adapter";

function deserialize(row: Record<string, unknown>): Task {
  return {
    id: row.id as string,
    homeId: row.homeId as string,
    title: row.title as string,
    description: (row.description as string | null) ?? null,
    status: (row.status as Task["status"]) ?? "todo",
    priority: (row.priority as Task["priority"]) ?? "medium",
    dueDate: fromTs(row.dueDate),
    assignedTo: (row.assignedTo as string | null) ?? null,
    completedAt: fromTs(row.completedAt),
    createdAt: fromTsRequired(row.createdAt),
    updatedAt: fromTsRequired(row.updatedAt),
  };
}

function serialize(task: Partial<Task>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (task.id !== undefined) out.id = task.id;
  if (task.homeId !== undefined) out.homeId = task.homeId;
  if (task.title !== undefined) out.title = task.title;
  if (task.description !== undefined) out.description = task.description ?? null;
  if (task.status !== undefined) out.status = task.status;
  if (task.priority !== undefined) out.priority = task.priority;
  if (task.dueDate !== undefined) out.dueDate = toTs(task.dueDate);
  if (task.assignedTo !== undefined) out.assignedTo = task.assignedTo ?? null;
  if (task.completedAt !== undefined) out.completedAt = toTs(task.completedAt);
  if (task.createdAt !== undefined) out.createdAt = toTs(task.createdAt);
  if (task.updatedAt !== undefined) out.updatedAt = toTs(task.updatedAt);
  return out;
}

type Options = {
  homeId: string;
  clientId: string;
  syncEngineUrl: string;
  client: SyncClient;
};

export function createTasksCollection({ homeId, clientId, syncEngineUrl, client }: Options) {
  const push = (
    type: "insert" | "update" | "delete",
    rowId: string,
    data: Record<string, unknown> | null,
  ) => pushMutation(client, clientId, "tasks", type, rowId, data);

  return createCollection<Task, string>({
    id: `tasks:${homeId}`,
    getKey: (task) => task.id,
    sync: createSyncAdapter<Task, string>({
      table: "tasks",
      client,
      syncEngineUrl,
      homeId,
      deserialize,
    }),
    onInsert: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("insert", m.key, serialize(m.modified));
      }
    },
    onUpdate: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("update", m.key, serialize(m.modified));
      }
    },
    onDelete: async ({ transaction }) => {
      for (const m of transaction.mutations) {
        await push("delete", m.key, null);
      }
    },
  });
}

export type TasksCollection = ReturnType<typeof createTasksCollection>;
