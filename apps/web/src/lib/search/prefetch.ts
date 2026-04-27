import type {
  Contractor,
  Document,
  InventoryItem,
  MaintenanceItem,
  Plant,
  ProjectSummary,
  Room,
  Task,
  Warranty,
} from "@honeydew/core";
import type { QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import {
  contractorsKey,
  documentsKey,
  inventoryKey,
  maintenanceKey,
  plantsKey,
  projectsKey,
  roomsKey,
  tasksKey,
  warrantiesKey,
} from "@/lib/hooks";
import type { SearchableType } from "./types";

const CONCURRENCY = 3;

type PrefetchSpec = {
  type: SearchableType;
  queryKey: readonly unknown[];
  queryFn: () => Promise<unknown>;
};

export function buildPrefetchSpecs(homeId: string): PrefetchSpec[] {
  return [
    {
      type: "task",
      queryKey: tasksKey(homeId),
      queryFn: () => apiClient.get<Task[]>(`/v1/homes/${homeId}/tasks`),
    },
    {
      type: "inventory",
      queryKey: inventoryKey(homeId),
      queryFn: () => apiClient.get<InventoryItem[]>(`/v1/homes/${homeId}/inventory`),
    },
    {
      type: "contractor",
      queryKey: contractorsKey(homeId),
      queryFn: () => apiClient.get<Contractor[]>(`/v1/homes/${homeId}/contractors`),
    },
    {
      type: "document",
      queryKey: documentsKey(homeId),
      queryFn: () => apiClient.get<Document[]>(`/v1/homes/${homeId}/documents`),
    },
    {
      type: "maintenance",
      queryKey: maintenanceKey(homeId),
      queryFn: () => apiClient.get<MaintenanceItem[]>(`/v1/homes/${homeId}/maintenance`),
    },
    {
      type: "plant",
      queryKey: plantsKey(homeId),
      queryFn: () => apiClient.get<Plant[]>(`/v1/homes/${homeId}/plants`),
    },
    {
      type: "project",
      queryKey: projectsKey(homeId),
      queryFn: () => apiClient.get<ProjectSummary[]>(`/v1/homes/${homeId}/projects`),
    },
    {
      type: "room",
      queryKey: roomsKey(homeId),
      queryFn: () => apiClient.get<Room[]>(`/v1/homes/${homeId}/rooms`),
    },
    {
      type: "warranty",
      queryKey: warrantiesKey(homeId),
      queryFn: () => apiClient.get<Warranty[]>(`/v1/homes/${homeId}/warranties`),
    },
  ];
}

export async function prefetchAllSearchSources(
  queryClient: QueryClient,
  homeId: string,
): Promise<void> {
  const specs = buildPrefetchSpecs(homeId);
  const queue = [...specs];
  const workers = Array.from({ length: CONCURRENCY }, () => worker(queue, queryClient));
  await Promise.all(workers);
}

async function worker(queue: PrefetchSpec[], queryClient: QueryClient): Promise<void> {
  while (true) {
    const spec = queue.shift();
    if (!spec) return;
    try {
      await queryClient.prefetchQuery({
        queryKey: spec.queryKey,
        queryFn: spec.queryFn,
        staleTime: 30_000,
      });
    } catch {
      /* swallow — partial index is acceptable */
    }
  }
}
