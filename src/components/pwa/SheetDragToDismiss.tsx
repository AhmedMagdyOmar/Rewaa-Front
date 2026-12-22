"use client";

import { useEffect } from "react";

/** How far (px) the finger must travel down before the sheet starts to follow it. */
const START_SLOP = 8;
/** Released past this share of the sheet's height (or this many px), the sheet closes. */
const CLOSE_RATIO = 0.25;
const CLOSE_MIN_PX = 110;
/** A quick flick (px/ms, over the last moments of the pull) closes it from a shorter pull. */
const FLICK_VELOCITY = 0.45;
const FLICK_WINDOW_MS = 100;
const FLICK_MIN_PX = 40;

const SHEET_SELECTOR = '.bottom-sheet[data-state="open"]';
const OVERLAY_SELECTOR = '.bottom-sheet-overlay[data-state="open"]';
/** Controls where a downward drag means something else. */
const IGNORE_SELECTOR = 'input[type="range"], textarea, [data-no-sheet-drag]';

function scrolledAwayFromTop(from: Element, sheet: Element) {
  for (let el: Element | null = from; el; el = el.parentElement) {
    if (el.scrollTop > 0) {
      const overflowY = getComputedStyle(el).overflowY;
      if (overflowY === "auto" || overflowY === "scroll") return true;
    }
    if (el === sheet) break;
  }
  return false;
}

/**
 * Every phone bottom sheet (`.bottom-sheet`: the More menus, notifications, filter sheets,
 * confirmations) follows the finger when it is pulled down, and closes when let go far
 * enough or flicked, as native sheets do. A pull that starts while the sheet's content is
 * scrolled down scrolls the content instead. The sheet is closed the way its own Escape key
 * closes it, so each sheet's open state stays the single source of truth.
 */
export function SheetDragToDismiss() {
  useEffect(() => {
    let drag: {
      sheet: HTMLElement;
      overlay: HTMLElement | null;
      startX: number;
      startY: number;
      dy: number;
      active: boolean;
      samples: { t: number; y: number }[];
    } | null = null;

    const reset = (sheet: HTMLElement, overlay: HTMLElement | null) => {
      sheet.style.transition = "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)";
      sheet.style.transform = "";
      if (overlay) {
        overlay.style.transition = "opacity 260ms ease-out";
        overlay.style.opacity = "";
      }
      window.setTimeout(() => {
        sheet.style.transition = "";
        if (overlay) overlay.style.transition = "";
      }, 280);
    };

    const onTouchStart = (event: TouchEvent) => {
      drag = null;
      if (event.touches.length !== 1) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const sheet = target.closest<HTMLElement>(SHEET_SELECTOR);
      if (!sheet || target.closest(IGNORE_SELECTOR)) return;
      if (scrolledAwayFromTop(target, sheet)) return;
      const overlays = document.querySelectorAll<HTMLElement>(OVERLAY_SELECTOR);
      const touch = event.touches[0];
      drag = {
        sheet,
        overlay: overlays[overlays.length - 1] ?? null,
        startX: touch.clientX,
        startY: touch.clientY,
        dy: 0,
        active: false,
        samples: [],
      };
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!drag) return;
      const touch = event.touches[0];
      const dx = touch.clientX - drag.startX;
      const dy = touch.clientY - drag.startY;
      if (!drag.active) {
        // Sideways (chip rows) or upwards (scrolling the content): not a dismiss.
        if (Math.abs(dx) > Math.abs(dy) || dy < -START_SLOP) {
          drag = null;
          return;
        }
        if (dy < START_SLOP) return;
        drag.active = true;
        drag.startY = touch.clientY;
        drag.sheet.style.transition = "none";
        if (drag.overlay) drag.overlay.style.transition = "none";
      }
      event.preventDefault();
      drag.dy = Math.max(0, touch.clientY - drag.startY);
      drag.samples.push({ t: event.timeStamp, y: touch.clientY });
      if (drag.samples.length > 8) drag.samples.shift();
      drag.sheet.style.transform = `translateY(${drag.dy}px)`;
      if (drag.overlay) {
        const progress = Math.min(1, drag.dy / Math.max(drag.sheet.offsetHeight, 1));
        drag.overlay.style.opacity = String(1 - progress * 0.9);
      }
    };

    const onTouchEnd = (event: TouchEvent) => {
      const current = drag;
      drag = null;
      if (!current?.active) return;
      const { sheet, overlay, dy } = current;
      const height = sheet.offsetHeight;
      // Speed over the last moments only: a finger that stopped before letting go is no flick.
      const samples = current.samples;
      const last = samples[samples.length - 1];
      const from = samples.find((sample) => last && last.t - sample.t <= FLICK_WINDOW_MS) ?? last;
      const velocity =
        last && from && event.timeStamp - last.t < FLICK_WINDOW_MS && last.t > from.t
          ? (last.y - from.y) / (last.t - from.t)
          : 0;
      const shouldClose =
        dy > Math.max(CLOSE_MIN_PX, height * CLOSE_RATIO) ||
        (velocity > FLICK_VELOCITY && dy > FLICK_MIN_PX);
      if (!shouldClose) {
        reset(sheet, overlay);
        return;
      }
      sheet.style.transition = "transform 200ms cubic-bezier(0.4, 0, 1, 1)";
      sheet.style.transform = `translateY(${height}px)`;
      if (overlay) {
        overlay.style.transition = "opacity 200ms ease-in";
        overlay.style.opacity = "0";
      }
      window.setTimeout(() => {
        // Already off screen: skip the usual slide-out (globals.css) and close.
        sheet.setAttribute("data-drag-dismissed", "");
        overlay?.setAttribute("data-drag-dismissed", "");
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        // A sheet that refuses to close comes back up.
        window.setTimeout(() => {
          if (sheet.isConnected && sheet.getAttribute("data-state") === "open") {
            sheet.removeAttribute("data-drag-dismissed");
            overlay?.removeAttribute("data-drag-dismissed");
            reset(sheet, overlay);
          }
        }, 120);
      }, 190);
    };

    const onTouchCancel = () => {
      const current = drag;
      drag = null;
      if (current?.active) reset(current.sheet, current.overlay);
    };

    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    document.addEventListener("touchend", onTouchEnd);
    document.addEventListener("touchcancel", onTouchCancel);
    return () => {
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
      document.removeEventListener("touchcancel", onTouchCancel);
    };
  }, []);

  return null;
}
