import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationsService, type NotificationsRole } from "@/lib/api/notifications-service";
import { queryKeys } from "@/lib/api/queryKeys";
import type { NotificationFilterParams } from "@/types/api-contracts";

function notificationKeys(role: NotificationsRole) {
  return role === "student" ? queryKeys.student.notifications : queryKeys.provider.notifications;
}

export function useNotifications(role: NotificationsRole, params?: NotificationFilterParams) {
  return useQuery({
    queryKey: notificationKeys(role).list(params as Record<string, unknown>),
    queryFn: () => notificationsService.getNotifications(role, params),
    staleTime: 30 * 1000, // 30s
    refetchInterval: 60 * 1000, // poll every 60s
  });
}

export function useMarkNotificationReadMutation(role: NotificationsRole) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string | number) => notificationsService.markAsRead(role, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys(role).all() });
    },
  });
}

export function useMarkAllNotificationsReadMutation(role: NotificationsRole) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationsService.markAllAsRead(role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys(role).all() });
    },
  });
}

export function useDeleteNotificationMutation(role: NotificationsRole) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string | number) => notificationsService.deleteNotification(role, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys(role).all() });
    },
  });
}
