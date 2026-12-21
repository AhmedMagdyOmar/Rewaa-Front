"use client";

import { useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/routing";
import { notificationsService, type NotificationsRole } from "@/lib/api/notifications-service";
import { queryKeys } from "@/lib/api/queryKeys";
import { getNotificationHref } from "@/lib/notification-links";

function parseParams(raw: string | undefined): Record<string, unknown> | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Landing step for a tapped device notification: marks it as read and moves on to the
 * page its `screen` points to (same mapping as the in-app notifications list).
 */
export function NotificationOpenRedirect({
  role,
  notificationId,
  screen,
  params,
}: {
  role: NotificationsRole;
  notificationId?: string;
  screen?: string;
  params?: string;
}) {
  const t = useTranslations("dashboard.notifications.push");
  const router = useRouter();
  const queryClient = useQueryClient();
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    if (notificationId) {
      const keys =
        role === "student" ? queryKeys.student.notifications : queryKeys.provider.notifications;
      notificationsService
        .markAsRead(role, notificationId)
        .then(() => queryClient.invalidateQueries({ queryKey: keys.all() }))
        .catch(() => undefined);
    }

    const home = role === "student" ? "/student-dashboard" : "/dashboard";
    const href = getNotificationHref(role, screen, parseParams(params)) ?? home;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    router.replace(href as any);
  }, [role, notificationId, screen, params, router, queryClient]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background text-muted-foreground">
      <Loader2 className="size-7 animate-spin text-primary" />
      <p className="text-sm">{t("opening")}</p>
    </div>
  );
}
