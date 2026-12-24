import type { NavItem } from "@/config/nav-config";
import { GraduationCap, Settings, UserRound, type LucideIcon } from "lucide-react";

/**
 * The nav item for the current page: the one with the longest link that the address starts with,
 * so sub-pages keep their section lit (a course's page keeps "Courses" lit).
 */
export function getActiveNavItem<T extends Pick<NavItem, "href" | "isExternal">>(
  items: readonly T[],
  pathname: string,
): T | null {
  return items.reduce<T | null>((best, item) => {
    if (item.isExternal) return best;
    if (pathname !== item.href && !pathname.startsWith(`${item.href}/`)) return best;
    return !best || item.href.length > best.href.length ? item : best;
  }, null);
}

export interface PageCrumb {
  /** Translation key under "nav". */
  label: string;
  icon: LucideIcon;
}

/** Pages reached from the account menu or a card rather than the sidebar. */
const EXTRA_PAGES: (PageCrumb & { href: string })[] = [
  { href: "/dashboard/profile", label: "profile", icon: UserRound },
  { href: "/dashboard/settings", label: "settings", icon: Settings },
  { href: "/student-dashboard/profile", label: "profile", icon: UserRound },
  { href: "/student-dashboard/teachers", label: "teachers", icon: GraduationCap },
];

/**
 * The section the current page belongs to, for the desktop top bar. A sub-page that only matches
 * the dashboard root (e.g. a page with no sidebar entry) gets no crumb rather than a wrong one.
 */
export function getPageCrumb(
  items: readonly NavItem[],
  pathname: string,
  rootHref: string,
): PageCrumb | null {
  const extra = getActiveNavItem(EXTRA_PAGES, pathname);
  if (extra) return extra;
  const item = getActiveNavItem(items, pathname);
  if (!item || (item.href === rootHref && pathname !== rootHref)) return null;
  return { label: item.label, icon: item.icon };
}
