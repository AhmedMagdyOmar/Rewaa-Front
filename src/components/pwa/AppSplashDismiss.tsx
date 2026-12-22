"use client";

import { useEffect } from "react";
import { SPLASH_SEEN_KEY } from "./AppSplash";

/**
 * How long the splash stays up once the page has loaded. Counted from the load, not from the
 * navigation start: on a phone, Chrome keeps the system launch screen (icon on white) over the
 * app until the page has loaded, so a timer from the start had already run out by the time the
 * splash could be seen, and it vanished straight into the first screen.
 */
const VISIBLE_AFTER_LOAD_MS = 1000;
/** `load` also waits for every image: on a slow connection the splash leaves after this anyway. */
const LONGEST_WAIT_MS = 2500;
const FADE_MS = 350;

/** Fades the launch screen (AppSplash) out once the app has loaded and hydrated. */
export function AppSplashDismiss() {
  useEffect(() => {
    const splash = document.getElementById("app-splash");
    if (!splash || getComputedStyle(splash).display === "none") return;

    try {
      sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
    } catch {
      // Private mode: the splash simply shows again next time.
    }

    let leaving = false;
    let removeTimer: number | undefined;
    const fadeOut = () => {
      if (leaving) return;
      leaving = true;
      splash.setAttribute("data-leaving", "");
      removeTimer = window.setTimeout(() => {
        document.documentElement.setAttribute("data-splash-done", "");
      }, FADE_MS);
    };

    let afterLoadTimer: number | undefined;
    const onLoad = () => {
      afterLoadTimer = window.setTimeout(fadeOut, VISIBLE_AFTER_LOAD_MS);
    };
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });
    const capTimer = window.setTimeout(fadeOut, LONGEST_WAIT_MS);

    return () => {
      window.removeEventListener("load", onLoad);
      window.clearTimeout(afterLoadTimer);
      window.clearTimeout(capTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  return null;
}
