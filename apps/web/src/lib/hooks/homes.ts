"use client";

import type { Home } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

/**
 * A member of an organization, surfaced in the settings members section.
 * The shape mirrors what Better Auth's `getFullOrganization` returns, with the
 * name/email picked off the joined user record.
 */
export type OrgMember = {
  id: string;
  userId: string;
  role: string;
  name: string | null;
  email: string | null;
  createdAt: string;
};

export const homesKey = ["homes"] as const;
export const homeKey = (homeId: string) => ["homes", homeId] as const;
export const orgMembersKey = (organizationId: string) => ["org-members", organizationId] as const;

export function useHomes() {
  return useQuery({
    queryKey: homesKey,
    queryFn: () => apiClient.get<Home[]>("/v1/homes"),
  });
}

export function useHome(homeId: string) {
  return useQuery({
    queryKey: homeKey(homeId),
    queryFn: () => apiClient.get<Home>(`/v1/homes/${homeId}`),
    enabled: Boolean(homeId),
  });
}

export function useCreateHome() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; address?: string | null }) =>
      apiClient.post<Home>("/v1/homes", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: homesKey }),
  });
}

export function useUpdateHome(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Home>) => apiClient.patch<Home>(`/v1/homes/${homeId}`, patch),
    onSuccess: (home) => {
      qc.setQueryData(homeKey(homeId), home);
      qc.invalidateQueries({ queryKey: homesKey });
    },
  });
}

export function useDeleteHome() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (homeId: string) => apiClient.delete(`/v1/homes/${homeId}`),
    onSuccess: (_data, homeId) => {
      qc.removeQueries({ queryKey: homeKey(homeId) });
      qc.invalidateQueries({ queryKey: homesKey });
      qc.invalidateQueries({ queryKey: ["subscription"] }); // usage counts change
    },
  });
}
