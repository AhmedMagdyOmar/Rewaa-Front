"use client";

import { useSyncExternalStore } from "react";

type Side = "top" | "right" | "bottom" | "left";
type CollisionPadding = number | Partial<Record<Side, number>>;

/** Space kept between a dropdown and the floating bottom bar. */
const GAP_PX = 8;
/** Space kept between a dropdown and the screen edges on phones. */
const EDGE_PX = 8;

/** How far up from the bottom of the screen the floating tab bar reaches (0 when it isn't shown). */
function measureBottomBar(): number {
  if (typeof document === "undefined") return 0;
  const bar = document.querySelector(".app-bottom-nav");
  if (!bar) return 0;
  const rect = bar.getBoundingClientRect();
  if (rect.height === 0) return 0; // hidden (desktop widths, exam attempt)
  return Math.max(0, window.innerHeight - rect.top + GAP_PX);
}

/** The bars set data-mobile-nav on <html> while shown; the screen size moves them too. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-mobile-nav"],
  });
  window.addEventListener("resize", onChange);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", onChange);
  };
}

/**
 * Collision padding for Radix dropdowns, selects and popovers that keeps them clear of the
 * floating bottom tab bar on phones: the bar is fixed over the page, so without this a list
 * opening downwards slides under or over it instead of flipping up or getting shorter.
 */
export function useBottomBarCollisionPadding(
  padding?: CollisionPadding,
): CollisionPadding | undefined {
  const bottomBar = useSyncExternalStore(subscribe, measureBottomBar, () => 0);
  if (bottomBar === 0) return padding;
  // Phones (the bar is showing): also keep lists off the screen edges.
  const sides =
    typeof padding === "number"
      ? { top: padding, right: padding, left: padding, bottom: padding }
      : { top: EDGE_PX, right: EDGE_PX, left: EDGE_PX, ...padding };
  return { ...sides, bottom: Math.max(sides.bottom ?? 0, bottomBar) };
}
