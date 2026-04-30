"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { KodamaCard } from "@/components/kodama-card";
import { MSym } from "@/components/msym";
import { ApiError } from "@/lib/api";
import { type SubscriptionPlan, useStartCheckout, useSubscription } from "@/lib/hooks";

function checkoutErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === "BILLING_PROVIDER_ERROR") return err.message;
    if (err.code === "CONFLICT") return "Founder pricing just sold out — refresh to see the standard plan.";
  }
  return "Couldn't start checkout. Try again, or get in touch if it keeps failing.";
}

export default function UpgradePage() {
  return (
    <Suspense fallback={null}>
      <UpgradeInner />
    </Suspense>
  );
}

function UpgradeInner() {
  const router = useRouter();
  const params = useSearchParams();
  const success = params.get("success") === "true";
  const { data: sub } = useSubscription();
  const checkout = useStartCheckout();

  // Polar redirects back here with ?success=true after a successful checkout.
  // Subscription state lags by a webhook hop — wait briefly then send the user
  // to the dashboard. The trial banner will refresh on its own.
  useEffect(() => {
    if (!success) return;
    const t = setTimeout(() => router.push("/dashboard"), 2500);
    return () => clearTimeout(t);
  }, [success, router]);

  if (success) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <MSym name="check_circle" size={48} className="text-primary" fill={1} />
        <h1 className="mt-4 font-serif text-3xl text-foreground">You're all set.</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Welcome to Family. Taking you to your dashboard…
        </p>
      </div>
    );
  }

  const founderAvailable = (sub?.founderSpotsAvailable ?? 0) > 0;
  const monthlyPlan: SubscriptionPlan = founderAvailable ? "founder_monthly" : "family_monthly";
  const annualPlan: SubscriptionPlan = founderAvailable ? "founder_annual" : "family_annual";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="font-serif text-3xl leading-tight text-foreground">Upgrade to Family.</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Multi-home, multi-member, full document storage, and the home-transfer feature when you
          sell. One subscription per household.
        </p>
      </header>

      {founderAvailable && (
        <div className="rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground">
          <div className="flex items-center gap-2">
            <MSym name="star" size={16} className="text-primary" fill={1} />
            <span className="font-medium">Founder pricing — lifetime locked</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {sub?.founderSpotsAvailable} of 50 spots left. Pay $3/mo or $33/yr for as long as you
            stay subscribed.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <PlanCard
          title="Monthly"
          price={founderAvailable ? "$3" : "$5"}
          period="/mo"
          strikethrough={founderAvailable ? "$5" : null}
          features={[
            "Up to 6 household members",
            "Multiple homes",
            "50 GB documents",
            "Home transfer at resale",
          ]}
          cta={founderAvailable ? "Lock in $3/mo" : "Subscribe"}
          plan={monthlyPlan}
          loading={checkout.isPending}
          onSubscribe={() => checkout.mutate(monthlyPlan)}
        />
        <PlanCard
          title="Annual"
          price={founderAvailable ? "$33" : "$55"}
          period="/yr"
          strikethrough={founderAvailable ? "$55" : null}
          badge="One month free"
          features={[
            "Everything in monthly",
            founderAvailable ? "$2.75 / mo equivalent" : "$4.58 / mo equivalent",
            "Locked annual rate",
          ]}
          cta={founderAvailable ? "Lock in $33/yr" : "Subscribe annually"}
          recommended
          plan={annualPlan}
          loading={checkout.isPending}
          onSubscribe={() => checkout.mutate(annualPlan)}
        />
      </div>

      {checkout.isError && (
        <p className="text-sm text-destructive">{checkoutErrorMessage(checkout.error)}</p>
      )}
    </div>
  );
}

type PlanCardProps = {
  title: string;
  price: string;
  period: string;
  strikethrough: string | null;
  badge?: string;
  features: string[];
  cta: string;
  recommended?: boolean;
  plan: SubscriptionPlan;
  loading: boolean;
  onSubscribe: () => void;
};

function PlanCard({
  title,
  price,
  period,
  strikethrough,
  badge,
  features,
  cta,
  recommended,
  loading,
  onSubscribe,
}: PlanCardProps) {
  return (
    <KodamaCard
      className={
        recommended ? "border-primary/40 p-6 ring-1 ring-primary/20" : "p-6 border-border/40"
      }
    >
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="font-serif text-2xl text-foreground">{title}</h2>
        {badge && (
          <span className="rounded-full bg-primary/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-primary">
            {badge}
          </span>
        )}
      </div>

      <div className="mb-5 flex items-baseline gap-2">
        <span className="font-serif text-4xl text-foreground">{price}</span>
        <span className="text-sm text-muted-foreground">{period}</span>
        {strikethrough && (
          <span className="ml-1 text-sm text-muted-foreground line-through">{strikethrough}</span>
        )}
      </div>

      <ul className="mb-6 space-y-2 text-sm text-foreground">
        {features.map((f) => (
          <li key={f} className="flex items-center gap-2">
            <MSym name="check" size={14} className="text-primary" />
            <span>{f}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onSubscribe}
        disabled={loading}
        className={
          recommended
            ? "w-full rounded-full bg-primary px-6 py-3 text-sm font-medium text-white transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
            : "w-full rounded-full border border-border/60 bg-background px-6 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
        }
      >
        {loading ? "Starting checkout…" : cta}
      </button>
    </KodamaCard>
  );
}
