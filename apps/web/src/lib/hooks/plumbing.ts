"use client";

import type {
  FixtureType,
  PlumbingEquipment,
  PlumbingEquipmentType,
  PlumbingFixture,
  PlumbingShutoff,
  ShutoffType,
} from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

// ─── Shutoffs ────────────────────────────────────────────────────────────

export const shutoffsKey = (homeId: string) => ["plumbing", "shutoffs", homeId] as const;

export function useShutoffs(homeId: string) {
  return useQuery({
    queryKey: shutoffsKey(homeId),
    queryFn: () => apiClient.get<PlumbingShutoff[]>(`/v1/homes/${homeId}/plumbing/shutoffs`),
    enabled: Boolean(homeId),
  });
}

export type CreateShutoffInput = {
  name: string;
  shutoffType: ShutoffType;
  location?: string;
  roomId?: string | null;
  notes?: string;
};

export function useCreateShutoff(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateShutoffInput) =>
      apiClient.post<PlumbingShutoff>(`/v1/homes/${homeId}/plumbing/shutoffs`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: shutoffsKey(homeId) }),
  });
}

export type UpdateShutoffInput = { id: string } & Partial<CreateShutoffInput>;

export function useUpdateShutoff(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateShutoffInput) =>
      apiClient.patch<PlumbingShutoff>(`/v1/homes/${homeId}/plumbing/shutoffs/${id}`, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: shutoffsKey(homeId) }),
  });
}

export function useDeleteShutoff(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/plumbing/shutoffs/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: shutoffsKey(homeId) }),
  });
}

// ─── Fixtures ────────────────────────────────────────────────────────────

export const fixturesKey = (homeId: string) => ["plumbing", "fixtures", homeId] as const;

export function useFixtures(homeId: string) {
  return useQuery({
    queryKey: fixturesKey(homeId),
    queryFn: () => apiClient.get<PlumbingFixture[]>(`/v1/homes/${homeId}/plumbing/fixtures`),
    enabled: Boolean(homeId),
  });
}

export type CreateFixtureInput = {
  name: string;
  fixtureType: FixtureType;
  roomId?: string | null;
  manufacturer?: string;
  modelNumber?: string;
  finish?: string;
  installDate?: Date;
  notes?: string;
};

export function useCreateFixture(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateFixtureInput) =>
      apiClient.post<PlumbingFixture>(`/v1/homes/${homeId}/plumbing/fixtures`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: fixturesKey(homeId) }),
  });
}

export type UpdateFixtureInput = { id: string } & Partial<CreateFixtureInput>;

export function useUpdateFixture(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateFixtureInput) =>
      apiClient.patch<PlumbingFixture>(`/v1/homes/${homeId}/plumbing/fixtures/${id}`, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: fixturesKey(homeId) }),
  });
}

export function useDeleteFixture(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/plumbing/fixtures/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: fixturesKey(homeId) }),
  });
}

// ─── Equipment ───────────────────────────────────────────────────────────

export const equipmentKey = (homeId: string) => ["plumbing", "equipment", homeId] as const;

export function usePlumbingEquipment(homeId: string) {
  return useQuery({
    queryKey: equipmentKey(homeId),
    queryFn: () => apiClient.get<PlumbingEquipment[]>(`/v1/homes/${homeId}/plumbing/equipment`),
    enabled: Boolean(homeId),
  });
}

export type CreatePlumbingEquipmentInput = {
  name: string;
  equipmentType: PlumbingEquipmentType;
  location?: string;
  roomId?: string | null;
  manufacturer?: string;
  modelNumber?: string;
  serialNumber?: string;
  installDate?: Date;
  capacity?: string;
  serviceNotes?: string;
  notes?: string;
};

export function useCreatePlumbingEquipment(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePlumbingEquipmentInput) =>
      apiClient.post<PlumbingEquipment>(`/v1/homes/${homeId}/plumbing/equipment`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: equipmentKey(homeId) }),
  });
}

export type UpdatePlumbingEquipmentInput = { id: string } & Partial<CreatePlumbingEquipmentInput>;

export function useUpdatePlumbingEquipment(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdatePlumbingEquipmentInput) =>
      apiClient.patch<PlumbingEquipment>(`/v1/homes/${homeId}/plumbing/equipment/${id}`, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: equipmentKey(homeId) }),
  });
}

export function useDeletePlumbingEquipment(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/plumbing/equipment/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: equipmentKey(homeId) }),
  });
}
