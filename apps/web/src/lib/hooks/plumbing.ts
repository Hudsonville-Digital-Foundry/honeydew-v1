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
import { toastError } from "@/lib/toasts";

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
  // Nullable text fields accept null to clear the column. Sending undefined
  // (omitting the key) leaves the existing value untouched on PATCH.
  location?: string | null;
  roomId?: string | null;
  notes?: string | null;
};

export function useCreateShutoff(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateShutoffInput) =>
      apiClient.post<PlumbingShutoff>(`/v1/homes/${homeId}/plumbing/shutoffs`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: shutoffsKey(homeId) }),
    onError: (err) => toastError("Couldn't add shutoff", err),
  });
}

export type UpdateShutoffInput = { id: string } & Partial<CreateShutoffInput>;

export function useUpdateShutoff(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateShutoffInput) =>
      apiClient.patch<PlumbingShutoff>(`/v1/homes/${homeId}/plumbing/shutoffs/${id}`, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: shutoffsKey(homeId) }),
    onError: (err) => toastError("Couldn't update shutoff", err),
  });
}

export function useDeleteShutoff(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/plumbing/shutoffs/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: shutoffsKey(homeId) }),
    onError: (err) => toastError("Couldn't delete shutoff", err),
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
  manufacturer?: string | null;
  modelNumber?: string | null;
  finish?: string | null;
  installDate?: Date | null;
  notes?: string | null;
};

export function useCreateFixture(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateFixtureInput) =>
      apiClient.post<PlumbingFixture>(`/v1/homes/${homeId}/plumbing/fixtures`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: fixturesKey(homeId) }),
    onError: (err) => toastError("Couldn't add fixture", err),
  });
}

export type UpdateFixtureInput = { id: string } & Partial<CreateFixtureInput>;

export function useUpdateFixture(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateFixtureInput) =>
      apiClient.patch<PlumbingFixture>(`/v1/homes/${homeId}/plumbing/fixtures/${id}`, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: fixturesKey(homeId) }),
    onError: (err) => toastError("Couldn't update fixture", err),
  });
}

export function useDeleteFixture(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/plumbing/fixtures/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: fixturesKey(homeId) }),
    onError: (err) => toastError("Couldn't delete fixture", err),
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
  location?: string | null;
  roomId?: string | null;
  manufacturer?: string | null;
  modelNumber?: string | null;
  serialNumber?: string | null;
  installDate?: Date | null;
  capacity?: string | null;
  serviceNotes?: string | null;
  notes?: string | null;
};

export function useCreatePlumbingEquipment(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePlumbingEquipmentInput) =>
      apiClient.post<PlumbingEquipment>(`/v1/homes/${homeId}/plumbing/equipment`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: equipmentKey(homeId) }),
    onError: (err) => toastError("Couldn't add equipment", err),
  });
}

export type UpdatePlumbingEquipmentInput = { id: string } & Partial<CreatePlumbingEquipmentInput>;

export function useUpdatePlumbingEquipment(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdatePlumbingEquipmentInput) =>
      apiClient.patch<PlumbingEquipment>(`/v1/homes/${homeId}/plumbing/equipment/${id}`, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: equipmentKey(homeId) }),
    onError: (err) => toastError("Couldn't update equipment", err),
  });
}

export function useDeletePlumbingEquipment(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/plumbing/equipment/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: equipmentKey(homeId) }),
    onError: (err) => toastError("Couldn't delete equipment", err),
  });
}
