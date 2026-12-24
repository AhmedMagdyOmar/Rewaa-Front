"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Loader2, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ExpandableText } from "@/components/ui/expandable-text";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { PushNotificationsInvite } from "@/components/dashboard/layout/PushNotificationsInvite";
import { PushNotificationsPrompt } from "@/components/dashboard/layout/PushNotificationsPrompt";
import { SwipeToDelete } from "@/components/dashboard/layout/SwipeToDelete";
import { AnimatePresence, motion } from "framer-motion";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import {
  useDeleteNotificationMutation,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useNotifications,
} from "@/hooks/use-notifications";
import { useRouter } from "@/i18n/routing";
import type { NotificationsRole } from "@/lib/api/notifications-service";
import { getNotificationHref } from "@/lib/notification-links";
import { cn } from "@/lib/utils";
import type { BackendNotification } from "@/types/api-contracts";
import { isForbiddenError } from "@/lib/permissions";
import { toPlainText } from "@/lib/rich-content";

export function NotificationsPopover({ role = "provider" }: { role?: NotificationsRole }) {
  const t = useTranslations("dashboard.notifications");
  const locale = useLocale();

  const [open, setOpen] = useState(false);
  // Notifications whose full text is shown (long messages start clamped).
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string | number>>(new Set());
  // Phone list items, so a card can grow or shrink smoothly when its text is expanded.
  const itemRefs = useRef(new Map<string | number, HTMLElement>());
  const resizing = useRef<{ id: string | number; from: number } | null>(null);
  const setExpanded = (id: string | number, expanded: boolean) => {
    const item = itemRefs.current.get(id);
    resizing.current = item ? { id, from: item.offsetHeight } : null;
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (expanded) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  // The card's height animates from its old size to the new one. (framer-motion's `layout`
  // would scale the card instead, stretching the text while it moves.)
  useLayoutEffect(() => {
    const change = resizing.current;
    resizing.current = null;
    const item = change && itemRefs.current.get(change.id);
    if (!change || !item || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = item.offsetHeight;
    if (to === change.from) return;
    item.animate(
      [
        { height: `${change.from}px`, overflow: "hidden" },
        { height: `${to}px`, overflow: "hidden" },
      ],
      { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  }, [expandedIds]);
  const isMobile = useIsMobile();

  const router = useRouter();

  const { data: response, isLoading, error } = useNotifications(role);
  const markReadMutation = useMarkNotificationReadMutation(role);
  const markAllReadMutation = useMarkAllNotificationsReadMutation(role);
  const deleteMutation = useDeleteNotificationMutation(role);
  const push = usePushNotifications(role);

  const notifications = response?.notifications || [];
  const unreadCount = response?.unread_count ?? 0;

  const handleOpenNotification = (n: BackendNotification) => {
    if (!n.is_read) {
      markReadMutation.mutate(n.id);
    }
    const href = getNotificationHref(role, n.action?.screen, n.action?.params);
    if (href) {
      setOpen(false);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      router.push(href as any);
      return;
    }
    // Nothing to open: tapping the notification shows (or hides) its whole text instead.
    setExpanded(n.id, !expandedIds.has(n.id));
  };

  const handleDelete = (e: React.MouseEvent, id: string | number) => {
    e.stopPropagation();
    deleteMutation.mutate(id);
  };

  const getTitle = (n: BackendNotification) => n.title || t("title");
  const getMessage = (n: BackendNotification) => n.body || "";

  // No permission to read notifications: hide the bell instead of showing a broken one.
  if (isForbiddenError(error)) return null;

  const bellButton = (
    <Button
      variant="ghost"
      size="icon"
      // Desktop: an outlined round button, matching the language button beside it.
      className="relative h-9 w-9 rounded-full transition-transform active:scale-95 lg:size-10 lg:border lg:border-border/70 lg:bg-card lg:data-[state=open]:bg-accent"
      aria-label={t("openAriaLabel")}
    >
      <Bell className="h-5 w-5" />
      {unreadCount > 0 && (
        <span className="absolute top-2 ltr:right-2 rtl:left-2 flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-75"></span>
          <span className="relative inline-flex h-2 w-2 rounded-full bg-destructive"></span>
        </span>
      )}
    </Button>
  );

  const pushInvite = <PushNotificationsInvite push={push} role={role} />;

  // Phones / portrait tablets: app-style bottom sheet instead of a small popover.
  if (isMobile) {
    return (
      <>
        {pushInvite}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>{bellButton}</SheetTrigger>
          <SheetContent
            side="bottom"
            showCloseButton={false}
            onOpenAutoFocus={(event) => event.preventDefault()}
            overlayClassName="bottom-sheet-overlay"
            className="bottom-sheet flex flex-col gap-0 rounded-t-[1.75rem] outline-none data-[side=bottom]:h-[85dvh] border-0 bg-background p-0 shadow-[0_-12px_40px_-12px_rgb(15_23_42/0.3)]"
          >
            <div className="flex justify-center pt-3 pb-1">
              <span className="h-1.5 w-10 rounded-full bg-muted-foreground/25" aria-hidden="true" />
            </div>

            <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 pt-2 pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <SheetTitle className="text-lg font-bold">{t("title")}</SheetTitle>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[0.6875rem] font-semibold text-white">
                    {t("newBadge", { count: unreadCount })}
                  </span>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 shrink-0 rounded-full px-3 text-xs font-medium text-primary hover:text-primary"
                onClick={() => markAllReadMutation.mutate()}
                disabled={unreadCount === 0 || markAllReadMutation.isPending}
              >
                <CheckCheck className="size-4" />
                {t("markAllRead")}
              </Button>
            </div>
            <SheetDescription className="sr-only">{t("title")}</SheetDescription>

            <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
              <PushNotificationsPrompt push={push} className="mb-3" />
              {isLoading ? (
                <div className="flex h-48 items-center justify-center">
                  <Loader2 className="size-7 animate-spin text-muted-foreground" />
                </div>
              ) : notifications.length > 0 ? (
                <ul className="flex flex-col">
                  <AnimatePresence initial={false}>
                    {notifications.map((notification) => {
                      const title = getTitle(notification);
                      const message = getMessage(notification);
                      const isUnread = !notification.is_read;

                      return (
                        <motion.li
                          key={notification.id}
                          ref={(el) => {
                            if (el) itemRefs.current.set(notification.id, el);
                            else itemRefs.current.delete(notification.id);
                          }}
                          // Position only: the cards below slide, none is ever scaled.
                          layout="position"
                          exit={{ height: 0, opacity: 0, paddingBottom: 0 }}
                          transition={{ duration: 0.2, ease: "easeOut" }}
                          className="pb-2"
                        >
                          <SwipeToDelete onDelete={() => deleteMutation.mutate(notification.id)}>
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => handleOpenNotification(notification)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleOpenNotification(notification);
                              }}
                              className={cn(
                                "flex items-start gap-3 rounded-2xl border p-3.5 text-start transition-[transform,background-color] duration-150 active:scale-[0.99]",
                                isUnread
                                  ? "border-primary/20 bg-primary/5"
                                  : "border-border/70 bg-card",
                              )}
                            >
                              <span
                                dir="auto"
                                className={cn(
                                  "relative flex size-10 shrink-0 items-center justify-center rounded-full",
                                  isUnread
                                    ? "bg-primary text-white"
                                    : "bg-muted text-muted-foreground",
                                )}
                              >
                                <Bell className="size-[1.125rem]" />
                              </span>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <span
                                    dir="auto"
                                    className={cn(
                                      "text-sm",
                                      !expandedIds.has(notification.id) && "line-clamp-2",
                                      isUnread
                                        ? "font-semibold text-foreground"
                                        : "font-medium text-foreground/80",
                                    )}
                                  >
                                    {title}
                                  </span>
                                  {isUnread && (
                                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                                  )}
                                </div>
                                {message && (
                                  <ExpandableText
                                    text={toPlainText(message)}
                                    expanded={expandedIds.has(notification.id)}
                                    onExpandedChange={(v) => setExpanded(notification.id, v)}
                                    className="mt-0.5 text-xs leading-relaxed text-muted-foreground"
                                  />
                                )}
                                {/* Phones delete by swiping the card (SwipeToDelete). */}
                                {notification.created_at && (
                                  <span className="mt-1.5 block text-[0.6875rem] text-muted-foreground">
                                    {new Date(notification.created_at).toLocaleDateString(locale, {
                                      month: "short",
                                      day: "numeric",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </span>
                                )}
                              </div>
                            </div>
                          </SwipeToDelete>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              ) : (
                <div className="flex h-full min-h-64 flex-col items-center justify-center gap-3 text-center">
                  <span className="flex size-20 items-center justify-center rounded-full bg-primary/10">
                    <Bell className="size-9 text-primary" />
                  </span>
                  <p className="text-sm font-medium text-muted-foreground">{t("empty")}</p>
                </div>
              )}
            </div>
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <>
      {pushInvite}
      {/* Desktop: the same cards as the phone sheet, in a dropdown panel under the bell. */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>{bellButton}</PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={10}
          className="flex w-[25rem] flex-col overflow-hidden rounded-2xl border-border/70 p-0 shadow-[0_24px_60px_-20px_rgb(15_23_42/0.35)]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <h4 className="text-base font-bold">{t("title")}</h4>
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary px-2 py-0.5 text-[0.6875rem] font-semibold text-white">
                  {t("newBadge", { count: unreadCount })}
                </span>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 shrink-0 rounded-full px-3 text-xs font-medium text-primary hover:text-primary"
              onClick={() => markAllReadMutation.mutate()}
              disabled={unreadCount === 0 || markAllReadMutation.isPending}
            >
              <CheckCheck className="size-4" />
              {t("markAllRead")}
            </Button>
          </div>

          <div className="max-h-[min(30rem,calc(100dvh-9rem))] overflow-y-auto overscroll-contain p-2">
            <PushNotificationsPrompt push={push} className="mb-2" />
            {isLoading ? (
              <div className="flex h-40 items-center justify-center">
                <Loader2 className="size-6 animate-spin text-muted-foreground" />
              </div>
            ) : notifications.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {notifications.map((notification) => {
                  const title = getTitle(notification);
                  const message = getMessage(notification);
                  const isUnread = !notification.is_read;

                  return (
                    <li key={notification.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => handleOpenNotification(notification)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleOpenNotification(notification);
                        }}
                        className={cn(
                          "group flex cursor-pointer items-start gap-3 rounded-xl p-3 text-start transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                          isUnread ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-muted/70",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-full",
                            isUnread ? "bg-primary text-white" : "bg-muted text-muted-foreground",
                          )}
                        >
                          <Bell className="size-4" />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <span
                              dir="auto"
                              className={cn(
                                "text-sm",
                                !expandedIds.has(notification.id) && "line-clamp-2",
                                isUnread
                                  ? "font-semibold text-foreground"
                                  : "font-medium text-foreground/80",
                              )}
                            >
                              {title}
                            </span>
                            {isUnread && (
                              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                            )}
                          </div>
                          {message && (
                            <ExpandableText
                              text={toPlainText(message)}
                              expanded={expandedIds.has(notification.id)}
                              onExpandedChange={(v) => setExpanded(notification.id, v)}
                              className="mt-0.5 text-xs leading-relaxed text-muted-foreground"
                            />
                          )}
                          <div className="mt-1.5 flex h-6 items-center justify-between gap-2">
                            {notification.created_at && (
                              <span className="text-[0.6875rem] text-muted-foreground">
                                {new Date(notification.created_at).toLocaleDateString(locale, {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            )}
                            {/* Delete appears on hover/focus (phones swipe instead). */}
                            <button
                              type="button"
                              onClick={(e) => handleDelete(e, notification.id)}
                              className="ms-auto flex size-6 items-center justify-center rounded-full text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100"
                              title={t("delete")}
                              aria-label={t("delete")}
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex min-h-56 flex-col items-center justify-center gap-3 text-center">
                <span className="flex size-16 items-center justify-center rounded-full bg-primary/10">
                  <Bell className="size-7 text-primary" />
                </span>
                <p className="text-sm font-medium text-muted-foreground">{t("empty")}</p>
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}
