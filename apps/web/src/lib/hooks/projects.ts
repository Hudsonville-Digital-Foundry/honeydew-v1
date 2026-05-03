"use client";

import type {
  Project,
  ProjectExpense,
  ProjectFull,
  ProjectLink,
  ProjectLinkEntityType,
  ProjectPhase,
  ProjectStatus,
  ProjectSummary,
  ProjectType,
} from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError, toastSuccess } from "@/lib/toasts";

const onProjectMutationError = (label: string) => (err: unknown) =>
  toastError(`Couldn't ${label}`, err);

export const projectsKey = (homeId: string, type?: ProjectType) =>
  type ? (["projects", homeId, type] as const) : (["projects", homeId] as const);
export const projectKey = (homeId: string, id: string) => ["projects", homeId, id] as const;

export function useProjects(homeId: string, type?: ProjectType) {
  return useQuery({
    queryKey: projectsKey(homeId, type),
    queryFn: () => {
      const qs = type ? `?type=${type}` : "";
      return apiClient.get<ProjectSummary[]>(`/v1/homes/${homeId}/projects${qs}`);
    },
    enabled: Boolean(homeId),
  });
}

/** Convenience wrapper for the /repairs page. */
export function useRepairs(homeId: string) {
  return useProjects(homeId, "repair");
}

export function useProjectsByLink(
  homeId: string,
  entityType: ProjectLinkEntityType,
  entityId: string,
) {
  return useQuery({
    queryKey: ["projects", homeId, "by-link", entityType, entityId] as const,
    queryFn: () =>
      apiClient.get<ProjectSummary[]>(
        `/v1/homes/${homeId}/projects/by-link?entityType=${entityType}&entityId=${entityId}`,
      ),
    enabled: Boolean(homeId && entityId),
  });
}

export function useProject(homeId: string, id: string) {
  return useQuery({
    queryKey: projectKey(homeId, id),
    queryFn: () => apiClient.get<ProjectFull>(`/v1/homes/${homeId}/projects/${id}`),
    enabled: Boolean(homeId && id),
  });
}

type CreateProjectInput = {
  name: string;
  description?: string | null;
  type?: ProjectType;
  status?: ProjectStatus;
  initialPhases?: string[];
};

export function useCreateProject(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProjectInput) =>
      apiClient.post<Project>(`/v1/homes/${homeId}/projects`, input),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["projects", homeId] });
      if (vars.type) {
        qc.invalidateQueries({ queryKey: projectsKey(homeId, vars.type) });
      }
    },
    onError: (err) => toastError("Couldn't create project", err),
  });
}

type UpdateProjectInput = Partial<{
  name: string;
  description: string | null;
  status: ProjectStatus;
  startDate: string | null;
  targetDate: string | null;
  notes: string | null;
}>;

export function useUpdateProject(homeId: string, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProjectInput) =>
      apiClient.patch<Project>(`/v1/homes/${homeId}/projects/${id}`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: projectsKey(homeId) });
      qc.invalidateQueries({ queryKey: projectKey(homeId, id) });
      toastSuccess("Saved");
    },
    onError: onProjectMutationError("save project"),
  });
}

export function useDeleteProject(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/projects/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: projectsKey(homeId) });
      toastSuccess("Project deleted");
    },
    onError: (err) => toastError("Couldn't delete project", err),
  });
}

type CreatePhaseInput = { name: string; budgetCents?: number | null };

export function useCreatePhase(homeId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePhaseInput) =>
      apiClient.post<ProjectPhase>(`/v1/homes/${homeId}/projects/${projectId}/phases`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: projectKey(homeId, projectId) }),
    onError: onProjectMutationError("add phase"),
  });
}

type UpdatePhaseInput = Partial<{
  name: string;
  status: "pending" | "in_progress" | "done";
  budgetCents: number | null;
  spentOverrideCents: number | null;
  startedAt: string | null;
  completedAt: string | null;
}>;

export function useUpdatePhase(homeId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdatePhaseInput & { phaseId: string }) =>
      apiClient.patch<ProjectPhase>(
        `/v1/homes/${homeId}/projects/${projectId}/phases/${input.phaseId}`,
        input,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: projectsKey(homeId) });
      qc.invalidateQueries({ queryKey: projectKey(homeId, projectId) });
    },
    onError: onProjectMutationError("save phase"),
  });
}

export function useDeletePhase(homeId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (phaseId: string) =>
      apiClient.delete(`/v1/homes/${homeId}/projects/${projectId}/phases/${phaseId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: projectKey(homeId, projectId) }),
    onError: onProjectMutationError("delete phase"),
  });
}

export function useReorderPhases(homeId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (phaseIds: string[]) =>
      apiClient.post<ProjectPhase[]>(`/v1/homes/${homeId}/projects/${projectId}/phases/reorder`, {
        phaseIds,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: projectKey(homeId, projectId) }),
    onError: onProjectMutationError("reorder phases"),
  });
}

type CreateExpenseInput = {
  phaseId?: string | null;
  amountCents: number;
  occurredAt: string;
  description: string;
  contractorId?: string | null;
  documentId?: string | null;
};

export function useCreateExpense(homeId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateExpenseInput) =>
      apiClient.post<ProjectExpense>(`/v1/homes/${homeId}/projects/${projectId}/expenses`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: projectsKey(homeId) });
      qc.invalidateQueries({ queryKey: projectKey(homeId, projectId) });
    },
    onError: onProjectMutationError("add expense"),
  });
}

type UpdateExpenseInput = Partial<CreateExpenseInput>;

export function useUpdateExpense(homeId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateExpenseInput & { expenseId: string }) =>
      apiClient.patch<ProjectExpense>(
        `/v1/homes/${homeId}/projects/${projectId}/expenses/${input.expenseId}`,
        input,
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: projectsKey(homeId) });
      qc.invalidateQueries({ queryKey: projectKey(homeId, projectId) });
    },
    onError: onProjectMutationError("save expense"),
  });
}

export function useDeleteExpense(homeId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (expenseId: string) =>
      apiClient.delete(`/v1/homes/${homeId}/projects/${projectId}/expenses/${expenseId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: projectsKey(homeId) });
      qc.invalidateQueries({ queryKey: projectKey(homeId, projectId) });
    },
    onError: onProjectMutationError("delete expense"),
  });
}

type CreateLinkInput = {
  entityType: ProjectLinkEntityType;
  entityId: string;
  phaseId?: string | null;
};

export function useCreateLink(homeId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateLinkInput) =>
      apiClient.post<ProjectLink>(`/v1/homes/${homeId}/projects/${projectId}/links`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: projectKey(homeId, projectId) }),
    onError: onProjectMutationError("link entity"),
  });
}

export function useDeleteLink(homeId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (linkId: string) =>
      apiClient.delete(`/v1/homes/${homeId}/projects/${projectId}/links/${linkId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: projectKey(homeId, projectId) }),
    onError: onProjectMutationError("unlink entity"),
  });
}
