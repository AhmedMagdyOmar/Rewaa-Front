import { api } from "@/lib/apiClient";
import type { NotificationsRole } from "@/lib/api/notifications-service";

export interface RegisterDevicePayload {
  device_id: string;
  type: "web";
  fcm_token: string;
  locale: "ar" | "en";
}

/**
 * Student:  /api/website/devices (student token)
 * Provider: /api/dashboard/provider/devices (provider token)
 * Both are served by the same DeviceController (push-notification tokens).
 */
function baseUrl(role: NotificationsRole): string {
  return role === "student" ? "/api/website/devices" : "/api/dashboard/provider/devices";
}

export const devicesService = {
  async register(role: NotificationsRole, payload: RegisterDevicePayload): Promise<void> {
    await api({ url: baseUrl(role), method: "POST", data: payload });
  },

  async remove(role: NotificationsRole, fcmToken: string): Promise<void> {
    await api({
      url: baseUrl(role),
      method: "DELETE",
      data: { fcm_token: fcmToken },
      timeout: 5000,
    });
  },
};
