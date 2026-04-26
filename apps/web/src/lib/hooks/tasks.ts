"use client";

import type { Task } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError, toastSuccess } from "@/lib/toasts";

export const tasksKey = (homeId: string) => ["tasks", homeId] as const;
export const taskKey = (homeId: string, id: string) => ["tasks", homeId, id] as const;

export function useTasks(homeId: string) {
  return useQuery({
    queryKey: tasksKey(homeId),
    queryFn: () => apiClient.get<Task[]>(`/v1/homes/${homeId}/tasks`),
    enabled: Boolean(homeId),
  });
}

export type CreateTaskInput = Partial<Omit<Task, "id" | "homeId" | "createdAt" | "updatedAt">> & {
  title: string;
};

export function useCreateTask(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTaskInput) =>
      apiClient.post<Task>(`/v1/homes/${homeId}/tasks`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: tasksKey(homeId) });
      toastSuccess("Task added");
    },
    onError: (err) => toastError("Couldn't add task", err),
  });
}

export type UpdateTaskInput = { id: string } & Partial<
  Omit<Task, "id" | "homeId" | "createdAt" | "updatedAt">
>;

export function useUpdateTask(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateTaskInput) =>
      apiClient.patch<Task>(`/v1/homes/${homeId}/tasks/${id}`, patch),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: tasksKey(homeId) });
      const prev = qc.getQueryData<Task[]>(tasksKey(homeId));
      qc.setQueryData<Task[]>(
        tasksKey(homeId),
        (old) =>
          old?.map((t) =>
            t.id === vars.id ? ({ ...t, ...vars, updatedAt: new Date() } as Task) : t,
          ) ?? [],
      );
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(tasksKey(homeId), ctx.prev);
      toastError("Couldn't update task", err);
    },
    onSuccess: (task) => {
      qc.setQueryData(taskKey(homeId, task.id), task);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: tasksKey(homeId) });
    },
  });
}

export function useDeleteTask(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/tasks/${id}`),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: tasksKey(homeId) });
      const prev = qc.getQueryData<Task[]>(tasksKey(homeId));
      qc.setQueryData<Task[]>(tasksKey(homeId), (old) => old?.filter((t) => t.id !== id) ?? []);
      return { prev };
    },
    onError: (err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(tasksKey(homeId), ctx.prev);
      toastError("Couldn't delete task", err);
    },
    onSuccess: () => toastSuccess("Task deleted"),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: tasksKey(homeId) });
    },
  });
}
