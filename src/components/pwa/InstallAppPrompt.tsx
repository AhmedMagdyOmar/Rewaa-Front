"use client";

import { Button } from "@/components/ui/button";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useEffect, useState } from "react";

/** Chromium's install event (not yet in the TS DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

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

function isRunningAsApp() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS() {
  const ua = navigator.userAgent;
  // iPadOS reports itself as "Macintosh" — detect it by touch support.
  const isIPad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  const isInAppBrowser = /FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok/i.test(ua);
  return (/iPad|iPhone|iPod/.test(ua) || isIPad) && !isInAppBrowser;
}

type PromptMode = "native" | "ios" | null;

/**
 * Bottom-sheet style "Install app" banner for phones and tablets.
 * - Android / Chromium: uses the browser's native install prompt.
 * - iOS / iPadOS: shows the Share → "Add to Home Screen" steps (Safari has no prompt API).
 * Hidden when already installed, on desktop, or for two weeks after dismissal.
 */
export function InstallAppPrompt() {
  const t = useTranslations("pwa");
  const [mode, setMode] = useState<PromptMode>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (isRunningAsApp() || wasRecentlyDismissed()) return;
    if (!window.matchMedia(HANDHELD_QUERY).matches) return;

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setMode("native");
    };
    const onInstalled = () => {
      setMode(null);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    // Give iOS users a moment to see the page before suggesting the install.
    const iosTimer = isIOS() ? window.setTimeout(() => setMode("ios"), 2500) : undefined;

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      window.clearTimeout(iosTimer);
    };
  }, []);

  const dismiss = () => {
    setMode(null);
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // storage unavailable (private mode) — just hide for this visit
    }
  };

  const install = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (outcome === "accepted") setMode(null);
    else dismiss();
  };

  if (!mode) return null;

  return (
    <div
      role="dialog"
      aria-labelledby="pwa-install-title"
      className="pwa-install-banner fixed inset-x-3 z-45 mx-auto max-w-md animate-in fade-in slide-in-from-bottom-4 duration-300 rounded-2xl border border-border/70 bg-card p-4 text-card-foreground shadow-2xl sm:inset-x-6"
    >
      <div className="flex items-start gap-3">
        <Image
          src="/web-app-manifest-192x192.png"
          alt=""
          width={48}
          height={48}
          loading="eager"
          className="size-12 shrink-0 rounded-xl shadow-sm"
        />
        <div className="min-w-0 flex-1">
          <p id="pwa-install-title" className="text-sm font-semibold leading-snug">
            {mode === "ios" ? t("iosTitle") : t("installTitle")}
          </p>
          {mode === "ios" ? (
            <ol className="mt-1.5 space-y-1 text-xs text-muted-foreground">
              <li className="flex items-center gap-1.5">
                <Share className="size-4 shrink-0 text-primary" />
                <span>{t("iosStepShare")}</span>
              </li>
              <li className="flex items-center gap-1.5">
                <SquarePlus className="size-4 shrink-0 text-primary" />
                <span>{t("iosStepAdd")}</span>
              </li>
            </ol>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t("installDescription")}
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

      {mode === "native" && (
        <Button onClick={install} className="mt-3 h-10 w-full rounded-full font-semibold">
          <Download className="size-4" />
          {t("installButton")}
        </Button>
      )}
    </div>
  );
}
