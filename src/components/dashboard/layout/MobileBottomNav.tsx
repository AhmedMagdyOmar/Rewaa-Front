"use client";

import { navConfig } from "@/config/nav-config";
import { usePermissions } from "@/hooks/use-can";
import { Link, usePathname } from "@/i18n/routing";
import { useMobileNavHeightVar, useMobileNavStore } from "@/lib/stores/mobile-nav-store";
import { cn } from "@/lib/utils";
import type { UserProfile } from "@/types/auth";
import { LayoutGroup, motion } from "framer-motion";
import { LayoutGrid, type LucideIcon, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment, useState } from "react";
import { isNavItemActive, MobileMoreSheet } from "./MobileMoreSheet";
import { MobileQuickCreateSheet, useQuickCreateActions } from "./MobileQuickCreateSheet";

/** Primary destinations shown as tabs; everything else lives in the "More" sheet. */
const MAX_TABS = 4;
/** With a "+" button the bar reads: tab, tab, [+], tab, More. */
const CREATE_BUTTON_INDEX = 2;

const indicatorTransition = { type: "spring", stiffness: 520, damping: 40, mass: 0.8 } as const;

function TabContent({
  icon: Icon,
  label,
  isActive,
}: {
  icon: LucideIcon;
  label: string;
  isActive: boolean;
}) {
  return (
    <>
      {isActive && (
        <motion.span
          layoutId="mobile-bottom-nav-indicator"
          transition={indicatorTransition}
          className="absolute inset-0 rounded-[1.25rem] bg-primary/10"
          aria-hidden="true"
        />
      )}
      <Icon
        className={cn(
          "relative size-[1.375rem] transition-transform duration-200",
          isActive && "-translate-y-px",
        )}
        strokeWidth={isActive ? 2.3 : 1.8}
      />
      <span
        className={cn(
          "relative max-w-full truncate px-1 text-[0.6875rem] leading-none",
          isActive ? "font-semibold" : "font-medium",
        )}
      >
        {label}
      </span>
    </>
  );
}

const tabClass =
  "relative flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-[1.25rem] outline-none transition-[color,transform] duration-150 active:scale-[0.94] focus-visible:ring-2 focus-visible:ring-primary/40";

/**
 * App-style tab dock for the teacher/admin dashboard on phones and portrait tablets (< lg).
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

  // Staff with any create permission get a raised "+" in the middle of the bar.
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
  const activeHref = moreOpen || createOpen ? null : currentTab;
  const moreActive = moreOpen || (!createOpen && isMoreCurrent);

  const getNavLabel = (label: string) => {
    if (t.has(label)) return t(label);
    const key = label.toLowerCase();
    return t.has(key) ? t(key) : label;
  };

  // Centre position, or right after the tabs when there are fewer than three.
  const createIndex = hasCreate ? Math.min(CREATE_BUTTON_INDEX, tabs.length) : -1;
  const createButton = hasCreate ? (
    <li className="flex w-[4.25rem] shrink-0 items-start justify-center">
      <button
        type="button"
        onClick={() => setCreateOpen((open) => !open)}
        aria-expanded={createOpen}
        aria-haspopup="dialog"
        aria-label={t("quickCreate.title")}
        className="-mt-7 flex size-14 items-center justify-center rounded-full bg-linear-to-br from-primary to-primary-variant text-white shadow-[0_10px_24px_-6px_rgb(0_127_255/0.65)] ring-[5px] ring-white/95 outline-none transition-transform duration-150 active:scale-90 focus-visible:ring-primary/40"
      >
        <Plus
          className={cn("size-7 transition-transform duration-300", createOpen && "rotate-45")}
          strokeWidth={2.4}
        />
      </button>
    </li>
  ) : null;

  return (
    <>
      {!hidden && (
        <nav
          data-mobile-bottom-nav=""
          className="app-bottom-nav fixed inset-x-0 bottom-0 z-40 rounded-t-[1.5rem] border-t border-slate-900/5 bg-white/95 shadow-[0_-8px_30px_-12px_rgb(15_23_42/0.22)] backdrop-blur-xl supports-backdrop-filter:bg-white/85 lg:hidden"
        >
          <LayoutGroup id="mobile-bottom-nav">
            <ul className="mx-auto flex h-[4.25rem] max-w-lg items-stretch gap-0.5 px-1.5 py-1.5">
              {tabs.map((tab, index) => {
                const isActive = activeHref === tab.href;
                return (
                  <Fragment key={tab.href}>
                    {index === createIndex && createButton}
                    <li className="min-w-0 flex-1">
                      <Link
                        href={tab.href}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          tabClass,
                          isActive ? "text-primary" : "text-slate-500 hover:text-slate-700",
                        )}
                      >
                        <TabContent
                          icon={tab.icon}
                          label={getNavLabel(tab.mobileLabel ?? tab.label)}
                          isActive={isActive}
                        />
                      </Link>
                    </li>
                  </Fragment>
                );
              })}
              {createIndex === tabs.length && createButton}

              <li className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMoreOpen((open) => !open)}
                  aria-expanded={moreOpen}
                  aria-haspopup="dialog"
                  className={cn(
                    tabClass,
                    moreActive ? "text-primary" : "text-slate-500 hover:text-slate-700",
                  )}
                >
                  <TabContent icon={LayoutGrid} label={t("more")} isActive={moreActive} />
                </button>
              </li>
            </ul>
          </LayoutGroup>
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
