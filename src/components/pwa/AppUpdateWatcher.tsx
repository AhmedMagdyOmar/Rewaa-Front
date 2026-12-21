"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { isAppUpdatePending, markAppUpdatePending } from "@/lib/app-update";

/** Look for a new deploy this often while the app is on screen… */
const CHECK_EVERY_MS = 5 * 60 * 1000;
/** …and when it comes back to the foreground, but not more than once a minute. */
const MIN_CHECK_GAP_MS = 60 * 1000;

/**
 * An installed app (or a tab left open) keeps running the version it loaded, so after a
 * deploy it stays on the old code until fully reloaded. This watches /api/version and, once
 * the server runs a newer build, applies it at the next natural moment, so nothing on screen
 * (a half-filled form, an exam) is interrupted:
 * - the next in-app link loads its page fully instead of client-side,
 * - other navigations (router.push after saving…) reload on arrival,
 * - pull-to-refresh reloads fully (see PullToRefresh).
 */
export function AppUpdateWatcher() {
  const pathname = usePathname();
  const lastPathname = useRef(pathname);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;

    let baseline: string | null = null;
    let lastCheck = 0;
    let disposed = false;

    const check = async () => {
      if (isAppUpdatePending() || Date.now() - lastCheck < MIN_CHECK_GAP_MS) return;
      lastCheck = Date.now();
      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        if (!response.ok) return;
        const { build } = (await response.json()) as { build?: unknown };
        if (disposed || typeof build !== "string") return;
        if (baseline === null) baseline = build;
        else if (build !== baseline) markAppUpdatePending();
      } catch {
        // Offline or a deploy in progress: try again at the next check.
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void check();
    };

    // Runs before Next's <Link> handler (capture phase); a prevented click is left alone by it.
    const onClick = (event: MouseEvent) => {
      if (!isAppUpdatePending() || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor =
        event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor || (anchor.target && anchor.target !== "_self")) return;
      if (anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Same page, only the #hash changes: keep the normal in-page jump.
      if (url.pathname === window.location.pathname && url.search === window.location.search) {
        return;
      }
      event.preventDefault();
      window.location.assign(url.href);
    };

    void check();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void check();
    }, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("click", onClick, true);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  // A client-side navigation that was not a link click: load the new page fully on arrival.
  useEffect(() => {
    if (pathname !== lastPathname.current && isAppUpdatePending()) {
      window.location.reload();
    }
    lastPathname.current = pathname;
  }, [pathname]);

  return null;
}
