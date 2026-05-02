"use client";

import type { ControlPlatform, ControlSystem } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError } from "@/lib/toasts";

export const controlSystemsKey = (homeId: string) => ["control-systems", homeId] as const;
export const controlSystemKey = (homeId: string, id: string) =>
  ["control-systems", homeId, id] as const;

export function useControlSystems(homeId: string) {
  return useQuery({
    queryKey: controlSystemsKey(homeId),
    queryFn: () => apiClient.get<ControlSystem[]>(`/v1/homes/${homeId}/control-systems`),
    enabled: Boolean(homeId),
  });
}

export type CreateControlSystemInput = {
  platform: ControlPlatform;
  hubLocation?: string;
  hubModel?: string;
  contractorId?: string | null;
  notes?: string;
};

export function useCreateControlSystem(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateControlSystemInput) =>
      apiClient.post<ControlSystem>(`/v1/homes/${homeId}/control-systems`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: controlSystemsKey(homeId) }),
    onError: (err) => toastError("Couldn't add control system", err),
  });
}

export type UpdateControlSystemInput = { id: string } & Partial<CreateControlSystemInput>;

export function useUpdateControlSystem(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateControlSystemInput) =>
      apiClient.patch<ControlSystem>(`/v1/homes/${homeId}/control-systems/${id}`, patch),
    onSuccess: (system) => {
      qc.setQueryData(controlSystemKey(homeId, system.id), system);
      qc.invalidateQueries({ queryKey: controlSystemsKey(homeId) });
    },
    onError: (err) => toastError("Couldn't update control system", err),
  });
}

export function useDeleteControlSystem(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/control-systems/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: controlSystemsKey(homeId) }),
    onError: (err) => toastError("Couldn't delete control system", err),
  });
}
