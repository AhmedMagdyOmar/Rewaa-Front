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
 */
/**
 * The fixed row that floats above the page; position + safe areas come from .app-bottom-nav.
 * It is only as wide as its tabs (w-fit + auto margins keep it centred), so a few icons never end
 * up spread across a wide screen with big empty gaps between them.
 */
export const floatingNavClass =
  "app-bottom-nav fixed z-40 mx-auto flex w-fit items-center gap-2 lg:hidden";

/** The capsule itself (a <ul> of tabs): 4rem tall, matching --mobile-bottom-nav-height. */
export const floatingCapsuleClass =
  "flex h-16 min-w-0 items-center gap-1 rounded-full bg-white/90 p-1.5 shadow-[0_18px_40px_-14px_rgb(0_53_107/0.42),0_4px_12px_-6px_rgb(15_23_42/0.12)] ring-1 ring-slate-900/6 backdrop-blur-xl supports-backdrop-filter:bg-white/80";

export const floatingTabClass = (isActive: boolean) =>
  cn(
    "relative flex h-13 min-w-12 items-center justify-center rounded-full px-3 outline-none transition-[color,padding,transform] duration-300 active:scale-[0.94] focus-visible:ring-2 focus-visible:ring-primary/40",
    isActive ? "px-3.5 text-white" : "text-slate-500 hover:text-slate-700",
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
      <Icon className="relative size-[1.375rem] shrink-0" strokeWidth={isActive ? 2.3 : 1.8} />
      <span
        className={cn(
          "relative overflow-hidden text-ellipsis whitespace-nowrap text-[0.8125rem] font-bold leading-none transition-[max-width,opacity,margin] duration-300",
          // Very narrow phones (< 352px): no room for a label, the filled pill alone marks the tab.
          isActive
            ? "ms-2 max-w-[6.5rem] opacity-100 max-[22rem]:ms-0 max-[22rem]:max-w-0 max-[22rem]:opacity-0"
            : "ms-0 max-w-0 opacity-0",
        )}
      >
        {label}
      </span>
    </>
  );
}
