"use client";

import type { Warranty } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export const warrantiesKey = (homeId: string) => ["warranties", homeId] as const;
export const warrantyKey = (homeId: string, id: string) => ["warranties", homeId, id] as const;

export function useWarranties(homeId: string) {
  return useQuery({
    queryKey: warrantiesKey(homeId),
    queryFn: () => apiClient.get<Warranty[]>(`/v1/homes/${homeId}/warranties`),
    enabled: Boolean(homeId),
  });
}

export type CreateWarrantyInput = Partial<
  Omit<Warranty, "id" | "homeId" | "createdAt" | "updatedAt">
> & {
  inventoryItemId: string;
  name: string;
  expiresAt: Date | string;
};

export function useCreateWarranty(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWarrantyInput) =>
      apiClient.post<Warranty>(`/v1/homes/${homeId}/warranties`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: warrantiesKey(homeId) }),
  });
}

export type UpdateWarrantyInput = { id: string } & Partial<
  Omit<Warranty, "id" | "homeId" | "inventoryItemId" | "createdAt" | "updatedAt">
>;

export function useUpdateWarranty(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateWarrantyInput) =>
      apiClient.patch<Warranty>(`/v1/homes/${homeId}/warranties/${id}`, patch),
    onSuccess: (w) => {
      qc.setQueryData(warrantyKey(homeId, w.id), w);
      qc.invalidateQueries({ queryKey: warrantiesKey(homeId) });
    },
  });
}

export function useDeleteWarranty(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/warranties/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: warrantiesKey(homeId) }),
  });
}
