"use client";

import { Badge, Button, Card } from "@honeydew/ui";
import Link from "next/link";
import { apiClient } from "@/lib/api";
import { useSubscription } from "@/lib/hooks/billing";
import { toastPromise } from "@/lib/toasts";

function planLabel(
  plan: string | null,
  isFounder: boolean,
  status: string,
): string {
  if (isFounder) return "Founder";
  if (plan?.startsWith("family")) return "Family";
  // Trialing users haven't picked a plan yet but get Family-tier features.
  if (status === "trialing") return "Family";
  return "Free";
}

function statusLabel(status: string, trialEndsAt: string): string {
  if (status === "trialing") {
    const days = Math.max(
      0,
      Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / 86_400_000),
    );
    return `Trial — ${days} day${days === 1 ? "" : "s"} left`;
  }
  if (status === "active") return "Active";
  if (status === "past_due") return "Past due";
  if (status === "canceled") return "Canceled";
  return "Free";
}

async function openPortal() {
  const { url } = await toastPromise(
    apiClient.post<{ url: string }>("/v1/me/subscription/portal", {}),
    {
      loading: "Opening portal…",
      success: "Portal ready",
      error: "Could not open portal",
    },
  );
  window.open(url, "_blank", "noopener");
}

export function PlanSection() {
  const { data: sub, isLoading } = useSubscription();
  if (isLoading || !sub) return <Card className="p-4">Loading plan…</Card>;

  const isPaidLike = sub.status === "active" || sub.status === "past_due";
  const showUpgrade =
    sub.status === "trialing" || sub.status === "canceled" || sub.status === "free";
  // Hide the portal CTA when there's no Polar customer behind the row
  // (e.g. comped/manually-configured accounts) — clicking it would 409.
  const showManage = isPaidLike && sub.hasBillingPortal;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-medium">
              {planLabel(sub.plan, sub.isFounder, sub.status)} plan
            </h2>
            {sub.isFounder && <Badge variant="secondary">Founder</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">
            {statusLabel(sub.status, sub.trialEndsAt)}
          </p>
          {sub.currentPeriodEndsAt && (
            <p className="text-xs text-muted-foreground">
              {sub.cancelAtPeriodEnd ? "Cancels" : "Renews"} on{" "}
              {new Date(sub.currentPeriodEndsAt).toLocaleDateString()}
            </p>
          )}
        </div>
        <div>
          {showUpgrade && (
            <Button asChild>
              <Link href="/upgrade">Upgrade</Link>
            </Button>
          )}
          {showManage && (
            <Button variant="outline" onClick={openPortal}>
              Manage subscription
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
