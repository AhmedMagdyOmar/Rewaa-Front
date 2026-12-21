"use client";

import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { isAppUpdatePending } from "@/lib/app-update";
import { cn } from "@/lib/utils";

/** Pull distance (after damping) that triggers a refresh when the finger lifts. */
const THRESHOLD = 72;
const MAX_PULL = 112;
/** The indicator moves at half the finger's speed, like the native gesture. */
const DAMPING = 0.5;
/** Keep the spinner up at least this long so a fast refresh still reads as one. */
const MIN_SPIN_MS = 600;
const INDICATOR_SIZE = 40;

/** Elements whose own touch gestures must never start a page refresh. */
const IGNORE_SELECTOR =
  '[role="dialog"], [role="menu"], [data-radix-popper-content-wrapper], input, textarea, select, [contenteditable="true"], [data-no-pull-refresh]';

function isInstalledApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** True when the touch starts inside a scroll area that is not at its top (it scrolls instead). */
function startsInScrolledArea(target: EventTarget | null): boolean {
  let element = target instanceof Element ? target : null;
  while (element && element !== document.body && element !== document.documentElement) {
    if (element.scrollTop > 0) return true;
    element = element.parentElement;
  }
  return false;
}

/**
 * Pull-to-refresh for the installed app. The browser's own gesture only exists in a normal
 * tab, and standalone mode turns off overscroll (globals.css), so a pull at the top of the
 * page did nothing. Pulling down past the threshold refetches the page's data: active React
 * Query queries plus the server components (router.refresh). Ignored inside dialogs, sheets,
 * menus, form fields and inner scroll areas that are not at their top.
 */
export function PullToRefresh() {
  const t = useTranslations("common");
  const queryClient = useQueryClient();
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const start = useRef<{ x: number; y: number } | null>(null);
  const isPulling = useRef(false);
  const pullRef = useRef(0);
  const refreshingRef = useRef(false);

  useEffect(() => {
    if (!isInstalledApp()) return;

    const setPullValue = (value: number) => {
      pullRef.current = value;
      setPull(value);
    };

    const onTouchStart = (event: TouchEvent) => {
      start.current = null;
      if (refreshingRef.current || event.touches.length !== 1 || window.scrollY > 0) return;
      const target = event.target;
      if (target instanceof Element && target.closest(IGNORE_SELECTOR)) return;
      // A modal sheet or dialog is open (Radix locks the page scroll).
      if (document.body.hasAttribute("data-scroll-locked")) return;
      if (startsInScrolledArea(target)) return;
      start.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      isPulling.current = false;
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!start.current) return;
      const dy = event.touches[0].clientY - start.current.y;
      const dx = event.touches[0].clientX - start.current.x;
      if (!isPulling.current) {
        // Decide once: a mostly-downward move at the top of the page is a pull; anything
        // else (scrolling up, a sideways swipe) belongs to the page.
        if (dy < -4 || Math.abs(dx) > 10) {
          start.current = null;
          return;
        }
        if (dy < 10 || Math.abs(dx) > dy) return;
        if (window.scrollY > 0) {
          start.current = null;
          return;
        }
        isPulling.current = true;
        setIsDragging(true);
      }
      setPullValue(Math.min(MAX_PULL, Math.max(0, dy * DAMPING)));
    };

    const onTouchEnd = async () => {
      const wasPulling = isPulling.current;
      start.current = null;
      isPulling.current = false;
      if (!wasPulling) return;
      setIsDragging(false);

      if (pullRef.current < THRESHOLD) {
        setPullValue(0);
        return;
      }

      refreshingRef.current = true;
      setIsRefreshing(true);
      setPullValue(THRESHOLD);
      // A newer deploy is out: load the page fully so the new version runs.
      if (isAppUpdatePending()) {
        window.location.reload();
        return;
      }
      const startedAt = Date.now();
      try {
        router.refresh();
        await queryClient.refetchQueries({ type: "active" });
      } finally {
        const remaining = MIN_SPIN_MS - (Date.now() - startedAt);
        if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
        refreshingRef.current = false;
        setIsRefreshing(false);
        setPullValue(0);
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);
    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [queryClient, router]);

  const progress = Math.min(1, pull / THRESHOLD);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center"
      style={{
        paddingTop: "env(safe-area-inset-top)",
        transform: `translateY(${pull - INDICATOR_SIZE - 8}px)`,
        opacity: pull > 0 || isRefreshing ? 1 : 0,
        transition: isDragging ? "none" : "transform 200ms ease-out, opacity 200ms ease-out",
      }}
    >
      <span
        className="flex items-center justify-center rounded-full bg-white shadow-[0_6px_20px_-6px_rgb(15_23_42/0.35)] ring-1 ring-slate-900/6"
        style={{ width: INDICATOR_SIZE, height: INDICATOR_SIZE }}
      >
        <RefreshCw
          aria-hidden="true"
          className={cn("size-5 text-primary", isRefreshing && "animate-spin")}
          style={
            isRefreshing
              ? undefined
              : { transform: `rotate(${progress * 270}deg)`, opacity: 0.35 + 0.65 * progress }
          }
        />
      </span>
      {isRefreshing && <span className="sr-only">{t("loading")}</span>}
    </div>
  );
}
