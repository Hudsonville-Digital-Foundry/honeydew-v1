"use client";

import type { AvSpeaker, AvZone } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export const avZonesKey = (homeId: string) => ["av-zones", homeId] as const;
export const avZoneKey = (homeId: string, id: string) => ["av-zones", homeId, id] as const;
export const avZoneSpeakersKey = (homeId: string, zoneId: string) =>
  ["av-zones", homeId, zoneId, "speakers"] as const;

export function useAvZones(homeId: string) {
  return useQuery({
    queryKey: avZonesKey(homeId),
    queryFn: () => apiClient.get<AvZone[]>(`/v1/homes/${homeId}/av/zones`),
    enabled: Boolean(homeId),
  });
}

export type CreateZoneInput = Partial<Omit<AvZone, "id" | "homeId" | "createdAt" | "updatedAt">> & {
  name: string;
};

export function useCreateZone(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateZoneInput) =>
      apiClient.post<AvZone>(`/v1/homes/${homeId}/av/zones`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: avZonesKey(homeId) }),
  });
}

export type UpdateZoneInput = { id: string } & Partial<
  Omit<AvZone, "id" | "homeId" | "createdAt" | "updatedAt">
>;

export function useUpdateZone(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateZoneInput) =>
      apiClient.patch<AvZone>(`/v1/homes/${homeId}/av/zones/${id}`, patch),
    onSuccess: (zone) => {
      qc.setQueryData(avZoneKey(homeId, zone.id), zone);
      qc.setQueryData<AvZone[]>(
        avZonesKey(homeId),
        (old) => old?.map((z) => (z.id === zone.id ? zone : z)) ?? [],
      );
      qc.invalidateQueries({ queryKey: avZonesKey(homeId) });
    },
  });
}

export function useDeleteZone(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/av/zones/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: avZonesKey(homeId) }),
  });
}

export function useZoneSpeakers(homeId: string, zoneId: string) {
  return useQuery({
    queryKey: avZoneSpeakersKey(homeId, zoneId),
    queryFn: () => apiClient.get<AvSpeaker[]>(`/v1/homes/${homeId}/av/zones/${zoneId}/speakers`),
    enabled: Boolean(homeId) && Boolean(zoneId),
  });
}

export type SpeakerMountType =
  | "ceiling"
  | "wall"
  | "in_wall"
  | "outdoor"
  | "free_standing"
  | "other";

export type CreateSpeakerInput = {
  zoneId: string;
  label: string;
  mountType?: SpeakerMountType;
  roomId?: string | null;
  manufacturer?: string;
  modelNumber?: string;
  notes?: string;
  sortOrder?: number;
};

export function useCreateSpeaker(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ zoneId, ...body }: CreateSpeakerInput) =>
      apiClient.post<AvSpeaker>(`/v1/homes/${homeId}/av/zones/${zoneId}/speakers`, body),
    onSuccess: (_s, vars) =>
      qc.invalidateQueries({ queryKey: avZoneSpeakersKey(homeId, vars.zoneId) }),
  });
}

export type UpdateSpeakerInput = {
  zoneId: string;
  id: string;
} & Partial<Omit<CreateSpeakerInput, "zoneId">>;

export function useUpdateSpeaker(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ zoneId, id, ...patch }: UpdateSpeakerInput) =>
      apiClient.patch<AvSpeaker>(`/v1/homes/${homeId}/av/zones/${zoneId}/speakers/${id}`, patch),
    onSuccess: (_s, vars) =>
      qc.invalidateQueries({ queryKey: avZoneSpeakersKey(homeId, vars.zoneId) }),
  });
}

export function useDeleteSpeaker(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ zoneId, id }: { zoneId: string; id: string }) =>
      apiClient.delete(`/v1/homes/${homeId}/av/zones/${zoneId}/speakers/${id}`),
    onSuccess: (_v, vars) =>
      qc.invalidateQueries({ queryKey: avZoneSpeakersKey(homeId, vars.zoneId) }),
  });
}
