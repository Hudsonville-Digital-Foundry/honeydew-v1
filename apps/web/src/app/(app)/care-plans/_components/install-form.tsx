"use client";

import type { CarePlanPreset, CarePlanStep } from "@honeydew/core";
import { Button } from "@honeydew/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useInstallCustomPlan, useInstallPreset } from "@/lib/hooks/care-plans";
import { useContractors } from "@/lib/hooks/contractors";
import { usePlants } from "@/lib/hooks/plants";

type InstallFormProps =
  | { kind: "preset"; preset: CarePlanPreset; homeId: string; homeZone: number | null }
  | { kind: "custom"; planId: string; steps: CarePlanStep[]; homeId: string };

const selectClasses =
  "w-full border-0 border-b-2 border-border/40 bg-transparent px-0 py-2 text-sm text-foreground focus:border-primary focus:outline-none transition-colors";

export function InstallForm(props: InstallFormProps) {
  const router = useRouter();
  const { data: plants = [] } = usePlants(props.homeId);
  const { data: contractors = [] } = useContractors(props.homeId);

  const [defaultPlantId, setDefaultPlantId] = useState<string | undefined>(undefined);
  const [defaultContractorId, setDefaultContractorId] = useState<string | undefined>(undefined);

  const installPreset = useInstallPreset(props.homeId);
  const installCustom = useInstallCustomPlan(props.homeId);

  const needsPlant =
    props.kind === "preset"
      ? props.preset.steps.some((s) => s.needsPlant)
      : props.steps.some((s) => s.needsPlant);

  const pending = installPreset.isPending || installCustom.isPending;
  const disabled = pending || (needsPlant && !defaultPlantId);

  // Zone mismatch (preset only)
  let zoneWarning: string | null = null;
  if (props.kind === "preset" && props.homeZone !== null) {
    const min = props.preset.applicableZonesMin;
    const max = props.preset.applicableZonesMax;
    const out =
      (min !== undefined && props.homeZone < min) || (max !== undefined && props.homeZone > max);
    if (out && (min !== undefined || max !== undefined)) {
      zoneWarning = `This plan targets zones ${min ?? "?"}–${max ?? "?"}. Your home is zone ${props.homeZone}. You can install anyway, but expectations may differ.`;
    }
  }

  async function onSubmit() {
    if (props.kind === "preset") {
      const result = await installPreset.mutateAsync({
        slug: props.preset.slug,
        defaultPlantId,
        defaultContractorId,
      });
      router.push(`/care-plans/${result.id}`);
    } else {
      const result = await installCustom.mutateAsync({
        planId: props.planId,
        defaultPlantId,
        defaultContractorId,
      });
      router.push(`/care-plans/${result.id}`);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {zoneWarning && (
        <div className="rounded-md border border-amber-300/60 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
          {zoneWarning}
        </div>
      )}

      {needsPlant && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="install-plant" className="text-sm font-medium">
            Which plant should this plan look after?{" "}
            <span className="text-destructive">*</span>
          </label>
          <select
            id="install-plant"
            value={defaultPlantId ?? ""}
            onChange={(e) => setDefaultPlantId(e.target.value || undefined)}
            className={selectClasses}
            required
          >
            <option value="">Select a plant…</option>
            {plants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <p className="text-xs font-light text-muted-foreground">
            Don&apos;t have one yet? Head to{" "}
            <Link href="/plants" className="underline">
              Plants
            </Link>{" "}
            and add one first.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="install-contractor" className="text-sm font-medium">
          Default contractor (optional)
        </label>
        <select
          id="install-contractor"
          value={defaultContractorId ?? ""}
          onChange={(e) => setDefaultContractorId(e.target.value || undefined)}
          className={selectClasses}
        >
          <option value="">No contractor</option>
          {contractors.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <Button type="button" onClick={onSubmit} disabled={disabled}>
          {pending ? "Starting…" : "Start plan"}
        </Button>
      </div>
    </div>
  );
}
