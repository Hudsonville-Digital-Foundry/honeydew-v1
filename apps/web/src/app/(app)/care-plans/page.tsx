"use client";

import { CARE_PLAN_PRESETS } from "@honeydew/core";
import { Button, Card, CardContent, CardHeader, EmptyState, PageHeader } from "@honeydew/ui";
import Link from "next/link";
import { MSym } from "@/components/msym";
import { useCustomPlans, useInstallations } from "@/lib/hooks/care-plans";
import { useHomeContext } from "@/lib/providers/home-provider";
import { InstallationCard } from "./_components/installation-card";

export default function CarePlansPage() {
  const { homeId } = useHomeContext();
  const { data: installations = [] } = useInstallations(homeId);
  const { data: customPlans = [] } = useCustomPlans(homeId);

  const customPlansById = new Map(customPlans.map((p) => [p.id, p]));

  return (
    <div>
      <PageHeader
        title="Care plans"
        description="Recurring routines for the parts of your home that need a steady hand — lawns, pools, garden beds, and more."
        actions={
          <Link href="/care-plans/new">
            <Button>
              <MSym name="add" size={16} className="mr-1.5" />
              New plan
            </Button>
          </Link>
        }
      />

      <h2 className="mt-6 text-lg font-semibold">Plans you&apos;re following</h2>
      {installations.length === 0 ? (
        <EmptyState
          icon={<MSym name="checklist" size={32} />}
          title="No plans yet"
          description="Browse a curated set of seasonal routines or build your own from scratch."
          action={
            <div className="flex gap-2">
              <Link href="/care-plans/browse">
                <Button variant="outline">Browse presets</Button>
              </Link>
              <Link href="/care-plans/new">
                <Button>Create custom</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {installations.map((inst) => (
            <InstallationCard
              key={inst.id}
              installation={inst}
              customPlanName={inst.planId ? (customPlansById.get(inst.planId)?.name ?? null) : null}
            />
          ))}
        </div>
      )}

      <Link href="/care-plans/browse" className="mt-6 block">
        <Card className="transition-colors hover:bg-accent/40">
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-medium tracking-[-0.01em] text-foreground">
                Browse preset plans
              </h3>
              <p className="text-sm font-light text-muted-foreground">
                {CARE_PLAN_PRESETS.length} curated routines available.
              </p>
            </div>
            <Button variant="outline">Browse</Button>
          </CardHeader>
        </Card>
      </Link>

      {customPlans.length > 0 && (
        <>
          <h2 className="mt-6 text-lg font-semibold">Your custom plans</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {customPlans.map((plan) => (
              <Card key={plan.id}>
                <CardHeader>
                  <h3 className="text-base font-medium tracking-[-0.01em] text-foreground">
                    {plan.name}
                  </h3>
                  <p className="text-sm font-light text-muted-foreground">{plan.category}</p>
                </CardHeader>
                <CardContent className="flex gap-2">
                  <Link href={`/care-plans/plan/${plan.id}/edit`}>
                    <Button variant="outline" size="sm">
                      Edit
                    </Button>
                  </Link>
                  <Link href={`/care-plans/plan/${plan.id}/install`}>
                    <Button size="sm">Start plan</Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
