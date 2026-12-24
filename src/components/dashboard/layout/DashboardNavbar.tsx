"use client";

import { Logo } from "@/components/landing/layout/logo";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { navConfig, studentNavConfig } from "@/config/nav-config";
import { Link, usePathname } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { NotificationsPopover } from "./NotificationsPopover";
import { QuickCreateMenu } from "./QuickCreateMenu";
import { getPageCrumb } from "./active-nav";

interface DashboardNavbarProps {
  variant?: "light" | "dark" | "student";
  primaryHref?: string;
  centerContent?: React.ReactNode;
}

/**
 * Top bar of both dashboards.
 *
 * Phones/tablets: logo, search (student) and quick actions; pages and the account live in the
 * bottom tab bar and its "More" sheet.
 * Desktop: the sidebar already shows the logo, every page and the account, so the bar holds the
 * current section, the search (middle) and the quick actions (end). It is the top of the page
 * panel that sits on the sidebar's colour.
 */
export function DashboardNavbar({
  variant = "light",
  primaryHref = navConfig.primaryLink.href,
  centerContent,
}: DashboardNavbarProps = {}) {
  // Phones/tablets: the header blends into the page and only lifts once content scrolls under it.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isStudent = variant === "student";

  // Desktop: the bar opens with the section the page belongs to (the sidebar's lit item).
  const t = useTranslations("nav");
  const pathname = usePathname();
  const config = isStudent ? studentNavConfig : navConfig;
  const crumb = getPageCrumb(config.sidebarNav, pathname, config.primaryLink.href);
  const crumbLabel = crumb
    ? t.has(crumb.label)
      ? t(crumb.label)
      : t.has(crumb.label.toLowerCase())
        ? t(crumb.label.toLowerCase())
        : crumb.label
    : null;

  return (
    <header
      data-scrolled={scrolled ? "true" : undefined}
      // Desktop: the bar is the top of the page panel, set on the sidebar's colour like a frame.
      className="app-header sticky top-0 z-50 w-full border-b bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-backdrop-filter:bg-card/80 lg:border-b-0 lg:bg-sidebar! lg:pt-2 lg:backdrop-blur-none"
    >
      <div className="container mx-auto flex h-14 items-center justify-between px-4 sm:h-16 md:px-8 lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-6 lg:rounded-t-2xl lg:border-b lg:border-border/70 lg:bg-card lg:px-6 dark:lg:border-x dark:lg:border-t dark:lg:border-white/[0.07]">
        {/* Brand logo (phones/tablets; on desktop it heads the sidebar). */}
        <div className="flex items-center gap-4 md:gap-8 lg:hidden">
          <Link
            href={primaryHref}
            className="flex items-center text-primary hover:text-primary/90 transition-colors"
          >
            <Logo />
          </Link>
        </div>

        {/* Desktop: where you are. */}
        <div className="hidden min-w-0 items-center gap-2.5 lg:flex">
          {crumb && (
            <>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <crumb.icon className="size-[1.125rem]" />
              </span>
              <span className="truncate text-[0.9375rem] font-bold text-foreground">
                {crumbLabel}
              </span>
            </>
          )}
        </div>

        {/* Center Content (e.g., Search Bar) */}
        {/* On phones and tablets it stretches to fill the space between the logo and the icons
            (centred there on tablets); on desktop it sits in the middle of the bar. */}
        {centerContent && (
          <div className="app-header-actions mx-2 flex min-w-0 items-center max-sm:mx-2.5 max-sm:flex-1 sm:max-lg:mx-6 sm:max-lg:flex-1 sm:max-lg:justify-center lg:mx-0">
            {centerContent}
          </div>
        )}

        {/* Quick actions, always at the end of the bar. */}
        <div className="app-header-actions flex shrink-0 items-center gap-1.5 sm:gap-2 md:gap-4 lg:col-start-3 lg:justify-self-end lg:gap-2.5">
          {/* Teacher dashboard, desktop: "Create new" (phones use the "+" tab). */}
          {!isStudent && (
            <div className="hidden lg:flex">
              <QuickCreateMenu />
            </div>
          )}
          <NotificationsPopover role={isStudent ? "student" : "provider"} />
          <LanguageSwitcher
            variant={isStudent ? "light" : variant}
            className="lg:h-10 lg:border lg:border-border/70 lg:bg-card"
          />
        </div>
      </div>
    </header>
  );
}
