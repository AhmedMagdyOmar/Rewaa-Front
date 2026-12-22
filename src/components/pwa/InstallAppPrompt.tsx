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

/**
 * Closing the banner hides it for this visit only (sessionStorage): every new visit in the
 * browser offers the app again until it is installed. The old two-week key is cleared.
 */
const DISMISSED_KEY = "rewaa_install_prompt_dismissed";
const LEGACY_DISMISSED_KEY = "rewaa_install_prompt_dismissed_at";
/** Only phones/tablets get the banner; desktop keeps the browser's own install icon. */
const HANDHELD_QUERY = "(max-width: 1023.98px), (pointer: coarse)";

function wasDismissedThisVisit() {
  try {
    localStorage.removeItem(LEGACY_DISMISSED_KEY);
    return sessionStorage.getItem(DISMISSED_KEY) !== null;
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
 *   opens InstallAppDialog with the steps for that browser.
 * Hidden when installed (also when the browser knows the app is installed on this device), on
 * desktop, during a live exam attempt, and for the rest of the visit once closed.
 *
 * @param liftForWhatsApp reserve room for the floating support WhatsApp button (bottom-left).
 */
export function InstallAppPrompt({ liftForWhatsApp = false }: { liftForWhatsApp?: boolean }) {
  const t = useTranslations("pwa");
  const { isStandalone, isIos, isIosSafari, isAndroid, canPrompt, isInstalledElsewhere, prompt } =
    useInstallPrompt();
  const examHidden = useIsSupportWhatsAppHidden();
  const handheld = useSyncExternalStore(subscribeHandheld, getHandheld, () => false);
  const [dismissed, setDismissed] = useState(() =>
    typeof window === "undefined" ? true : wasDismissedThisVisit(),
  );
  const [dialogOpen, setDialogOpen] = useState(false);

  const dismiss = useCallback(() => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // storage unavailable: the state above still hides it until the page reloads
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
  const visible =
    handheld && installable && !isStandalone && !isInstalledElsewhere && !dismissed && !examHidden;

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
