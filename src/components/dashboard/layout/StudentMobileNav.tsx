"use client";

import { StudentRedeemCodeDialog } from "@/components/dashboard/student/courses/StudentRedeemCodeDialog";
import { Link, usePathname } from "@/i18n/routing";
import { useMobileNavStore } from "@/lib/stores/mobile-nav-store";
import { cn } from "@/lib/utils";
import { BookOpen, Compass, FileQuestion, LayoutDashboard, Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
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
 * App-style bottom tab bar for the student dashboard on phones (hidden from md up).
 * Hidden while a live exam attempt is on screen (see useHideMobileNav). While visible it sets
 * data-student-mobile-nav on <html>, which drives the --mobile-bottom-nav-height CSS variable.
 */
export function StudentMobileNav() {
  const t = useTranslations("mobileNav");
  const pathname = usePathname();
  const hidden = useMobileNavStore((s) => s.hideRequests > 0);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [redeemOpen, setRedeemOpen] = React.useState(false);

  React.useEffect(() => {
    if (hidden) return;
    const root = document.documentElement;
    root.setAttribute("data-student-mobile-nav", "");
    return () => root.removeAttribute("data-student-mobile-nav");
  }, [hidden]);

  // Close the sheet whenever the route changes.
  const [lastPathname, setLastPathname] = React.useState(pathname);
  if (lastPathname !== pathname) {
    setLastPathname(pathname);
    setMoreOpen(false);
  }

  const active = moreOpen ? "more" : getActiveTab(pathname);

  const tabs: Array<{
    key: TabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    href?: string;
  }> = [
    { key: "home", label: t("home"), icon: LayoutDashboard, href: BASE },
    { key: "courses", label: t("courses"), icon: BookOpen, href: `${BASE}/courses` },
    { key: "explore", label: t("explore"), icon: Compass, href: `${BASE}/courses/explore` },
    { key: "exams", label: t("exams"), icon: FileQuestion, href: `${BASE}/exams` },
    { key: "more", label: t("more"), icon: Menu },
  ];

  return (
    <>
      {!hidden && (
        <nav
          aria-label={t("label")}
          className="fixed inset-x-0 bottom-0 z-40 rounded-t-3xl border-t border-border/60 bg-white/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-12px_rgba(0,53,107,0.25)] backdrop-blur-xl md:hidden"
        >
          <ul className="flex h-18 items-center justify-between gap-1 px-2">
            {tabs.map(({ key, label, icon: Icon, href }) => {
              const isActive = active === key;
              const cls = cn(
                "flex h-14 w-full flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-semibold transition-colors",
                isActive ? "bg-primary/10 text-primary" : "text-muted-foreground",
              );
              const inner = (
                <>
                  <Icon className="size-5.5" />
                  <span className="max-w-full truncate px-1 leading-none">{label}</span>
                </>
              );
              return (
                <li key={key} className="min-w-0 flex-1">
                  {href ? (
                    <Link href={href} className={cls} aria-current={isActive ? "page" : undefined}>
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
