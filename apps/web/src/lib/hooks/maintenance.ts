"use client";

import type { MaintenanceCompletion, MaintenanceItem } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError, toastSuccess } from "@/lib/toasts";

export const maintenanceKey = (homeId: string) => ["maintenance", homeId] as const;
export const maintenanceItemKey = (homeId: string, id: string) =>
  ["maintenance", homeId, id] as const;
export const maintenanceCompletionsKey = (homeId: string) =>
  ["maintenance-completions", homeId] as const;

export function useMaintenanceItems(homeId: string) {
  return useQuery({
    queryKey: maintenanceKey(homeId),
    queryFn: () => apiClient.get<MaintenanceItem[]>(`/v1/homes/${homeId}/maintenance`),
    enabled: Boolean(homeId),
  });
}

export type CreateMaintenanceInput = Partial<
  Omit<MaintenanceItem, "id" | "homeId" | "createdAt" | "updatedAt">
> & {
  title: string;
  intervalType: "days" | "weeks" | "months" | "seasonal";
  intervalValue: number;
};

export function useCreateMaintenanceItem(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateMaintenanceInput) =>
      apiClient.post<MaintenanceItem>(`/v1/homes/${homeId}/maintenance`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: maintenanceKey(homeId) });
      toastSuccess("Maintenance added");
    },
    onError: (err) => toastError("Couldn't add maintenance", err),
  });
}

export type UpdateMaintenanceInput = { id: string } & Partial<
  Omit<MaintenanceItem, "id" | "homeId" | "createdAt" | "updatedAt">
>;

export function useUpdateMaintenanceItem(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateMaintenanceInput) =>
      apiClient.patch<MaintenanceItem>(`/v1/homes/${homeId}/maintenance/${id}`, patch),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: maintenanceKey(homeId) });
      const prev = qc.getQueryData<MaintenanceItem[]>(maintenanceKey(homeId));
      qc.setQueryData<MaintenanceItem[]>(
        maintenanceKey(homeId),
        (old) =>
          old?.map((m) =>
            m.id === vars.id ? ({ ...m, ...vars, updatedAt: new Date() } as MaintenanceItem) : m,
          ) ?? [],
      );
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(maintenanceKey(homeId), ctx.prev);
      toastError("Couldn't update maintenance", err);
    },
    onSuccess: (item) => {
      qc.setQueryData(maintenanceItemKey(homeId, item.id), item);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: maintenanceKey(homeId) });
    },
  });
}

export function useDeleteMaintenanceItem(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/maintenance/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: maintenanceKey(homeId) });
      toastSuccess("Maintenance removed");
    },
    onError: (err) => toastError("Couldn't delete maintenance", err),
  });
}

// ─── Completions ───────────────────────────────────────────────────────────

export function useAllMaintenanceCompletions(homeId: string) {
  return useQuery({
    queryKey: maintenanceCompletionsKey(homeId),
    queryFn: () =>
      apiClient.get<MaintenanceCompletion[]>(`/v1/homes/${homeId}/maintenance/completions`),
    enabled: Boolean(homeId),
  });
}

export type LogCompletionInput = {
  itemId: string;
  completedAt?: Date | string;
  cost?: number;
  contractorId?: string;
  notes?: string;
};

export function useLogMaintenanceCompletion(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, ...body }: LogCompletionInput) =>
      apiClient.post<MaintenanceCompletion>(
        `/v1/homes/${homeId}/maintenance/${itemId}/completions`,
        body,
      ),
    onSuccess: (_c, vars) => {
      qc.invalidateQueries({ queryKey: maintenanceKey(homeId) });
      qc.invalidateQueries({ queryKey: maintenanceItemKey(homeId, vars.itemId) });
      qc.invalidateQueries({ queryKey: maintenanceCompletionsKey(homeId) });
      toastSuccess("Logged as done");
    },
    onError: (err) => toastError("Couldn't log completion", err),
  });
}

export function useUpdateMaintenanceCompletion(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      itemId,
      completionId,
      ...patch
    }: {
      itemId: string;
      completionId: string;
      completedAt?: Date | string;
      cost?: number;
      contractorId?: string | null;
      notes?: string | null;
    }) =>
      apiClient.patch<MaintenanceCompletion>(
        `/v1/homes/${homeId}/maintenance/${itemId}/completions/${completionId}`,
        patch,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: maintenanceKey(homeId) });
      qc.invalidateQueries({ queryKey: maintenanceCompletionsKey(homeId) });
    },
  });
}

export function useDeleteMaintenanceCompletion(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, completionId }: { itemId: string; completionId: string }) =>
      apiClient.delete(`/v1/homes/${homeId}/maintenance/${itemId}/completions/${completionId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: maintenanceKey(homeId) });
      qc.invalidateQueries({ queryKey: maintenanceCompletionsKey(homeId) });
    },
  });
}
