"use client";

import { StudentRedeemCodeDialog } from "@/components/dashboard/student/courses/StudentRedeemCodeDialog";
import { Link, usePathname } from "@/i18n/routing";
import { useMobileNavHeightVar, useMobileNavStore } from "@/lib/stores/mobile-nav-store";
import { LayoutGroup } from "framer-motion";
import { BookOpen, Compass, FileQuestion, House, Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import {
  FloatingTabContent,
  floatingCapsuleClass,
  floatingNavClass,
  floatingTabClass,
  floatingTabItemClass,
} from "./FloatingTabBar";
import { StudentMoreSheet } from "./StudentMoreSheet";

const BASE = "/student-dashboard";
const MORE_PREFIXES = [`${BASE}/wallet`, `${BASE}/orders`, `${BASE}/profile`, `${BASE}/billing`];

type TabKey = "home" | "courses" | "explore" | "exams" | "more";

const isUnder = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

function getActiveTab(pathname: string): TabKey | null {
  if (pathname === BASE) return "home";
  if (isUnder(pathname, `${BASE}/courses/explore`)) return "explore";
  if (isUnder(pathname, `${BASE}/courses`)) return "courses";
  if (isUnder(pathname, `${BASE}/exams`)) return "exams";
  if (MORE_PREFIXES.some((p) => isUnder(pathname, p))) return "more";
  return null;
}

/**
 * Floating capsule tab bar for the student dashboard on phones and tablets (hidden from lg up).
 * Hidden while a live exam attempt is on screen (see useHideMobileNav). While visible it sets
 * data-mobile-nav="student" on <html>, which drives the --mobile-bottom-nav-height CSS variable.
 */
export function StudentMobileNav() {
  const t = useTranslations("mobileNav");
  const pathname = usePathname();
  const hidden = useMobileNavStore((s) => s.hideRequests > 0);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [redeemOpen, setRedeemOpen] = React.useState(false);

  useMobileNavHeightVar("student", !hidden);

  // Close the sheet whenever the route changes.
  const [lastPathname, setLastPathname] = React.useState(pathname);
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setMoreOpen(false);
  }

  // Opening the More sheet does not move the highlight: the pill sliding over and the labels
  // swapping resized (and so re-centred) the whole bar behind the opening sheet.
  const active = getActiveTab(pathname);

  const tabs: Array<{
    key: TabKey;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    href?: string;
  }> = [
    { key: "home", label: t("home"), icon: House, href: BASE },
    { key: "courses", label: t("courses"), icon: BookOpen, href: `${BASE}/courses` },
    { key: "explore", label: t("explore"), icon: Compass, href: `${BASE}/courses/explore` },
    { key: "exams", label: t("exams"), icon: FileQuestion, href: `${BASE}/exams` },
    { key: "more", label: t("more"), icon: Menu },
  ];

  return (
    <>
      {!hidden && (
        <nav aria-label={t("label")} className={floatingNavClass}>
          <LayoutGroup id="student-bottom-nav">
            <ul className={floatingCapsuleClass}>
              {tabs.map(({ key, label, icon, href }) => {
                const isActive = active === key;
                const cls = floatingTabClass(isActive);
                const inner = (
                  <FloatingTabContent
                    icon={icon}
                    label={label}
                    isActive={isActive}
                    indicatorId="student-bottom-nav-indicator"
                  />
                );
                return (
                  <li key={key} className={floatingTabItemClass(isActive, active !== null)}>
                    {href ? (
                      <Link
                        href={href}
                        className={cls}
                        aria-current={isActive ? "page" : undefined}
                      >
                        {inner}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className={cls}
                        aria-haspopup="dialog"
                        aria-expanded={moreOpen}
                        onClick={() => setMoreOpen(true)}
                      >
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </LayoutGroup>
        </nav>
      )}

      <StudentMoreSheet
        open={moreOpen && !hidden}
        onOpenChange={setMoreOpen}
        onActivateCode={() => {
          setMoreOpen(false);
          setRedeemOpen(true);
        }}
      />
      <StudentRedeemCodeDialog open={redeemOpen} onOpenChange={setRedeemOpen} />
    </>
  );
}
