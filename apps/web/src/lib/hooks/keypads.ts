"use client";

import type { ControlKeypad, ControlKeypadButton } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError } from "@/lib/toasts";

export const keypadsKey = (homeId: string, controlSystemId?: string) =>
  controlSystemId
    ? (["keypads", homeId, controlSystemId] as const)
    : (["keypads", homeId] as const);

// Predicate matching every keypads query for this home — both the global
// list ["keypads", homeId] and any scoped ["keypads", homeId, controlSystemId]
// caches that DVFLW-318 introduced. All mutations invalidate via this
// predicate so a future caller adding another scoped key shape stays
// covered without further plumbing.
const matchHomeKeypads = (homeId: string) => (query: { queryKey: readonly unknown[] }) =>
  query.queryKey[0] === "keypads" && query.queryKey[1] === homeId;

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
    onSuccess: () => qc.invalidateQueries({ predicate: matchHomeKeypads(homeId) }),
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
    onMutate: async (vars) => {
      await qc.cancelQueries({ predicate: matchHomeKeypads(homeId) });
      const snapshots = qc.getQueriesData<ControlKeypad[]>({
        predicate: matchHomeKeypads(homeId),
      });
      qc.setQueriesData<ControlKeypad[]>({ predicate: matchHomeKeypads(homeId) }, (old) =>
        old?.map((k) =>
          k.id === vars.id ? ({ ...k, ...vars, updatedAt: new Date() } as ControlKeypad) : k,
        ),
      );
      return { snapshots };
    },
    onError: (err, _vars, ctx) => {
      ctx?.snapshots.forEach(([key, data]) => {
        qc.setQueryData(key, data);
      });
      toastError("Couldn't update keypad", err);
    },
    onSettled: () => qc.invalidateQueries({ predicate: matchHomeKeypads(homeId) }),
  });
}

export function useDeleteKeypad(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/keypads/${id}`),
    onMutate: async (id) => {
      await qc.cancelQueries({ predicate: matchHomeKeypads(homeId) });
      const snapshots = qc.getQueriesData<ControlKeypad[]>({
        predicate: matchHomeKeypads(homeId),
      });
      qc.setQueriesData<ControlKeypad[]>({ predicate: matchHomeKeypads(homeId) }, (old) =>
        old?.filter((k) => k.id !== id),
      );
      return { snapshots };
    },
    onError: (err, _id, ctx) => {
      ctx?.snapshots.forEach(([key, data]) => {
        qc.setQueryData(key, data);
      });
      toastError("Couldn't delete keypad", err);
    },
    onSettled: () => qc.invalidateQueries({ predicate: matchHomeKeypads(homeId) }),
  });
}
