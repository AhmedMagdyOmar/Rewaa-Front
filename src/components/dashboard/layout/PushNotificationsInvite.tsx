"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { type usePushNotifications, usePushFailureText } from "@/hooks/use-push-notifications";
import type { NotificationsRole } from "@/lib/api/notifications-service";
import { useIsSupportWhatsAppHidden } from "@/lib/support-whatsapp-visibility";

type PushState = ReturnType<typeof usePushNotifications>;

const STORAGE_KEY = "rewaa_push_invite";
/** Wait a moment after the dashboard opens so the invite does not interrupt the first look. */
const SHOW_AFTER_MS = 4000;
/** "Later" backs off: ask again after 3 days, then 7, 14, and every 30 days after that. */
const BACKOFF_DAYS = [3, 7, 14, 30];
const DAY_MS = 24 * 60 * 60 * 1000;

interface InviteState {
  dismissedAt: number;
  dismissals: number;
}

function readInviteState(): InviteState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as InviteState) : null;
  } catch {
    return null;
  }
}

function isSnoozed(): boolean {
  const state = readInviteState();
  if (!state) return false;
  const days = BACKOFF_DAYS[Math.min(state.dismissals, BACKOFF_DAYS.length) - 1] ?? 3;
  return Date.now() - state.dismissedAt < days * DAY_MS;
}

function snooze() {
  const dismissals = (readInviteState()?.dismissals ?? 0) + 1;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ dismissedAt: Date.now(), dismissals } satisfies InviteState),
    );
  } catch {
    // storage unavailable (private mode): the invite simply shows again next visit
  }
}

/** One invite per page load, however often the navbar remounts. */
let shownThisLoad = false;

/**
 * Invites the signed-in user to turn on device notifications shortly after the dashboard opens.
 * Browsers only allow the permission request from a user tap, so the "Enable" button here is
 * what triggers it. Shown only while permission was never asked (not after a "Block"), never
 * during an exam attempt, and backs off after each "Later".
 */
export function PushNotificationsInvite({
  push,
  role,
}: {
  push: PushState;
  role: NotificationsRole;
}) {
  const t = useTranslations("dashboard.notifications.push");
  const failureText = usePushFailureText();
  const examInProgress = useIsSupportWhatsAppHidden();
  const [open, setOpen] = useState(false);

  const eligible = push.availability === "default" && !examInProgress;

  useEffect(() => {
    if (!eligible || shownThisLoad || isSnoozed()) return;
    const timer = window.setTimeout(() => {
      shownThisLoad = true;
      setOpen(true);
    }, SHOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [eligible]);

  const later = useCallback(() => {
    snooze();
    setOpen(false);
  }, []);

  const handleEnable = async () => {
    const result = await push.enable();
    if (result.status === "granted") {
      toast.success(t("enabled"));
    } else if (result.status === "failed") {
      toast.error(t("failed"), { description: failureText(result.reason) });
    } else if (result.status === "default") {
      // The browser prompt was closed without a choice: treat it like "Later".
      snooze();
    }
    setOpen(false);
  };

  return (
    <Dialog
      // Closes by itself once permission is granted/blocked elsewhere or an exam starts.
      open={open && (eligible || push.isEnabling)}
      onOpenChange={(next) => {
        if (!next && !push.isEnabling) later();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-sm"
        onInteractOutside={(event) => {
          if (push.isEnabling) event.preventDefault();
        }}
      >
        <div className="flex flex-col items-center bg-primary/5 px-6 pt-7 pb-5 text-center">
          <span className="relative flex size-16 items-center justify-center rounded-full bg-primary text-white shadow-lg shadow-primary/30">
            <span className="absolute inset-0 animate-ping rounded-full bg-primary/30 [animation-duration:2s]" />
            <BellRing className="relative size-7" />
          </span>
          <DialogTitle className="mt-4 text-lg font-bold leading-snug">
            {t("invite.title")}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-relaxed">
            {role === "student" ? t("invite.studentDescription") : t("invite.providerDescription")}
          </DialogDescription>
        </div>

        <div className="flex flex-col gap-2 p-4">
          <Button
            className="h-11 w-full rounded-full font-semibold"
            onClick={handleEnable}
            disabled={push.isEnabling}
          >
            {push.isEnabling ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <BellRing className="size-4" />
            )}
            {t("invite.enable")}
          </Button>
          <Button
            variant="ghost"
            className="h-10 w-full rounded-full text-muted-foreground"
            onClick={later}
            disabled={push.isEnabling}
          >
            {t("invite.later")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
