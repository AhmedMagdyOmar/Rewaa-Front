"use client";

import { isStandaloneDisplay } from "@/lib/device";
import { useEffect } from "react";

/** Elements whose long-press menu (open in browser, copy link, save image…) a native app lacks. */
const NO_MENU_SELECTOR = 'a, button, img, video, svg, [role="button"], [role="tab"]';
const EDITABLE_SELECTOR = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

/**
 * Native-app behaviour for the installed app only (display-mode: standalone); the site in a
 * browser tab keeps the browser's own behaviour.
 * - The page doesn't pinch-zoom: a native screen never does, and fixed bars break when it does.
 *   The photo viewer zooms on its own, and Chrome's "Force enable zoom" accessibility setting
 *   still overrides this for anyone who needs it.
 * - Long-pressing a link, button or picture opens no browser menu.
 */
export function StandaloneAppBehavior() {
  useEffect(() => {
    if (!isStandaloneDisplay()) return;

    // Next can render the viewport tag again on navigation, so it is kept patched.
    const lockZoom = () => {
      const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
      if (viewport && !/user-scalable/.test(viewport.content)) {
        viewport.content = `${viewport.content}, maximum-scale=1, user-scalable=no`;
      }
    };
    lockZoom();
    const headObserver = new MutationObserver(lockZoom);
    headObserver.observe(document.head, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["content"],
    });

    const onContextMenu = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(EDITABLE_SELECTOR)) return;
      if (target.closest(NO_MENU_SELECTOR)) event.preventDefault();
    };
    document.addEventListener("contextmenu", onContextMenu);

    return () => {
      document.removeEventListener("contextmenu", onContextMenu);
      headObserver.disconnect();
    };
  }, []);

  return null;
}
