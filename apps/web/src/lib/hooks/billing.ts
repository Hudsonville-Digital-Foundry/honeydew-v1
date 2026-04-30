"use client";

import { useQuery } from "@tanstack/react-query";
import type { BillingPlanSlug } from "@honeydew/core";
import { apiClient } from "@/lib/api";

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "free";
export type SubscriptionPlan = BillingPlanSlug;
export type SubscriptionTier = "free" | "family" | "founder";

export type SubscriptionUsage = {
  homes: { used: number; limit: number | null };
  members: { used: number; limit: number | null };
  storage: { usedBytes: number; limitBytes: number };
};

export type Subscription = {
  organizationId: string;
  status: SubscriptionStatus;
  plan: SubscriptionPlan | null;
  isFounder: boolean;
  trialEndsAt: string;
  currentPeriodEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
  founderSpotsAvailable: number;
  effectiveTier: SubscriptionTier;
  usage: SubscriptionUsage;
  hasBillingPortal: boolean;
};

export function useSubscription() {
  return useQuery({
    queryKey: ["subscription"],
    queryFn: () => apiClient.get<Subscription>("/v1/me/subscription"),
    staleTime: 60_000,
  });
}
