"use client";

import { navConfig } from "@/config/nav-config";
import { usePermissions } from "@/hooks/use-can";
import { Link, usePathname } from "@/i18n/routing";
import { useMobileNavHeightVar, useMobileNavStore } from "@/lib/stores/mobile-nav-store";
import { cn } from "@/lib/utils";
import type { UserProfile } from "@/types/auth";
import { LayoutGroup } from "framer-motion";
import { Menu, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  FloatingTabContent,
  floatingCapsuleClass,
  floatingNavClass,
  floatingTabClass,
  floatingTabItemClass,
} from "./FloatingTabBar";
import { isNavItemActive, MobileMoreSheet } from "./MobileMoreSheet";
import { MobileQuickCreateSheet, useQuickCreateActions } from "./MobileQuickCreateSheet";

/** Primary destinations shown as tabs; everything else lives in the "More" sheet. */
const MAX_TABS = 4;

/**
 * Floating capsule tab bar for the teacher/admin dashboard on phones and portrait tablets (< lg).
 * Hidden on desktop, where the sidebar and top navbar stay exactly as they are. While visible it
 * sets data-mobile-nav="teacher" on <html>, which drives --mobile-bottom-nav-height.
 */
export function MobileBottomNav({
  initialProfileData,
}: {
  initialProfileData?: UserProfile | null;
}) {
  const config = navConfig;
  const hidden = useMobileNavStore((s) => s.hideRequests > 0);
  useMobileNavHeightVar("teacher", !hidden);
  const { canAny } = usePermissions();
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const t = useTranslations("nav");

  // Staff with any create permission get a round "+" floating beside the capsule.
  const allowedCreateActions = useQuickCreateActions();
  const createActions = allowedCreateActions;
  const hasCreate = createActions.length > 0;

  const visibleItems = config.sidebarNav.filter(
    (item) => !item.permissions || canAny(item.permissions),
  );
  const tabs = visibleItems
    .filter((item) => !item.isExternal)
    .slice(0, hasCreate ? MAX_TABS - 1 : MAX_TABS);
  const moreItems = visibleItems.filter((item) => !tabs.includes(item));

  const homeHref = config.primaryLink.href;
  // Longest-prefix match keeps the tab highlighted on nested pages
  // (e.g. a course details page keeps "My courses" active).
  const currentTab = tabs.reduce<string | null>((best, tab) => {
    const matches =
      tab.href === homeHref ? pathname === tab.href : isNavItemActive(pathname, tab.href);
    return matches && (!best || tab.href.length > best.length) ? tab.href : best;
  }, null);
  // Pages reached from the "More" sheet (wallet, orders…) light up the More tab.
  const isMoreCurrent =
    !currentTab &&
    moreItems.some((item) => !item.isExternal && isNavItemActive(pathname, item.href));
  // Opening the More or "+" sheet does not move the highlight: the pill sliding over and the
  // labels swapping resized (and so re-centred) the whole bar behind the opening sheet.
  const activeHref = currentTab;
  const moreActive = isMoreCurrent;
  const hasActive = activeHref !== null || moreActive;

  const getNavLabel = (label: string) => {
    if (t.has(label)) return t(label);
    const key = label.toLowerCase();
    return t.has(key) ? t(key) : label;
  };

  const createButton = hasCreate ? (
    <button
      type="button"
      onClick={() => setCreateOpen((open) => !open)}
      aria-expanded={createOpen}
      aria-haspopup="dialog"
      aria-label={t("quickCreate.title")}
      className="flex size-16 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary to-primary-variant text-white shadow-[0_18px_36px_-12px_rgb(0_127_255/0.75)] outline-none ring-1 ring-white/30 transition-transform duration-150 active:scale-90 focus-visible:ring-4 focus-visible:ring-primary/40"
    >
      <Plus
        className={cn("size-7 transition-transform duration-300", createOpen && "rotate-45")}
        strokeWidth={2.4}
      />
    </button>
  ) : null;

  return (
    <>
      {!hidden && (
        <nav data-mobile-bottom-nav="" className={floatingNavClass}>
          <LayoutGroup id="mobile-bottom-nav">
            <ul className={floatingCapsuleClass}>
              {tabs.map((tab) => {
                const isActive = activeHref === tab.href;
                return (
                  <li key={tab.href} className={floatingTabItemClass(isActive, hasActive)}>
                    <Link
                      href={tab.href}
                      aria-current={isActive ? "page" : undefined}
                      className={floatingTabClass(isActive)}
                    >
                      <FloatingTabContent
                        icon={tab.mobileIcon ?? tab.icon}
                        label={getNavLabel(tab.mobileLabel ?? tab.label)}
                        isActive={isActive}
                        indicatorId="mobile-bottom-nav-indicator"
                      />
                    </Link>
                  </li>
                );
              })}

              <li className={floatingTabItemClass(moreActive, hasActive)}>
                <button
                  type="button"
                  onClick={() => setMoreOpen((open) => !open)}
                  aria-expanded={moreOpen}
                  aria-haspopup="dialog"
                  className={floatingTabClass(moreActive)}
                >
                  <FloatingTabContent
                    icon={Menu}
                    label={t("more")}
                    isActive={moreActive}
                    indicatorId="mobile-bottom-nav-indicator"
                  />
                </button>
              </li>
            </ul>
          </LayoutGroup>
          {createButton}
        </nav>
      )}

      <MobileMoreSheet
        open={moreOpen && !hidden}
        onOpenChange={setMoreOpen}
        items={moreItems}
        initialProfileData={initialProfileData}
      />

      {hasCreate && (
        <MobileQuickCreateSheet
          open={createOpen && !hidden}
          onOpenChange={setCreateOpen}
          actions={createActions}
        />
      )}
    </>
  );
}
