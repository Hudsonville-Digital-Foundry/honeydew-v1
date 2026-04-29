"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export type OnboardingState = {
  welcomeDismissedAt: string | null;
  counts: {
    rooms: number;
    tasks: number;
    members: number;
    documents: number;
    carePlanInstalls: number;
  };
};

export function useOnboarding(homeId: string) {
  return useQuery({
    queryKey: ["onboarding", homeId],
    queryFn: () => apiClient.get<OnboardingState>(`/v1/homes/${homeId}/me/onboarding`),
    staleTime: 30_000,
  });
}

export function useDismissWelcome(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiClient.post<{ welcomeDismissedAt: string }>(`/v1/homes/${homeId}/me/dismiss-welcome`, {}),
    onSuccess: ({ welcomeDismissedAt }) => {
      qc.setQueryData<OnboardingState>(["onboarding", homeId], (prev) =>
        prev ? { ...prev, welcomeDismissedAt } : prev,
      );
    },
  });
}
