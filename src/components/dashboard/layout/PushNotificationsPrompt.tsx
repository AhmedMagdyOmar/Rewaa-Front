"use client";

import { BellOff, BellRing, Loader2, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { type usePushNotifications, usePushFailureText } from "@/hooks/use-push-notifications";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type PushState = ReturnType<typeof usePushNotifications>;

/**
 * Card at the top of the notifications list that offers device (push) notifications.
 * Renders nothing once they are on, or where the browser cannot receive them.
 */
export function PushNotificationsPrompt({
  push,
  className,
}: {
  push: PushState;
  className?: string;
}) {
  const t = useTranslations("dashboard.notifications.push");
  const failureText = usePushFailureText();

  if (push.availability === "denied") {
    return (
      <p
        className={cn(
          "flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground",
          className,
        )}
      >
        <BellOff className="size-3.5 shrink-0" />
        {t("denied")}
      </p>
    );
  }

  if (push.availability !== "default" && push.availability !== "needs-install") return null;

  const needsInstall = push.availability === "needs-install";

  const handleEnable = async () => {
    const result = await push.enable();
    if (result.status === "granted") toast.success(t("enabled"));
    else if (result.status === "failed")
      toast.error(t("failed"), { description: failureText(result.reason) });
  };

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-3",
        className,
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-white">
        {needsInstall ? <Smartphone className="size-4" /> : <BellRing className="size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-foreground">
          {needsInstall ? t("installTitle") : t("title")}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          {needsInstall ? t("installDescription") : t("description")}
        </p>
      </div>
      {needsInstall ? (
        <Button asChild size="sm" variant="outline" className="h-8 shrink-0 rounded-full px-3">
          <Link href="/install">{t("installAction")}</Link>
        </Button>
      ) : (
        <Button
          size="sm"
          className="h-8 shrink-0 rounded-full px-3"
          onClick={handleEnable}
          disabled={push.isEnabling}
        >
          {push.isEnabling ? <Loader2 className="size-3.5 animate-spin" /> : t("enable")}
        </Button>
      )}
    </div>
  );
}
