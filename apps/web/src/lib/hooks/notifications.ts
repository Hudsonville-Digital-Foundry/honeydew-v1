"use client";

import type { NotificationCategory, NotificationChannel } from "@honeydew/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api";

export type NotificationItem = {
  id: string;
  homeId: string | null;
  category: NotificationCategory;
  title: string;
  body: string | null;
  link: string | null;
  metadata: unknown | null;
  readAt: string | null;
  createdAt: string;
};

export const notificationsKey = ["notifications"] as const;
export const unreadCountKey = ["notifications", "unread-count"] as const;
export const preferencesKey = ["notifications", "preferences"] as const;
export const pushSubscriptionsKey = ["notifications", "push", "subscriptions"] as const;

export function useUnreadCount() {
  return useQuery({
    queryKey: unreadCountKey,
    queryFn: () => apiClient.get<{ count: number }>("/v1/notifications/unread-count"),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useNotifications(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: notificationsKey,
    queryFn: () =>
      apiClient.get<{ items: NotificationItem[]; nextCursor: string | null }>(
        "/v1/notifications?limit=20",
      ),
    enabled: options?.enabled ?? true,
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.post(`/v1/notifications/${id}/read`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: notificationsKey });
      qc.invalidateQueries({ queryKey: unreadCountKey });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.post("/v1/notifications/read-all"),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: notificationsKey });
      qc.invalidateQueries({ queryKey: unreadCountKey });
    },
  });
}

export type PreferencesResponse = {
  categories: {
    category: NotificationCategory;
    channels: Record<NotificationChannel, boolean>;
  }[];
};

export function useNotificationPreferences() {
  return useQuery({
    queryKey: preferencesKey,
    queryFn: () => apiClient.get<PreferencesResponse>("/v1/notifications/preferences"),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useUpdateNotificationPreference() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      category: NotificationCategory;
      channel: NotificationChannel;
      enabled: boolean;
    }) => apiClient.put("/v1/notifications/preferences", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: preferencesKey }),
  });
}

export type PushSubscriptionRow = {
  id: string;
  endpoint: string;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
};

export function usePushSubscriptions() {
  return useQuery({
    queryKey: pushSubscriptionsKey,
    queryFn: () =>
      apiClient.get<{ items: PushSubscriptionRow[] }>("/v1/notifications/push/subscriptions"),
  });
}

export function useDeletePushSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete(`/v1/notifications/push/subscriptions/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: pushSubscriptionsKey }),
  });
}
