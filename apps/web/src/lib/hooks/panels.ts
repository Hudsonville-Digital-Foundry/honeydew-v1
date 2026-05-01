"use client";

import type { ElectricalCircuit, ElectricalPanel } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export const panelsKey = (homeId: string) => ["panels", homeId] as const;
export const panelKey = (homeId: string, id: string) => ["panels", homeId, id] as const;
export const panelCircuitsKey = (homeId: string, panelId: string) =>
  ["panels", homeId, panelId, "circuits"] as const;

export function usePanels(homeId: string) {
  return useQuery({
    queryKey: panelsKey(homeId),
    queryFn: () => apiClient.get<ElectricalPanel[]>(`/v1/homes/${homeId}/panels`),
    enabled: Boolean(homeId),
  });
}

export type CreatePanelInput = Partial<
  Omit<ElectricalPanel, "id" | "homeId" | "createdAt" | "updatedAt">
> & { name: string };

export function useCreatePanel(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePanelInput) =>
      apiClient.post<ElectricalPanel>(`/v1/homes/${homeId}/panels`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: panelsKey(homeId) }),
  });
}

export type UpdatePanelInput = { id: string } & Partial<
  Omit<ElectricalPanel, "id" | "homeId" | "createdAt" | "updatedAt">
>;

export function useUpdatePanel(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdatePanelInput) =>
      apiClient.patch<ElectricalPanel>(`/v1/homes/${homeId}/panels/${id}`, patch),
    onSuccess: (panel) => {
      qc.setQueryData(panelKey(homeId, panel.id), panel);
      qc.setQueryData<ElectricalPanel[]>(
        panelsKey(homeId),
        (old) => old?.map((p) => (p.id === panel.id ? panel : p)) ?? [],
      );
      qc.invalidateQueries({ queryKey: panelsKey(homeId) });
    },
  });
}

export function useDeletePanel(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/panels/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: panelsKey(homeId) }),
  });
}

export function usePanelCircuits(homeId: string, panelId: string) {
  return useQuery({
    queryKey: panelCircuitsKey(homeId, panelId),
    queryFn: () =>
      apiClient.get<ElectricalCircuit[]>(`/v1/homes/${homeId}/panels/${panelId}/circuits`),
    enabled: Boolean(homeId) && Boolean(panelId),
  });
}

export type CreateCircuitInput = {
  panelId: string;
  label: string;
  slotNumber?: string;
  breakerSize?: number;
  breakerType?: "standard" | "gfci" | "afci" | "dual_function" | "tandem" | "other";
  poles?: "single" | "double" | "triple";
  notes?: string;
  /**
   * Rooms this circuit serves. Undefined = leave existing links unchanged.
   * Empty array = clear all links.
   */
  roomIds?: string[];
  sortOrder?: number;
};

export function useCreateCircuit(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ panelId, ...body }: CreateCircuitInput) =>
      apiClient.post<ElectricalCircuit>(`/v1/homes/${homeId}/panels/${panelId}/circuits`, body),
    onSuccess: (_c, vars) =>
      qc.invalidateQueries({ queryKey: panelCircuitsKey(homeId, vars.panelId) }),
  });
}

export type UpdateCircuitInput = {
  panelId: string;
  id: string;
} & Partial<Omit<CreateCircuitInput, "panelId">>;

export function useUpdateCircuit(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ panelId, id, ...patch }: UpdateCircuitInput) =>
      apiClient.patch<ElectricalCircuit>(
        `/v1/homes/${homeId}/panels/${panelId}/circuits/${id}`,
        patch,
      ),
    onSuccess: (_c, vars) =>
      qc.invalidateQueries({ queryKey: panelCircuitsKey(homeId, vars.panelId) }),
  });
}

export function useDeleteCircuit(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ panelId, id }: { panelId: string; id: string }) =>
      apiClient.delete(`/v1/homes/${homeId}/panels/${panelId}/circuits/${id}`),
    onSuccess: (_v, vars) =>
      qc.invalidateQueries({ queryKey: panelCircuitsKey(homeId, vars.panelId) }),
  });
}
