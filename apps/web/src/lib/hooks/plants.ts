"use client";

import type { Harvest, Plant, PlantCareSchedule, PlantTask, Task } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError, toastSuccess } from "@/lib/toasts";

export const plantsKey = (homeId: string) => ["plants", homeId] as const;
export const plantKey = (homeId: string, id: string) => ["plants", homeId, id] as const;
export const plantSchedulesKey = (homeId: string, plantId: string) =>
  ["plants", homeId, plantId, "care-schedules"] as const;
export const plantHarvestsKey = (homeId: string, plantId: string) =>
  ["plants", homeId, plantId, "harvests"] as const;
export const plantTasksKey = (homeId: string, plantId: string) =>
  ["plants", homeId, plantId, "tasks"] as const;
export const plantsOverdueSummaryKey = (homeId: string) =>
  ["plants", homeId, "overdue-summary"] as const;

export function usePlantsOverdueSummary(homeId: string) {
  return useQuery({
    queryKey: plantsOverdueSummaryKey(homeId),
    queryFn: () =>
      apiClient.get<{ plantId: string }[]>(`/v1/homes/${homeId}/plants/overdue-summary`),
    enabled: Boolean(homeId),
  });
}

export function usePlantTasks(homeId: string, plantId: string) {
  return useQuery({
    queryKey: plantTasksKey(homeId, plantId),
    queryFn: () => apiClient.get<Task[]>(`/v1/homes/${homeId}/plants/${plantId}/tasks`),
    enabled: Boolean(homeId) && Boolean(plantId),
  });
}

export function useLinkPlantTask(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ plantId, taskId }: { plantId: string; taskId: string }) =>
      apiClient.post<PlantTask>(`/v1/homes/${homeId}/plants/${plantId}/tasks`, { taskId }),
    onSuccess: (_, vars) => qc.invalidateQueries({ queryKey: plantTasksKey(homeId, vars.plantId) }),
  });
}

export function useUnlinkPlantTask(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ plantId, linkId }: { plantId: string; linkId: string }) =>
      apiClient.delete(`/v1/homes/${homeId}/plants/${plantId}/tasks/${linkId}`),
    onSuccess: (_, vars) => qc.invalidateQueries({ queryKey: plantTasksKey(homeId, vars.plantId) }),
  });
}

export function usePlants(homeId: string) {
  return useQuery({
    queryKey: plantsKey(homeId),
    queryFn: () => apiClient.get<Plant[]>(`/v1/homes/${homeId}/plants`),
    enabled: Boolean(homeId),
  });
}

export type CreatePlantInput = Partial<Omit<Plant, "id" | "homeId" | "createdAt" | "updatedAt">> & {
  name: string;
  type: string;
};

export function useCreatePlant(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePlantInput) =>
      apiClient.post<Plant>(`/v1/homes/${homeId}/plants`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: plantsKey(homeId) });
      toastSuccess("Plant added");
    },
    onError: (err) => toastError("Couldn't add plant", err),
  });
}

export type UpdatePlantInput = { id: string } & Partial<
  Omit<Plant, "id" | "homeId" | "createdAt" | "updatedAt">
>;

export function useUpdatePlant(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdatePlantInput) =>
      apiClient.patch<Plant>(`/v1/homes/${homeId}/plants/${id}`, patch),
    onSuccess: (plant) => {
      qc.setQueryData(plantKey(homeId, plant.id), plant);
      qc.invalidateQueries({ queryKey: plantsKey(homeId) });
    },
  });
}

export function useDeletePlant(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/plants/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: plantsKey(homeId) });
      toastSuccess("Plant removed");
    },
    onError: (err) => toastError("Couldn't delete plant", err),
  });
}

export function usePlantCareSchedules(homeId: string, plantId: string) {
  return useQuery({
    queryKey: plantSchedulesKey(homeId, plantId),
    queryFn: () =>
      apiClient.get<PlantCareSchedule[]>(`/v1/homes/${homeId}/plants/${plantId}/care-schedules`),
    enabled: Boolean(homeId) && Boolean(plantId),
  });
}

export type CreateScheduleInput = {
  plantId: string;
  careType:
    | "water"
    | "fertilize"
    | "prune"
    | "repot"
    | "mow"
    | "aerate"
    | "weed"
    | "harvest"
    | "inspect"
    | "other";
  intervalType: "days" | "weeks" | "months" | "seasonal";
  intervalValue: number;
  season?: "spring" | "summer" | "fall" | "winter";
  assignedTo?: string;
  nextDueAt?: Date | string;
};

export function useCreatePlantCareSchedule(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ plantId, ...body }: CreateScheduleInput) =>
      apiClient.post<PlantCareSchedule>(
        `/v1/homes/${homeId}/plants/${plantId}/care-schedules`,
        body,
      ),
    onSuccess: (_s, vars) =>
      qc.invalidateQueries({ queryKey: plantSchedulesKey(homeId, vars.plantId) }),
  });
}

export function useDeletePlantCareSchedule(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ plantId, scheduleId }: { plantId: string; scheduleId: string }) =>
      apiClient.delete(`/v1/homes/${homeId}/plants/${plantId}/care-schedules/${scheduleId}`),
    onSuccess: (_v, vars) =>
      qc.invalidateQueries({ queryKey: plantSchedulesKey(homeId, vars.plantId) }),
  });
}

export function useLogPlantCareCompletion(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      plantId,
      scheduleId,
      completedAt,
      notes,
    }: {
      plantId: string;
      scheduleId: string;
      completedAt?: Date | string;
      notes?: string;
    }) =>
      apiClient.post(
        `/v1/homes/${homeId}/plants/${plantId}/care-schedules/${scheduleId}/completions`,
        { completedAt, notes },
      ),
    onSuccess: (_, vars) =>
      qc.invalidateQueries({ queryKey: plantSchedulesKey(homeId, vars.plantId) }),
  });
}

export function usePlantHarvests(homeId: string, plantId: string) {
  return useQuery({
    queryKey: plantHarvestsKey(homeId, plantId),
    queryFn: () => apiClient.get<Harvest[]>(`/v1/homes/${homeId}/plants/${plantId}/harvests`),
    enabled: Boolean(homeId) && Boolean(plantId),
  });
}

export function useCreateHarvest(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      plantId,
      ...body
    }: {
      plantId: string;
      harvestedAt?: Date | string;
      quantity?: number;
      unit?: "lbs" | "oz" | "kg" | "g" | "count" | "bunches" | "other";
      notes?: string;
    }) => apiClient.post<Harvest>(`/v1/homes/${homeId}/plants/${plantId}/harvests`, body),
    onSuccess: (_h, vars) =>
      qc.invalidateQueries({ queryKey: plantHarvestsKey(homeId, vars.plantId) }),
  });
}

export function useDeleteHarvest(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ plantId, harvestId }: { plantId: string; harvestId: string }) =>
      apiClient.delete(`/v1/homes/${homeId}/plants/${plantId}/harvests/${harvestId}`),
    onSuccess: (_v, vars) =>
      qc.invalidateQueries({ queryKey: plantHarvestsKey(homeId, vars.plantId) }),
  });
}
