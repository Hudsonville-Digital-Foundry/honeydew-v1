"use client";

import type { LvCabinet, LvRun } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export const lvCabinetsKey = (homeId: string) => ["lv-cabinets", homeId] as const;
export const lvCabinetKey = (homeId: string, id: string) => ["lv-cabinets", homeId, id] as const;
export const lvCabinetRunsKey = (homeId: string, cabinetId: string) =>
  ["lv-cabinets", homeId, cabinetId, "runs"] as const;

export function useLvCabinets(homeId: string) {
  return useQuery({
    queryKey: lvCabinetsKey(homeId),
    queryFn: () => apiClient.get<LvCabinet[]>(`/v1/homes/${homeId}/cabinets`),
    enabled: Boolean(homeId),
  });
}

export type CreateCabinetInput = Partial<
  Omit<LvCabinet, "id" | "homeId" | "createdAt" | "updatedAt">
> & { name: string };

export function useCreateCabinet(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCabinetInput) =>
      apiClient.post<LvCabinet>(`/v1/homes/${homeId}/cabinets`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: lvCabinetsKey(homeId) }),
  });
}

export type UpdateCabinetInput = { id: string } & Partial<
  Omit<LvCabinet, "id" | "homeId" | "createdAt" | "updatedAt">
>;

export function useUpdateCabinet(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateCabinetInput) =>
      apiClient.patch<LvCabinet>(`/v1/homes/${homeId}/cabinets/${id}`, patch),
    onSuccess: (cabinet) => {
      qc.setQueryData(lvCabinetKey(homeId, cabinet.id), cabinet);
      qc.setQueryData<LvCabinet[]>(
        lvCabinetsKey(homeId),
        (old) => old?.map((c) => (c.id === cabinet.id ? cabinet : c)) ?? [],
      );
      qc.invalidateQueries({ queryKey: lvCabinetsKey(homeId) });
    },
  });
}

export function useDeleteCabinet(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/cabinets/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: lvCabinetsKey(homeId) }),
  });
}

export function useCabinetRuns(homeId: string, cabinetId: string) {
  return useQuery({
    queryKey: lvCabinetRunsKey(homeId, cabinetId),
    queryFn: () => apiClient.get<LvRun[]>(`/v1/homes/${homeId}/cabinets/${cabinetId}/runs`),
    enabled: Boolean(homeId) && Boolean(cabinetId),
  });
}

export type CableType =
  | "cat5e"
  | "cat6"
  | "cat6a"
  | "cat7"
  | "rg6"
  | "rg11"
  | "fiber_multimode"
  | "fiber_singlemode"
  | "speaker_wire"
  | "other";

export type CreateRunInput = {
  cabinetId: string;
  label: string;
  cableType: CableType;
  destination?: string;
  roomId?: string | null;
  notes?: string;
  sortOrder?: number;
};

export function useCreateRun(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ cabinetId, ...body }: CreateRunInput) =>
      apiClient.post<LvRun>(`/v1/homes/${homeId}/cabinets/${cabinetId}/runs`, body),
    onSuccess: (_r, vars) =>
      qc.invalidateQueries({ queryKey: lvCabinetRunsKey(homeId, vars.cabinetId) }),
  });
}

export type UpdateRunInput = {
  cabinetId: string;
  id: string;
} & Partial<Omit<CreateRunInput, "cabinetId">>;

export function useUpdateRun(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ cabinetId, id, ...patch }: UpdateRunInput) =>
      apiClient.patch<LvRun>(`/v1/homes/${homeId}/cabinets/${cabinetId}/runs/${id}`, patch),
    onSuccess: (_r, vars) =>
      qc.invalidateQueries({ queryKey: lvCabinetRunsKey(homeId, vars.cabinetId) }),
  });
}

export function useDeleteRun(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ cabinetId, id }: { cabinetId: string; id: string }) =>
      apiClient.delete(`/v1/homes/${homeId}/cabinets/${cabinetId}/runs/${id}`),
    onSuccess: (_v, vars) =>
      qc.invalidateQueries({ queryKey: lvCabinetRunsKey(homeId, vars.cabinetId) }),
  });
}
