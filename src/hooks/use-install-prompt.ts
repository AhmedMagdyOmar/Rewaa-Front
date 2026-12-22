"use client";

import { isIosDevice, isStandaloneDisplay } from "@/lib/device";
import { useCallback, useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

/**
 * Set (in localStorage, which the installed app shares with the browser on Android) whenever
 * the app runs installed or gets installed. Chrome only offers the install prompt when the app
 * is not installed, so a prompt arriving while it is set means the app has been uninstalled.
 */
const INSTALLED_KEY = "rewaa_app_installed";

// Module-level store: the event fires once, possibly before any component mounts.
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
let uninstalled = false;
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

function ensureListening() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  if (isStandaloneDisplay()) rememberInstalled();
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    try {
      if (localStorage.getItem(INSTALLED_KEY)) {
        localStorage.removeItem(INSTALLED_KEY);
        uninstalled = true;
      }
    } catch {
      // storage unavailable
    }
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
  return [standalone, ios, safari, android, deferredPrompt !== null, uninstalled]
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
  /** The app was installed on this device before and has been uninstalled since. */
  wasUninstalled: boolean;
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
    wasUninstalled: snap[5] === "1",
    prompt,
  };
}
