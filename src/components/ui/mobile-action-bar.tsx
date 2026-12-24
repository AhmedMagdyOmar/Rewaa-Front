"use client";

import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { useHideMobileNav } from "@/lib/stores/mobile-nav-store";
import { useHideSupportWhatsApp } from "@/lib/support-whatsapp-visibility";
import * as React from "react";

/**
 * Detail screens with one main action (exam details, order, course before enrolling): on phones
 * and tablets the floating tab bar and the WhatsApp bubble step aside while the screen is up,
 * so the action bar is the only thing pinned at the bottom. Desktop is left alone.
 */
export function useMobileActionScreen(active = true) {
  const isMobile = useIsMobile();
  useHideMobileNav(active && isMobile);
  useHideSupportWhatsApp(active && isMobile);
}

interface MobileActionBarProps {
  children: React.ReactNode;
  className?: string;
  /** Leave the spacer out when the bar is declared inside a card; the page then adds
   *  <MobileActionBarSpacer /> at its end. */
  spacer?: boolean;
}

/** Keeps the end of a page clear of the pinned action bar (phones/tablets only). */
export function MobileActionBarSpacer() {
  return <div aria-hidden="true" className="h-24 lg:hidden" />;
}

/**
 * Bar pinned to the bottom of the screen on phones and tablets (hidden from lg up), holding the
 * screen's main action. A spacer keeps the end of the page clear of it. Pair it with
 * useMobileActionScreen so the tab bar is not stacked under it.
 */
export function MobileActionBar({ children, className, spacer = true }: MobileActionBarProps) {
  return (
    <>
      {spacer && <MobileActionBarSpacer />}
      <div
        data-bottom-bar="mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-card/95 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.875rem)] shadow-[0_-12px_30px_-18px_rgb(0_0_0/0.35)] backdrop-blur-md lg:hidden"
      >
        <div className={cn("mx-auto flex max-w-2xl items-center gap-3", className)}>{children}</div>
      </div>
    </>
  );
}
