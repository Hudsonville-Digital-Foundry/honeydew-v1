"use client";

import type { HomeReportLink } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export const reportLinksKey = (homeId: string) => ["report-links", homeId] as const;

export function useReportLinks(homeId: string) {
  return useQuery({
    queryKey: reportLinksKey(homeId),
    queryFn: () => apiClient.get<HomeReportLink[]>(`/v1/homes/${homeId}/report-links`),
    enabled: Boolean(homeId),
  });
}

export function useCreateReportLink(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { expiresInDays?: number } = {}) =>
      apiClient.post<HomeReportLink>(`/v1/homes/${homeId}/report-links`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: reportLinksKey(homeId) }),
  });
}

export function useRevokeReportLink(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.patch(`/v1/homes/${homeId}/report-links/${id}`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: reportLinksKey(homeId) }),
  });
}
