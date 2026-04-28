"use client";

import type {
  CarePlan,
  CarePlanPreset,
  CarePlanStep,
  CarePlanStepMaterial,
  HomeCarePlanInstallation,
} from "@honeydew/core";
import { getPresetBySlug, listPresets } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError, toastSuccess } from "@/lib/toasts";

export const installationsKey = (homeId: string) =>
  ["care-plans", homeId, "installations"] as const;
export const installationKey = (homeId: string, id: string) =>
  ["care-plans", homeId, "installations", id] as const;
export const customPlansKey = (homeId: string) => ["care-plans", homeId, "custom"] as const;
export const customPlanKey = (homeId: string, planId: string) =>
  ["care-plans", homeId, "custom", planId] as const;

// ---------- Preset wrappers (pure, no network) ----------

export function usePresets(filter?: { category?: string; zone?: number }) {
  return listPresets(filter);
}

export function usePreset(slug: string) {
  return getPresetBySlug(slug);
}

// ---------- Installations ----------

export function useInstallations(homeId: string) {
  return useQuery({
    queryKey: installationsKey(homeId),
    queryFn: () =>
      apiClient.get<HomeCarePlanInstallation[]>(
        `/v1/homes/${homeId}/care-plans/installations`,
      ),
    enabled: Boolean(homeId),
  });
}

export type InstallationDetail = {
  installation: HomeCarePlanInstallation;
  presetData: CarePlanPreset | null;
  customPlan:
    | {
        plan: CarePlan;
        steps: CarePlanStep[];
        materials: CarePlanStepMaterial[];
      }
    | null;
  generatedItems: Array<{
    id: string;
    title: string;
    description: string | null;
    category: string | null;
    season: "spring" | "summer" | "fall" | "winter" | null;
    intervalType: "days" | "weeks" | "months" | "seasonal";
    intervalValue: number;
    nextDueAt: string | null;
    lastCompletedAt: string | null;
    contractorId: string | null;
  }>;
};

export function useInstallation(homeId: string, installationId: string) {
  return useQuery({
    queryKey: installationKey(homeId, installationId),
    queryFn: () =>
      apiClient.get<InstallationDetail>(
        `/v1/homes/${homeId}/care-plans/installations/${installationId}`,
      ),
    enabled: Boolean(homeId) && Boolean(installationId),
  });
}

export function useInstallPreset(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      slug: string;
      defaultPlantId?: string;
      defaultContractorId?: string;
      notes?: string;
    }) =>
      apiClient.post<HomeCarePlanInstallation>(
        `/v1/homes/${homeId}/care-plans/install-preset`,
        input,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: installationsKey(homeId) });
      qc.invalidateQueries({ queryKey: ["maintenance"] });
      toastSuccess("Plan installed");
    },
    onError: (err) => toastError("Couldn't install plan", err),
  });
}

export function useInstallCustomPlan(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      planId: string;
      defaultPlantId?: string;
      defaultContractorId?: string;
      notes?: string;
    }) =>
      apiClient.post<HomeCarePlanInstallation>(
        `/v1/homes/${homeId}/care-plans/install-custom`,
        input,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: installationsKey(homeId) });
      qc.invalidateQueries({ queryKey: ["maintenance"] });
      toastSuccess("Plan installed");
    },
    onError: (err) => toastError("Couldn't install plan", err),
  });
}

export function useUninstall(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (installationId: string) =>
      apiClient.delete(`/v1/homes/${homeId}/care-plans/installations/${installationId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: installationsKey(homeId) });
      qc.invalidateQueries({ queryKey: ["maintenance"] });
      toastSuccess("Plan uninstalled");
    },
    onError: (err) => toastError("Couldn't uninstall plan", err),
  });
}

// ---------- Custom plan CRUD ----------

export type CreateCarePlanInput = {
  name: string;
  description?: string;
  category: string;
  applicableZonesMin?: number;
  applicableZonesMax?: number;
};

export function useCustomPlans(homeId: string) {
  return useQuery({
    queryKey: customPlansKey(homeId),
    queryFn: () => apiClient.get<CarePlan[]>(`/v1/homes/${homeId}/care-plans/custom`),
    enabled: Boolean(homeId),
  });
}

export function useCustomPlan(homeId: string, planId: string) {
  return useQuery({
    queryKey: customPlanKey(homeId, planId),
    queryFn: () =>
      apiClient.get<{
        plan: CarePlan;
        steps: CarePlanStep[];
        materials: CarePlanStepMaterial[];
      }>(`/v1/homes/${homeId}/care-plans/custom/${planId}`),
    enabled: Boolean(homeId) && Boolean(planId),
  });
}

export function useCreateCustomPlan(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCarePlanInput) =>
      apiClient.post<CarePlan>(`/v1/homes/${homeId}/care-plans/custom`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: customPlansKey(homeId) });
      toastSuccess("Plan created");
    },
    onError: (err) => toastError("Couldn't create plan", err),
  });
}

export function useUpdateCustomPlan(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      planId,
      ...patch
    }: Partial<CreateCarePlanInput> & { planId: string }) =>
      apiClient.patch<CarePlan>(`/v1/homes/${homeId}/care-plans/custom/${planId}`, patch),
    onSuccess: (_p, vars) => {
      qc.invalidateQueries({ queryKey: customPlansKey(homeId) });
      qc.invalidateQueries({ queryKey: customPlanKey(homeId, vars.planId) });
    },
    onError: (err) => toastError("Couldn't update plan", err),
  });
}

export function useDeleteCustomPlan(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (planId: string) =>
      apiClient.delete(`/v1/homes/${homeId}/care-plans/custom/${planId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: customPlansKey(homeId) });
      toastSuccess("Plan deleted");
    },
    onError: (err) => toastError("Couldn't delete plan", err),
  });
}

// ---------- Steps ----------

export type CreateStepInput = {
  order: number;
  title: string;
  description?: string;
  intervalType: "days" | "weeks" | "months" | "seasonal";
  intervalValue: number;
  season?: "spring" | "summer" | "fall" | "winter";
  estimatedMinutes?: number;
  notes?: string;
  needsPlant: boolean;
  category?: string;
};

export function useCreateStep(homeId: string, planId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateStepInput) =>
      apiClient.post<CarePlanStep>(
        `/v1/homes/${homeId}/care-plans/custom/${planId}/steps`,
        input,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: customPlanKey(homeId, planId) }),
    onError: (err) => toastError("Couldn't add step", err),
  });
}

export function useUpdateStep(homeId: string, planId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      stepId,
      ...patch
    }: Partial<CreateStepInput> & { stepId: string }) =>
      apiClient.patch<CarePlanStep>(
        `/v1/homes/${homeId}/care-plans/custom/${planId}/steps/${stepId}`,
        patch,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: customPlanKey(homeId, planId) }),
    onError: (err) => toastError("Couldn't update step", err),
  });
}

export function useDeleteStep(homeId: string, planId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (stepId: string) =>
      apiClient.delete(`/v1/homes/${homeId}/care-plans/custom/${planId}/steps/${stepId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: customPlanKey(homeId, planId) }),
    onError: (err) => toastError("Couldn't delete step", err),
  });
}

export function useReorderSteps(homeId: string, planId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderedIds: string[]) =>
      apiClient.post(`/v1/homes/${homeId}/care-plans/custom/${planId}/steps/reorder`, {
        orderedIds,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: customPlanKey(homeId, planId) }),
    onError: (err) => toastError("Couldn't reorder steps", err),
  });
}

// ---------- Materials ----------

export type CreateMaterialInput = {
  name: string;
  brand?: string;
  quantity?: number;
  unit?: string;
  notes?: string;
  purchaseLink?: string;
  inventoryItemId?: string;
};

export function useAddMaterial(homeId: string, planId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ stepId, ...body }: CreateMaterialInput & { stepId: string }) =>
      apiClient.post<CarePlanStepMaterial>(
        `/v1/homes/${homeId}/care-plans/custom/${planId}/steps/${stepId}/materials`,
        body,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: customPlanKey(homeId, planId) }),
    onError: (err) => toastError("Couldn't add material", err),
  });
}

export function useUpdateMaterial(homeId: string, planId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      stepId,
      materialId,
      ...patch
    }: Partial<CreateMaterialInput> & { stepId: string; materialId: string }) =>
      apiClient.patch<CarePlanStepMaterial>(
        `/v1/homes/${homeId}/care-plans/custom/${planId}/steps/${stepId}/materials/${materialId}`,
        patch,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: customPlanKey(homeId, planId) }),
    onError: (err) => toastError("Couldn't update material", err),
  });
}

export function useRemoveMaterial(homeId: string, planId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ stepId, materialId }: { stepId: string; materialId: string }) =>
      apiClient.delete(
        `/v1/homes/${homeId}/care-plans/custom/${planId}/steps/${stepId}/materials/${materialId}`,
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: customPlanKey(homeId, planId) }),
    onError: (err) => toastError("Couldn't remove material", err),
  });
}
