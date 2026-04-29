"use client";

import Link from "next/link";
import { MSym } from "@/components/msym";
import { useSubscription } from "@/lib/hooks";

function daysBetween(future: Date, now: Date): number {
  const ms = future.getTime() - now.getTime();
  return Math.max(0, Math.ceil(ms / (24 * 60 * 60 * 1000)));
}

export function TrialBanner() {
  const { data: sub } = useSubscription();
  if (!sub) return null;

  const now = new Date();

  if (sub.status === "trialing") {
    const days = daysBetween(new Date(sub.trialEndsAt), now);
    if (days <= 0) return null; // Server hasn't flipped to 'free' yet — banner will show on next refresh.
    return (
      <Banner
        tone="info"
        icon="schedule"
        message={`Trial ends in ${days} day${days === 1 ? "" : "s"}.`}
        cta={{ label: "Upgrade now", href: "/upgrade" }}
      />
    );
  }

  if (sub.status === "free") {
    return (
      <Banner
        tone="warning"
        icon="lock"
        message="Trial ended — you're on the Free tier. Upgrade to add more homes, members, and storage."
        cta={{ label: "Upgrade", href: "/upgrade" }}
      />
    );
  }

  if (sub.status === "past_due") {
    return (
      <Banner
        tone="warning"
        icon="error"
        message="Your last payment didn't go through. Update your card to keep Family features."
        cta={{ label: "Manage billing", href: "/settings#billing" }}
      />
    );
  }

  if (sub.status === "canceled") {
    return (
      <Banner
        tone="warning"
        icon="lock"
        message="Subscription ended — you're on the Free tier."
        cta={{ label: "Resubscribe", href: "/upgrade" }}
      />
    );
  }

  // active — no banner.
  return null;
}

function Banner({
  tone,
  icon,
  message,
  cta,
}: {
  tone: "info" | "warning";
  icon: string;
  message: string;
  cta: { label: string; href: string };
}) {
  const toneClasses =
    tone === "warning"
      ? "border-destructive/40 bg-destructive/10 text-foreground"
      : "border-primary/30 bg-primary/10 text-foreground";

  return (
    <div className={`flex items-center gap-3 border-b px-4 py-2 text-sm sm:px-6 ${toneClasses}`}>
      <MSym
        name={icon}
        size={16}
        className={tone === "warning" ? "text-destructive" : "text-primary"}
      />
      <span className="flex-1">{message}</span>
      <Link
        href={cta.href}
        className="rounded-md border border-foreground/20 bg-background/60 px-3 py-1 text-xs font-medium text-foreground hover:bg-background"
      >
        {cta.label}
      </Link>
    </div>
  );
}
