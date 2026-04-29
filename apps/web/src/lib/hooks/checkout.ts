"use client";

import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import type { SubscriptionPlan } from "./billing";

export function useStartCheckout() {
  return useMutation({
    mutationFn: (plan: SubscriptionPlan) =>
      apiClient.post<{ url: string }>("/v1/me/subscription/checkout", { plan }),
    onSuccess: ({ url }) => {
      // Bounce straight to Polar — they handle the card capture.
      window.location.href = url;
    },
  });
}
