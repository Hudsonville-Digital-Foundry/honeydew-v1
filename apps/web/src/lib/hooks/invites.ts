"use client";

import type { HomeInvite } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export const invitesKey = (homeId: string) => ["invites", homeId] as const;

export function useInvites(homeId: string) {
  return useQuery({
    queryKey: invitesKey(homeId),
    queryFn: () => apiClient.get<HomeInvite[]>(`/v1/homes/${homeId}/invites`),
    enabled: Boolean(homeId),
  });
}

export function useCreateInvite(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ email, role }: { email: string; role?: "owner" | "member" | "guest" }) =>
      apiClient.post<HomeInvite>(`/v1/homes/${homeId}/invites`, { email, role }),
    onSuccess: () => qc.invalidateQueries({ queryKey: invitesKey(homeId) }),
  });
}

export function useRevokeInvite(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) =>
      apiClient.delete(`/v1/homes/${homeId}/invites/${inviteId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: invitesKey(homeId) }),
  });
}

export function useAcceptInvite() {
  return useMutation({
    mutationFn: ({ homeId, token }: { homeId: string; token: string }) =>
      apiClient.post<{ homeId: string; role: "owner" | "member" | "guest" }>(
        `/v1/homes/${homeId}/invites/accept`,
        { token },
      ),
  });
}
