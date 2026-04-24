"use client";

import type { Home, HomeMember } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export type HomeMemberWithUser = HomeMember & {
  email: string | null;
  name: string | null;
};

export const homesKey = ["homes"] as const;
export const homeKey = (homeId: string) => ["homes", homeId] as const;
export const homeMembersKey = (homeId: string) => ["home-members", homeId] as const;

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

export function useHomeMembers(homeId: string) {
  return useQuery({
    queryKey: homeMembersKey(homeId),
    queryFn: () => apiClient.get<HomeMemberWithUser[]>(`/v1/homes/${homeId}/members`),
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
