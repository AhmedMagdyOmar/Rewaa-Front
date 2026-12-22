"use client";

import { useEffect } from "react";
import { THEME_BAR_COLORS } from "@/lib/theme-colors";
import { SPLASH_SEEN_KEY } from "./AppSplash";

/**
 * How long the writing takes, from <html data-splash-play> (the boot script in AppSplash sets it,
 * holding the start time, once the page has loaded): the word, the line and the tagline are all
 * in by then; the shine finishes during the fade.
 */
const WRITING_MS = 1850;
/** `load` also waits for every image: on a slow connection the splash leaves after this anyway. */
const LONGEST_WAIT_MS = 4000;
const FADE_MS = 350;

/** Gives the status bar back to the page's theme once the dark splash leaves. */
function restoreThemeColor() {
  const root = document.documentElement;
  root.removeAttribute("data-splash-active");
  const color = THEME_BAR_COLORS[root.classList.contains("dark") ? "dark" : "light"];
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute("content", color);
  });
}

/** Fades the launch screen (AppSplash) out once the word is written and the app has loaded. */
export function AppSplashDismiss() {
  useEffect(() => {
    const root = document.documentElement;
    const splash = document.getElementById("app-splash");
    if (!splash || getComputedStyle(splash).display === "none") return;

    try {
      sessionStorage.setItem(SPLASH_SEEN_KEY, "1");
    } catch {
      // Private mode: the splash simply shows again next time.
    }

    let leaving = false;
    let leaveTimer: number | undefined;
    let removeTimer: number | undefined;
    const fadeOut = () => {
      if (leaving) return;
      leaving = true;
      splash.setAttribute("data-leaving", "");
      restoreThemeColor();
      removeTimer = window.setTimeout(() => {
        root.setAttribute("data-splash-done", "");
      }, FADE_MS);
    };

    // Leave when both are true: the page has loaded, and the writing has played to its end.
    const scheduleLeave = () => {
      const startedAt = Number(root.getAttribute("data-splash-play"));
      if (document.readyState !== "complete" || !startedAt) return;
      window.clearTimeout(leaveTimer);
      leaveTimer = window.setTimeout(
        fadeOut,
        Math.max(0, startedAt + WRITING_MS - performance.now()),
      );
    };

    const observer = new MutationObserver(scheduleLeave);
    observer.observe(root, { attributes: true, attributeFilter: ["data-splash-play"] });
    window.addEventListener("load", scheduleLeave);
    scheduleLeave();
    const capTimer = window.setTimeout(fadeOut, LONGEST_WAIT_MS);

    return () => {
      observer.disconnect();
      window.removeEventListener("load", scheduleLeave);
      window.clearTimeout(leaveTimer);
      window.clearTimeout(capTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  return null;
}
