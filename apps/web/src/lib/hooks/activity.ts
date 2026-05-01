"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export type ActivityKind =
  | "task_completed"
  | "maintenance_completed"
  | "project_created"
  | "warranty_created"
  | "inventory_created"
  | "document_uploaded"
  | "plant_created"
  | "harvest_logged";

export type ActivityEvent = {
  id: string;
  kind: ActivityKind;
  title: string;
  detail: string | null;
  actorId: string | null;
  link: string | null;
  timestamp: string;
};

export function useActivity(homeId: string, limit = 50) {
  return useQuery({
    queryKey: ["activity", homeId, limit],
    enabled: Boolean(homeId),
    queryFn: () => apiClient.get<ActivityEvent[]>(`/v1/homes/${homeId}/activity?limit=${limit}`),
    staleTime: 30_000,
  });
}
