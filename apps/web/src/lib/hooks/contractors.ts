"use client";

import type { Contractor, ContractorLink } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError, toastSuccess } from "@/lib/toasts";

export const contractorsKey = (homeId: string) => ["contractors", homeId] as const;
export const contractorKey = (homeId: string, id: string) => ["contractors", homeId, id] as const;
export const contractorLinksKey = (homeId: string, contractorId: string) =>
  ["contractors", homeId, contractorId, "links"] as const;
export const entityContractorsKey = (homeId: string, entity: string, id: string) =>
  ["contractors-by-entity", homeId, entity, id] as const;

export type ContractorEntity = "tasks" | "inventory" | "maintenance";

export type LinkedContractor = Contractor & { linkId: string };

export function useContractorLinks(homeId: string, contractorId: string) {
  return useQuery({
    queryKey: contractorLinksKey(homeId, contractorId),
    queryFn: () =>
      apiClient.get<ContractorLink[]>(`/v1/homes/${homeId}/contractors/${contractorId}/links`),
    enabled: Boolean(homeId) && Boolean(contractorId),
  });
}

export function useEntityContractors(homeId: string, entity: ContractorEntity, id: string) {
  return useQuery({
    queryKey: entityContractorsKey(homeId, entity, id),
    queryFn: () =>
      apiClient.get<LinkedContractor[]>(`/v1/homes/${homeId}/${entity}/${id}/contractors`),
    enabled: Boolean(homeId) && Boolean(id),
  });
}

export function useContractors(homeId: string) {
  return useQuery({
    queryKey: contractorsKey(homeId),
    queryFn: () => apiClient.get<Contractor[]>(`/v1/homes/${homeId}/contractors`),
    enabled: Boolean(homeId),
  });
}

export type CreateContractorInput = Partial<
  Omit<Contractor, "id" | "homeId" | "createdAt" | "updatedAt">
> & { name: string };

export function useCreateContractor(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateContractorInput) =>
      apiClient.post<Contractor>(`/v1/homes/${homeId}/contractors`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: contractorsKey(homeId) }),
    onError: (err) => toastError("Couldn't add contractor", err),
  });
}

export type UpdateContractorInput = { id: string } & Partial<
  Omit<Contractor, "id" | "homeId" | "createdAt" | "updatedAt">
>;

export function useUpdateContractor(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateContractorInput) =>
      apiClient.patch<Contractor>(`/v1/homes/${homeId}/contractors/${id}`, patch),
    onSuccess: (c) => {
      qc.setQueryData(contractorKey(homeId, c.id), c);
      qc.setQueryData<Contractor[]>(
        contractorsKey(homeId),
        (old) => old?.map((x) => (x.id === c.id ? c : x)) ?? [],
      );
      qc.invalidateQueries({ queryKey: contractorsKey(homeId) });
    },
    onError: (err) => toastError("Couldn't update contractor", err),
  });
}

export function useDeleteContractor(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/contractors/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: contractorsKey(homeId) });
      toastSuccess("Contractor removed");
    },
    onError: (err) => toastError("Couldn't delete contractor", err),
  });
}

// ─── Contractor links ──────────────────────────────────────────────────────
// Parent entities carry their own cache — invalidate them on link changes so
// the parent's "contractors" list re-reads.

export type LinkInput = {
  contractorId: string;
  entityType: "task" | "maintenance_item" | "inventory_item";
  entityId: string;
};

export function useLinkContractor(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ contractorId, entityType, entityId }: LinkInput) =>
      apiClient.post<ContractorLink>(`/v1/homes/${homeId}/contractors/${contractorId}/links`, {
        entityType,
        entityId,
      }),
    onSuccess: (_link, vars) => {
      qc.invalidateQueries({ queryKey: contractorsKey(homeId) });
      qc.invalidateQueries({ queryKey: contractorLinksKey(homeId, vars.contractorId) });
      qc.invalidateQueries({ queryKey: ["contractors-by-entity", homeId] });
      // Surface in parent entity's cache too; caller may additionally invalidate.
      qc.invalidateQueries({ queryKey: [vars.entityType, homeId, vars.entityId] });
    },
  });
}

export function useUnlinkContractor(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ contractorId, linkId }: { contractorId: string; linkId: string }) =>
      apiClient.delete(`/v1/homes/${homeId}/contractors/${contractorId}/links/${linkId}`),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: contractorsKey(homeId) });
      qc.invalidateQueries({ queryKey: contractorLinksKey(homeId, vars.contractorId) });
      qc.invalidateQueries({ queryKey: ["contractors-by-entity", homeId] });
    },
  });
}
