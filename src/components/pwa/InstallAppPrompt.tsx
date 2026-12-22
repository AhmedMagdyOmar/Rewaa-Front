"use client";

import { InstallAppDialog } from "@/components/pwa/InstallAppDialog";
import { Button } from "@/components/ui/button";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { useIsSupportWhatsAppHidden } from "@/lib/support-whatsapp-visibility";
import { cn } from "@/lib/utils";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useCallback, useState, useSyncExternalStore } from "react";

const DISMISSED_KEY = "rewaa_install_prompt_dismissed_at";
const DISMISS_FOR_MS = 14 * 24 * 60 * 60 * 1000; // ask again after two weeks
/** Only phones/tablets get the banner; desktop keeps the browser's own install icon. */
const HANDHELD_QUERY = "(max-width: 1023.98px), (pointer: coarse)";

function wasRecentlyDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISSED_KEY));
    return Number.isFinite(at) && at > 0 && Date.now() - at < DISMISS_FOR_MS;
  } catch {
    return false;
  }
}

function subscribeHandheld(onChange: () => void) {
  const mql = window.matchMedia(HANDHELD_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}
const getHandheld = () => window.matchMedia(HANDHELD_QUERY).matches;

/**
 * Bottom "Install app" banner for phones and tablets, built on useInstallPrompt.
 * - Chromium with a native prompt: the button triggers it.
 * - iOS Safari: shows the Share -> "Add to Home Screen" steps (no prompt API exists).
 * - Anything else on a handheld (Android in-app browsers, Samsung, iOS non-Safari): the button
 *   opens InstallAppDialog, which also offers the APK.
 * Hidden when installed, on desktop, during a live exam attempt, or for 14 days after dismissal.
 *
 * @param liftForWhatsApp reserve room for the floating support WhatsApp button (bottom-left).
 */
export function InstallAppPrompt({ liftForWhatsApp = false }: { liftForWhatsApp?: boolean }) {
  const t = useTranslations("pwa");
  const { isStandalone, isIos, isIosSafari, isAndroid, canPrompt, wasUninstalled, prompt } =
    useInstallPrompt();
  const examHidden = useIsSupportWhatsAppHidden();
  const handheld = useSyncExternalStore(subscribeHandheld, getHandheld, () => false);
  const [dismissed, setDismissed] = useState(() =>
    typeof window === "undefined" ? true : wasRecentlyDismissed(),
  );
  const [dialogOpen, setDialogOpen] = useState(false);

  // Uninstalling the app brings the banner back, even within the two weeks after a dismissal.
  const [handledUninstall, setHandledUninstall] = useState(false);
  if (wasUninstalled && !handledUninstall) {
    setHandledUninstall(true);
    setDismissed(false);
    try {
      localStorage.removeItem(DISMISSED_KEY);
    } catch {
      // storage unavailable
    }
  }

  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // storage unavailable (private mode): just hide for this visit
    }
  }, []);

  const install = async () => {
    if (!canPrompt) {
      setDialogOpen(true);
      return;
    }
    const outcome = await prompt();
    if (outcome === "dismissed") dismiss();
  };

  const showIosSteps = isIosSafari;
  const installable = isIos || isAndroid || canPrompt;
  const visible = handheld && installable && !isStandalone && !dismissed && !examHidden;

  return (
    <>
      {visible && (
        <div
          role="dialog"
          aria-labelledby="pwa-install-title"
          className={cn(
            "fixed inset-x-3 z-45 mx-auto max-w-md animate-in fade-in slide-in-from-bottom-4 duration-300 rounded-2xl border border-border/70 bg-card p-4 text-card-foreground shadow-2xl sm:inset-x-6",
            // WhatsApp bubble: 1rem gap + 3.5rem size + 0.75rem breathing room
            liftForWhatsApp
              ? "bottom-[calc(var(--mobile-bottom-nav-height,0px)+env(safe-area-inset-bottom,0px)+5.25rem)]"
              : "bottom-[calc(var(--mobile-bottom-nav-height,0px)+env(safe-area-inset-bottom,0px)+0.75rem)]",
          )}
        >
          <div className="flex items-start gap-3">
            <Image
              src="/icons/icon-192.png"
              alt=""
              width={48}
              height={48}
              loading="eager"
              className="size-12 shrink-0 rounded-xl shadow-sm"
            />
            <div className="min-w-0 flex-1">
              <p id="pwa-install-title" className="text-sm font-semibold leading-snug">
                {showIosSteps ? t("bannerIosTitle") : t("dialogTitle")}
              </p>
              {showIosSteps ? (
                <ol className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                  <li className="flex items-center gap-1.5">
                    <Share className="size-4 shrink-0 text-primary" />
                    <span>{t("iosStep1")}</span>
                  </li>
                  <li className="flex items-center gap-1.5">
                    <SquarePlus className="size-4 shrink-0 text-primary" />
                    <span>{t("iosStep2")}</span>
                  </li>
                </ol>
              ) : (
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t("dialogDescription")}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label={t("dismiss")}
              className="-m-1 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          {!showIosSteps && (
            <Button onClick={install} className="mt-3 h-10 w-full rounded-full font-semibold">
              <Download className="size-4" />
              {t("installButton")}
            </Button>
          )}
        </div>
      )}
      <InstallAppDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  );
}
