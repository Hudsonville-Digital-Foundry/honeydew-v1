"use client";

import type { InventoryItem } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError, toastSuccess } from "@/lib/toasts";

export const inventoryKey = (homeId: string) => ["inventory", homeId] as const;
export const inventoryItemKey = (homeId: string, id: string) => ["inventory", homeId, id] as const;

export function useInventoryItems(homeId: string) {
  return useQuery({
    queryKey: inventoryKey(homeId),
    queryFn: () => apiClient.get<InventoryItem[]>(`/v1/homes/${homeId}/inventory`),
    enabled: Boolean(homeId),
  });
}

export type CreateInventoryInput = Partial<
  Omit<InventoryItem, "id" | "homeId" | "createdAt" | "updatedAt">
> & { name: string };

export function useCreateInventoryItem(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInventoryInput) =>
      apiClient.post<InventoryItem>(`/v1/homes/${homeId}/inventory`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: inventoryKey(homeId) });
      toastSuccess("Item added");
    },
    onError: (err) => toastError("Couldn't add item", err),
  });
}

export type UpdateInventoryInput = { id: string } & Partial<
  Omit<InventoryItem, "id" | "homeId" | "createdAt" | "updatedAt">
>;

export function useUpdateInventoryItem(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateInventoryInput) =>
      apiClient.patch<InventoryItem>(`/v1/homes/${homeId}/inventory/${id}`, patch),
    onSuccess: (item) => {
      qc.setQueryData(inventoryItemKey(homeId, item.id), item);
      qc.invalidateQueries({ queryKey: inventoryKey(homeId) });
    },
    onError: (err) => toastError("Couldn't update item", err),
  });
}

export function useDeleteInventoryItem(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/inventory/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: inventoryKey(homeId) });
      toastSuccess("Item removed");
    },
    onError: (err) => toastError("Couldn't delete item", err),
  });
}
