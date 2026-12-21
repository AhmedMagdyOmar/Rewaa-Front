import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationsService, type NotificationsRole } from "@/lib/api/notifications-service";
import { queryKeys } from "@/lib/api/queryKeys";
import { isForbiddenError } from "@/lib/permissions";
import type { NotificationFilterParams, NotificationsListResponse } from "@/types/api-contracts";

function notificationKeys(role: NotificationsRole) {
  return role === "student" ? queryKeys.student.notifications : queryKeys.provider.notifications;
}

export function useNotifications(role: NotificationsRole, params?: NotificationFilterParams) {
  return useQuery({
    queryKey: notificationKeys(role).list(params as Record<string, unknown>),
    queryFn: () => notificationsService.getNotifications(role, params),
    staleTime: 30 * 1000, // 30s
    // Stop polling and retrying once the backend says this user may not read notifications.
    retry: (failureCount, error) => !isForbiddenError(error) && failureCount < 3,
    refetchInterval: (query) => (isForbiddenError(query.state.error) ? false : 60 * 1000),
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

/**
 * Removes the notification from every cached list at once (a swiped-away card must not snap
 * back while the request runs), and restores the lists if the server refuses.
 */
export function useDeleteNotificationMutation(role: NotificationsRole) {
  const queryClient = useQueryClient();
  const key = notificationKeys(role).all();

  return useMutation({
    mutationFn: (id: string | number) => notificationsService.deleteNotification(role, id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueriesData<NotificationsListResponse>({ queryKey: key });
      queryClient.setQueriesData<NotificationsListResponse>({ queryKey: key }, (data) => {
        if (!data?.notifications) return data;
        const removed = data.notifications.find((n) => String(n.id) === String(id));
        if (!removed) return data;
        return {
          ...data,
          notifications: data.notifications.filter((n) => n !== removed),
          unread_count: Math.max(0, (data.unread_count ?? 0) - (removed.is_read ? 0 : 1)),
        };
      });
      return { previous };
    },
    onError: (_error, _id, context) => {
      context?.previous.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
