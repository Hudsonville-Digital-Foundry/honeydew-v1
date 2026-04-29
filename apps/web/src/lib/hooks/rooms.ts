"use client";

import type { Room } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";
import { toastError } from "@/lib/toasts";

export const roomsKey = (homeId: string) => ["rooms", homeId] as const;
export const roomKey = (homeId: string, id: string) => ["rooms", homeId, id] as const;

export function useRooms(homeId: string) {
  return useQuery({
    queryKey: roomsKey(homeId),
    queryFn: () => apiClient.get<Room[]>(`/v1/homes/${homeId}/rooms`),
    enabled: Boolean(homeId),
  });
}

export type CreateRoomInput = {
  name: string;
  floor?: string | null;
  sortOrder?: number;
};

export function useCreateRoom(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRoomInput) =>
      apiClient.post<Room>(`/v1/homes/${homeId}/rooms`, input),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: roomsKey(homeId) });
      const previous = qc.getQueryData<Room[]>(roomsKey(homeId));
      const now = new Date();
      const optimistic: Room = {
        id: `optimistic-${crypto.randomUUID()}`,
        homeId,
        name: input.name,
        floor: input.floor ?? null,
        sortOrder: input.sortOrder ?? previous?.length ?? 0,
        createdAt: now,
        updatedAt: now,
      };
      qc.setQueryData<Room[]>(roomsKey(homeId), (rooms = []) => [...rooms, optimistic]);
      return { previous, optimisticId: optimistic.id };
    },
    onError: (err, _input, ctx) => {
      if (ctx?.previous) qc.setQueryData(roomsKey(homeId), ctx.previous);
      toastError("Couldn't add that room.", err);
    },
    onSuccess: (room, _input, ctx) => {
      // Swap the optimistic placeholder for the real row so the UI keeps the
      // same identity (no flicker) while picking up the server-assigned id.
      qc.setQueryData<Room[]>(roomsKey(homeId), (rooms = []) =>
        rooms.map((r) => (r.id === ctx?.optimisticId ? room : r)),
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: roomsKey(homeId) }),
  });
}

export type UpdateRoomInput = {
  id: string;
  name?: string;
  floor?: string | null;
  sortOrder?: number;
};

export function useUpdateRoom(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...patch }: UpdateRoomInput) =>
      apiClient.patch<Room>(`/v1/homes/${homeId}/rooms/${id}`, patch),
    onSuccess: (room) => {
      qc.setQueryData(roomKey(homeId, room.id), room);
      qc.invalidateQueries({ queryKey: roomsKey(homeId) });
    },
  });
}

export function useDeleteRoom(homeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/homes/${homeId}/rooms/${id}`),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: roomsKey(homeId) });
      const previous = qc.getQueryData<Room[]>(roomsKey(homeId));
      qc.setQueryData<Room[]>(roomsKey(homeId), (rooms = []) => rooms.filter((r) => r.id !== id));
      return { previous };
    },
    onError: (err, _id, ctx) => {
      if (ctx?.previous) qc.setQueryData(roomsKey(homeId), ctx.previous);
      toastError("Couldn't remove that room.", err);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: roomsKey(homeId) }),
  });
}
