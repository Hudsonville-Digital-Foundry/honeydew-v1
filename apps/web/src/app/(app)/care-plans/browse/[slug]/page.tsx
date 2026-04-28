"use client";

import { getPresetBySlug } from "@honeydew/core";
import { Card, CardContent, CardHeader, PageHeader } from "@honeydew/ui";
import { notFound, useParams } from "next/navigation";
import { useHomeContext } from "@/lib/providers/home-provider";
import { InstallForm } from "../../_components/install-form";

export default function PresetInstallPage() {
  const params = useParams<{ slug: string }>();
  const preset = getPresetBySlug(params.slug);
  if (!preset) notFound();

  const { homeId, climateZone } = useHomeContext();
  const homeZone = climateZone
    ? Number.parseInt(climateZone.match(/^(\d+)/)?.[1] ?? "", 10)
    : null;
  const safeHomeZone = homeZone === null || Number.isNaN(homeZone) ? null : homeZone;

  const totalMinutes = preset.steps.reduce((acc, s) => acc + (s.estimatedMinutes ?? 0), 0);
  const totalHours = Math.round(totalMinutes / 60);
  const min = preset.applicableZonesMin;
  const max = preset.applicableZonesMax;
  const hasZoneRange = min !== undefined || max !== undefined;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={preset.name} description={preset.description} />

      <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-light text-muted-foreground">
        <span>
          {preset.steps.length} step{preset.steps.length === 1 ? "" : "s"}
        </span>
        {totalMinutes > 0 && (
          <>
            <span>·</span>
            <span>est. {totalHours} hrs total</span>
          </>
        )}
        {hasZoneRange && (
          <>
            <span>·</span>
            <span>
              Zones {min ?? "?"}–{max ?? "?"}
            </span>
          </>
        )}
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Steps</h2>
        <div className="mt-3 flex flex-col gap-3">
          {preset.steps.map((step) => (
            <Card key={step.order}>
              <CardHeader>
                <h3 className="text-base font-medium tracking-[-0.01em] text-foreground">
                  {step.order}. {step.title}
                </h3>
                <p className="text-sm font-light text-muted-foreground">{step.description}</p>
              </CardHeader>
              {step.materials && step.materials.length > 0 && (
                <CardContent>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Materials
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-foreground">
                    {step.materials.map((m, idx) => (
                      <li key={`${step.order}-${idx}-${m.name}`}>
                        {m.brand ? `${m.brand} ` : ""}
                        {m.name}
                        {m.quantity !== undefined
                          ? ` — ${m.quantity}${m.unit ?? ""}`
                          : ""}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Install</h2>
        <div className="mt-3">
          <InstallForm
            kind="preset"
            preset={preset}
            homeId={homeId}
            homeZone={safeHomeZone}
          />
        </div>
      </section>
    </div>
  );
}
