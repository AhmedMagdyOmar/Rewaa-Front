"use client";

import * as React from "react";
import { create } from "zustand";

interface MobileNavStore {
  /** Number of mounted screens asking the student bottom nav to hide (e.g. a live exam attempt). */
  hideRequests: number;
  requestHide: () => void;
  releaseHide: () => void;
}

export const useMobileNavStore = create<MobileNavStore>((set) => ({
  hideRequests: 0,
  requestHide: () => set((s) => ({ hideRequests: s.hideRequests + 1 })),
  releaseHide: () => set((s) => ({ hideRequests: Math.max(0, s.hideRequests - 1) })),
}));

/** Hides the student mobile bottom nav while the calling component is mounted (and `enabled`). */
export function useHideMobileNav(enabled = true) {
  const requestHide = useMobileNavStore((s) => s.requestHide);
  const releaseHide = useMobileNavStore((s) => s.releaseHide);
  React.useEffect(() => {
    if (!enabled) return;
    requestHide();
    return releaseHide;
  }, [enabled, requestHide, releaseHide]);
}

/**
 * While `active`, sets data-mobile-nav on <html> so the --mobile-bottom-nav-height CSS variable
 * matches the visible bottom bar (see globals.css).
 */
export function useMobileNavHeightVar(kind: "student" | "teacher", active: boolean) {
  React.useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    root.setAttribute("data-mobile-nav", kind);
    return () => root.removeAttribute("data-mobile-nav");
  }, [kind, active]);
}
