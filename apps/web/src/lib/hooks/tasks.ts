"use client";

import type { Task } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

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
    onSuccess: () => qc.invalidateQueries({ queryKey: tasksKey(homeId) }),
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
    onSuccess: (task) => {
      qc.setQueryData(taskKey(homeId, task.id), task);
      qc.invalidateQueries({ queryKey: tasksKey(homeId) });
    },
  });
}

export function useDeleteTask(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/tasks/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: tasksKey(homeId) }),
  });
}
