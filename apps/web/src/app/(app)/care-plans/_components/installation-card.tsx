"use client";

import type { HomeCarePlanInstallation } from "@honeydew/core";
import { getPresetBySlug } from "@honeydew/core";
import { Card, CardContent, CardHeader } from "@honeydew/ui";
import Link from "next/link";

interface InstallationCardProps {
  installation: HomeCarePlanInstallation;
  customPlanName?: string | null;
}

export function InstallationCard({ installation, customPlanName }: InstallationCardProps) {
  const preset = installation.presetSlug ? getPresetBySlug(installation.presetSlug) : undefined;
  const title = preset?.name ?? customPlanName ?? "Custom plan";
  const description = preset?.description ?? "";

  const startedDate = new Date(installation.installedAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <Link href={`/care-plans/${installation.id}`} className="block">
      <Card className="h-full transition-colors hover:bg-accent/40">
        <CardHeader>
          <h3 className="text-base font-medium tracking-[-0.01em] text-foreground">{title}</h3>
          {description && <p className="text-sm font-light text-muted-foreground">{description}</p>}
        </CardHeader>
        <CardContent>
          <p className="text-[11px] font-light text-muted-foreground">Started {startedDate}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
