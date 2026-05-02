"use client";

import type { ControlKeypad, ControlKeypadButton } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError } from "@/lib/toasts";

export const keypadsKey = (homeId: string, controlSystemId?: string) =>
  controlSystemId
    ? (["keypads", homeId, controlSystemId] as const)
    : (["keypads", homeId] as const);

export function useKeypads(homeId: string, controlSystemId?: string) {
  return useQuery({
    queryKey: keypadsKey(homeId, controlSystemId),
    queryFn: () => {
      const url = controlSystemId
        ? `/v1/homes/${homeId}/keypads?controlSystemId=${encodeURIComponent(controlSystemId)}`
        : `/v1/homes/${homeId}/keypads`;
      return apiClient.get<ControlKeypad[]>(url);
    },
    enabled: Boolean(homeId),
  });
}

export type CreateKeypadInput = {
  controlSystemId: string;
  name: string;
  roomId?: string | null;
  location?: string;
  manufacturer?: string;
  modelNumber?: string;
  buttons?: ControlKeypadButton[];
  notes?: string;
};

export function useCreateKeypad(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateKeypadInput) =>
      apiClient.post<ControlKeypad>(`/v1/homes/${homeId}/keypads`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: keypadsKey(homeId) }),
    onError: (err) => toastError("Couldn't add keypad", err),
  });
}

export type UpdateKeypadInput = { id: string } & Partial<
  Omit<CreateKeypadInput, "controlSystemId">
>;

export function useUpdateKeypad(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateKeypadInput) =>
      apiClient.patch<ControlKeypad>(`/v1/homes/${homeId}/keypads/${id}`, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: keypadsKey(homeId) }),
    onError: (err) => toastError("Couldn't update keypad", err),
  });
}

export function useDeleteKeypad(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/keypads/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keypadsKey(homeId) }),
    onError: (err) => toastError("Couldn't delete keypad", err),
  });
}
