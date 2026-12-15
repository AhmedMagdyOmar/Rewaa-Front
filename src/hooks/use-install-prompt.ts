"use client";

import { isIosDevice, isStandaloneDisplay } from "@/lib/device";
import { useCallback, useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

// Module-level store: the event fires once, possibly before any component mounts.
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
let listening = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function ensureListening() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installed = true;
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
  return [standalone, ios, safari, android, deferredPrompt !== null].map((b) => (b ? 1 : 0)).join("");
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
  /** Triggers the native install prompt. Resolves to the user's choice. */
  prompt: () => Promise<"accepted" | "dismissed" | "unavailable">;
}

export function useInstallPrompt(): InstallPromptState {
  const snap = useSyncExternalStore(subscribe, getSnapshot, () => "00000");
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
    prompt,
  };
}
