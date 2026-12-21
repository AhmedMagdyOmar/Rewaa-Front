"use client";

import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import type { NotificationsRole } from "@/lib/api/notifications-service";
import { queryKeys } from "@/lib/api/queryKeys";
import { useProviderProfileQuery } from "@/hooks/use-profile";
import { useStudentProfileQuery } from "@/hooks/use-student-profile";
import {
  enablePushNotifications,
  type EnablePushResult,
  getPushAvailability,
  type PushAvailability,
  syncPushRegistration,
} from "@/lib/push/push-notifications";
import { useAuthStore } from "@/lib/stores/auth-store";

const PUSH_MESSAGE_TYPE = "rewaa:push";

/**
 * Text shown under the "couldn't turn on notifications" toast: a plain hint for failures the
 * user can act on (the server's rate limit), otherwise the technical reason for support.
 */
export function usePushFailureText() {
  const t = useTranslations("dashboard.notifications.push");
  return useCallback(
    (reason: string) =>
      reason === "server: HTTP 429" ? t("tooManyRequests") : t("failedReason", { reason }),
    [t],
  );
}

/**
 * Device (push) notifications for the signed-in user:
 * - keeps this browser's FCM token linked to the account once permission is granted,
 * - refreshes the in-app notifications list when a push arrives while the site is open,
 * - exposes `enable()` for the "turn on notifications" button (needs a user tap).
 */
export function usePushNotifications(role: NotificationsRole) {
  const locale = useLocale() === "en" ? "en" : "ar";
  const storedUserId = useAuthStore((state) => state.user?.id);
  // The stored user is only written at sign-in; a session that outlived it (cleared site data,
  // an older sign-in) still has the profile the dashboard loads, so take the id from there.
  const studentProfile = useStudentProfileQuery({
    enabled: role === "student" && storedUserId == null,
  });
  const providerProfile = useProviderProfileQuery({
    enabled: role === "provider" && storedUserId == null,
  });
  const userId =
    storedUserId ?? (role === "student" ? studentProfile.data?.id : providerProfile.data?.id);
  const queryClient = useQueryClient();
  const [availability, setAvailability] = useState<PushAvailability | "loading">("loading");
  const [isEnabling, setIsEnabling] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getPushAvailability()
      .then(async (result) => {
        if (cancelled) return;
        if (result !== "granted") {
          setAvailability(result);
          return;
        }
        // Browser permission alone is not enough: until this device is actually linked to the
        // account, keep offering "Enable" (it retries the link and shows why it failed).
        if (userId == null) {
          setAvailability("default");
          return;
        }
        const sync = await syncPushRegistration(role, userId, locale);
        if (!cancelled) setAvailability(sync.ok ? "granted" : "default");
      })
      .catch(() => {
        if (!cancelled) setAvailability("unavailable");
      });
    return () => {
      cancelled = true;
    };
  }, [role, userId, locale]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== PUSH_MESSAGE_TYPE) return;
      const keys =
        role === "student" ? queryKeys.student.notifications : queryKeys.provider.notifications;
      void queryClient.invalidateQueries({ queryKey: keys.all() });
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [queryClient, role]);

  const enable = useCallback(async (): Promise<EnablePushResult> => {
    if (userId == null) return { status: "failed", reason: "no-user" };
    setIsEnabling(true);
    try {
      const result = await enablePushNotifications(role, userId, locale);
      setAvailability(
        result.status === "granted" ? "granted" : result.status === "denied" ? "denied" : "default",
      );
      return result;
    } catch (error) {
      console.warn("[push] enable failed", error);
      return {
        status: "failed",
        reason: `permission: ${error instanceof Error ? error.name : String(error)}`,
      };
    } finally {
      setIsEnabling(false);
    }
  }, [role, userId, locale]);

  return { availability, isEnabling, enable };
}
