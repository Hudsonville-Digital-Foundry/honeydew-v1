"use client";

import type { Room } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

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
    onSuccess: () => qc.invalidateQueries({ queryKey: roomsKey(homeId) }),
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
    onSuccess: () => qc.invalidateQueries({ queryKey: roomsKey(homeId) }),
  });
}
