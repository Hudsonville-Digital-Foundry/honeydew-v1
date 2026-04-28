"use client";

import { CARE_PLAN_PRESETS } from "@honeydew/core";
import { Button, Card, CardContent, CardHeader, EmptyState, PageHeader } from "@honeydew/ui";
import { ClipboardList, Plus } from "lucide-react";
import Link from "next/link";
import { useCustomPlans, useInstallations } from "@/lib/hooks/care-plans";
import { useHomeContext } from "@/lib/providers/home-provider";
import { InstallationCard } from "./_components/installation-card";

export default function CarePlansPage() {
  const { homeId } = useHomeContext();
  const { data: installations = [] } = useInstallations(homeId);
  const { data: customPlans = [] } = useCustomPlans(homeId);

  return (
    <div>
      <PageHeader
        title="Care Plans"
        description="Multi-step programs that bundle scheduling, materials, and contractor handoffs."
        actions={
          <Link href="/care-plans/new">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              New plan
            </Button>
          </Link>
        }
      />

      <h2 className="mt-6 text-lg font-semibold">Installed plans</h2>
      {installations.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-8 w-8" />}
          title="No plans installed yet"
          description="Browse the preset catalog or build your own from scratch."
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
            <InstallationCard key={inst.id} installation={inst} />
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
                {CARE_PLAN_PRESETS.length} curated programs available.
              </p>
            </div>
            <Button variant="outline">Browse →</Button>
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
                    <Button size="sm">Install</Button>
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
