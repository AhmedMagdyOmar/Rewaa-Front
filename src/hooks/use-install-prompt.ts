"use client";

import { isIosDevice, isStandaloneDisplay } from "@/lib/device";
import { useCallback, useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

/**
 * Set (in localStorage, which the installed app shares with the browser on Android) whenever
 * the app runs installed or gets installed, so the browser knows not to offer it again. Chrome
 * only offers the install prompt when the app is not installed, so a prompt arriving while it is
 * set means the app has been uninstalled: the mark is cleared.
 */
const INSTALLED_KEY = "rewaa_app_installed";

// Module-level store: the event fires once, possibly before any component mounts.
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
/** Installed on this device, seen from the browser (the mark above, or Chrome confirming it). */
let installedElsewhere = false;
let listening = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function rememberInstalled() {
  try {
    localStorage.setItem(INSTALLED_KEY, "1");
  } catch {
    // storage unavailable: nothing to remember
  }
}

function forgetInstalled() {
  try {
    localStorage.removeItem(INSTALLED_KEY);
  } catch {
    // storage unavailable
  }
}

type RelatedAppsNavigator = Navigator & {
  getInstalledRelatedApps?: () => Promise<Array<{ platform: string; url?: string }>>;
};

function ensureListening() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  if (isStandaloneDisplay()) {
    rememberInstalled();
  } else {
    try {
      installedElsewhere = localStorage.getItem(INSTALLED_KEY) !== null;
    } catch {
      // storage unavailable: treat as not installed
    }
    // Chrome on Android can also say so itself (the manifest lists the app under
    // related_applications). Only a "yes" is trusted: an empty answer may just mean the check is
    // unsupported here, and an uninstall is caught by the install prompt arriving instead.
    const nav = navigator as RelatedAppsNavigator;
    nav
      .getInstalledRelatedApps?.()
      .then((apps) => {
        if (!apps.some((app) => app.platform === "webapp") || deferredPrompt) return;
        rememberInstalled();
        installedElsewhere = true;
        emit();
      })
      .catch(() => {
        // not allowed here (e.g. a cross-origin frame): keep the mark's answer
      });
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    // Offered again, so it is not installed (any more): drop the mark.
    forgetInstalled();
    installedElsewhere = false;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installed = true;
    rememberInstalled();
    emit();
  });
}

function subscribe(cb: () => void) {
  ensureListening();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

// Snapshot is a primitive string so useSyncExternalStore sees stable values.
function getSnapshot(): string {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const ios = isIosDevice();
  const android = /Android/i.test(ua);
  const safari = ios && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/i.test(ua);
  const standalone = installed || isStandaloneDisplay();
  return [standalone, ios, safari, android, deferredPrompt !== null, installedElsewhere]
    .map((b) => (b ? 1 : 0))
    .join("");
}

export interface InstallPromptState {
  /** App is already running installed (standalone). */
  isStandalone: boolean;
  isIos: boolean;
  /** iOS Safari (the only iOS browser that can "Add to Home Screen" with full PWA support). */
  isIosSafari: boolean;
  isAndroid: boolean;
  /** A native install prompt is available (Chromium). */
  canPrompt: boolean;
  /**
   * Seen from the browser, the app is installed on this device (so there is nothing to offer).
   * Android/Chrome only; iOS cannot tell.
   */
  isInstalledElsewhere: boolean;
  /** Triggers the native install prompt. Resolves to the user's choice. */
  prompt: () => Promise<"accepted" | "dismissed" | "unavailable">;
}

export function useInstallPrompt(): InstallPromptState {
  const snap = useSyncExternalStore(subscribe, getSnapshot, () => "000000");
  const prompt = useCallback(async () => {
    if (!deferredPrompt) return "unavailable" as const;
    const evt = deferredPrompt;
    await evt.prompt();
    const { outcome } = await evt.userChoice;
    deferredPrompt = null; // the event can only be used once
    emit();
    return outcome;
  }, []);

  return {
    isStandalone: snap[0] === "1",
    isIos: snap[1] === "1",
    isIosSafari: snap[2] === "1",
    isAndroid: snap[3] === "1",
    canPrompt: snap[4] === "1",
    isInstalledElsewhere: snap[5] === "1",
    prompt,
  };
}
