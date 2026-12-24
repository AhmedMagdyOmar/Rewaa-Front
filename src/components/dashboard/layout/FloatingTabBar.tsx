"use client";

import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import type * as React from "react";

/**
 * Shared look of the floating "capsule" bottom bar used by the student and teacher dashboards on
 * phones and tablets (< lg). The bar floats above the page edge; its position (including the
 * safe-area insets) lives in .app-bottom-nav in globals.css, and its footprint is published as
 * --mobile-bottom-nav-height so the page and other floating UI keep clear of it.
 *
 * The bar is a row: the capsule of tabs, plus (teacher dashboard) a round "+" floating beside it.
 * Tabs show only their icon; the current tab becomes a filled pill that slides between tabs and
 * reveals its label. Inactive labels stay in the DOM (collapsed, not display:none), so screen
 * readers still announce every tab.
 *
 * The bar keeps one width: every tab has the same base width and the current tab grows into the
 * spare room (flex-grow, animated). Switching tabs hands that room from one tab to the other, so
 * the bar never stretches and shrinks back while one label folds and the other unfolds.
 *
 * Tablets (sm and up) have room for every label: the bar is wider (see .app-bottom-nav), the tabs
 * share it evenly and each one shows its icon and label; the filled pill still marks the current.
 */
/**
 * The fixed row that floats above the page; position, safe areas and its (capped) width come
 * from .app-bottom-nav, so a few icons never end up spread across a wide screen.
 */
export const floatingNavClass =
  "app-bottom-nav fixed z-40 mx-auto flex items-center gap-2 lg:hidden";

/** The capsule itself (a <ul> of tabs): 4rem tall, matching --mobile-bottom-nav-height. */
export const floatingCapsuleClass =
  "flex h-16 min-w-0 flex-1 items-center gap-1 rounded-full bg-card/90 p-1.5 shadow-[0_18px_40px_-14px_rgb(0_53_107/0.42),0_4px_12px_-6px_rgb(15_23_42/0.12)] ring-1 ring-slate-900/6 backdrop-blur-xl supports-backdrop-filter:bg-card/80";

/**
 * The <li> around a tab: same base width for all, the current one takes the spare room. On a
 * page that belongs to no tab (`hasActive` false) the tabs share the room evenly, instead of
 * bunching up at one end of the bar.
 */
export const floatingTabItemClass = (isActive: boolean, hasActive: boolean) =>
  cn(
    "flex min-w-0 shrink-0 basis-12 justify-center transition-[flex-grow] duration-300 ease-out sm:basis-auto",
    isActive || !hasActive ? "grow" : "grow-0 sm:grow",
  );

export const floatingTabClass = (isActive: boolean) =>
  cn(
    "relative flex h-13 w-full min-w-0 items-center justify-center rounded-full px-3 outline-none transition-[color,padding,transform] duration-300 active:scale-[0.94] focus-visible:ring-2 focus-visible:ring-primary/40",
    isActive
      ? "px-3.5 text-white"
      : "text-slate-500 hover:text-slate-700 sm:dark:text-muted-foreground sm:dark:hover:text-foreground",
  );

const indicatorTransition = { type: "spring", stiffness: 480, damping: 38, mass: 0.8 } as const;

export function FloatingTabContent({
  icon: Icon,
  label,
  isActive,
  indicatorId,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  isActive: boolean;
  /** Shared layoutId so the filled pill glides from the old tab to the new one. */
  indicatorId: string;
}) {
  return (
    <>
      {isActive && (
        <motion.span
          layoutId={indicatorId}
          transition={indicatorTransition}
          className="absolute inset-0 rounded-full bg-primary shadow-[0_8px_18px_-8px_rgb(0_127_255/0.8)]"
          aria-hidden="true"
        />
      )}
      <Icon
        className="relative size-[1.375rem] shrink-0 sm:size-6"
        strokeWidth={isActive ? 2.3 : 1.8}
      />
      <span
        className={cn(
          "relative overflow-hidden text-ellipsis whitespace-nowrap text-[0.8125rem] font-bold leading-none transition-[max-width,opacity,margin] duration-300 sm:text-sm",
          // Very narrow phones (< 352px): no room for a label, the filled pill alone marks the tab.
          isActive
            ? "ms-2 max-w-[6.5rem] opacity-100 max-[22rem]:ms-0 max-[22rem]:max-w-0 max-[22rem]:opacity-0"
            : "ms-0 max-w-0 opacity-0 sm:ms-2 sm:max-w-[6.5rem] sm:opacity-100",
        )}
      >
        {label}
      </span>
    </>
  );
}
