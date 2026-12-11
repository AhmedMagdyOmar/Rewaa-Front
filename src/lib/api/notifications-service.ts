import { api } from "@/lib/apiClient";
import type {
  ApiPaginationMeta,
  BackendNotification,
  NotificationFilterParams,
  NotificationsListResponse,
} from "@/types/api-contracts";

export type NotificationsRole = "provider" | "student";

/**
 * Provider: /api/dashboard/provider/notifications (provider token)
 * Student:  /api/website/notifications (student token)
 * Both are served by the same NotificationController and return NotificationResource items.
 */
function baseUrl(role: NotificationsRole): string {
  return role === "student"
    ? "/api/website/notifications"
    : "/api/dashboard/provider/notifications";
}

export const notificationsService = {
  async getNotifications(
    role: NotificationsRole,
    params?: NotificationFilterParams,
  ): Promise<NotificationsListResponse> {
    const res = await api<{
      notifications: BackendNotification[];
      unread_count?: number;
      pagination?: ApiPaginationMeta;
    }>({
      url: baseUrl(role),
      method: "GET",
      params,
    });

    const notifications = res.notifications ?? [];
    return {
      notifications,
      unread_count: res.unread_count ?? notifications.filter((n) => !n.is_read).length,
      pagination: res.pagination,
    };
  },

  async markAsRead(role: NotificationsRole, id: string | number): Promise<BackendNotification> {
    const res = await api<{ notification: BackendNotification }>({
      url: `${baseUrl(role)}/${id}/read`,
      method: "PATCH",
    });
    return res.notification;
  },

  async markAllAsRead(role: NotificationsRole): Promise<void> {
    await api({ url: `${baseUrl(role)}/read-all`, method: "PATCH" });
  },

  async deleteNotification(role: NotificationsRole, id: string | number): Promise<void> {
    await api({ url: `${baseUrl(role)}/${id}`, method: "DELETE" });
  },
};
