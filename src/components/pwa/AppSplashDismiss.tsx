"use client";

import { useEffect } from "react";
import { SPLASH_SEEN_KEY } from "./AppSplash";

/** Shortest time the splash stays up, so the logo's entrance never looks like a flicker. */
const MIN_VISIBLE_MS = 900;
const FADE_MS = 350;

/** Fades the launch screen (AppSplash) out once the app has hydrated. */
export function AppSplashDismiss() {
  useEffect(() => {
    const splash = document.getElementById("app-splash");
    if (!splash || getComputedStyle(splash).display === "none") return;

    try {
      sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
    } catch {
      // Private mode: the splash simply shows again next time.
    }

    const wait = Math.max(0, MIN_VISIBLE_MS - performance.now());
    let removeTimer: number | undefined;
    const fadeTimer = window.setTimeout(() => {
      splash.setAttribute("data-leaving", "");
      removeTimer = window.setTimeout(() => {
        document.documentElement.setAttribute("data-splash-done", "");
      }, FADE_MS);
    }, wait);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  return null;
}
