"use client";

import { Logo } from "@/components/landing/layout/logo";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { Separator } from "@/components/ui/separator";
import { navConfig } from "@/config/nav-config";
import { AUTHORITIES } from "@/lib/permissions";
import { usePermissions } from "@/hooks/use-can";
import {
  useProviderProfile,
  useProviderLogout,
  useStudentProfile,
  useStudentLogout,
} from "@/hooks/use-auth-queries";
import { useAuthStore } from "@/lib/stores/auth-store";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import { UserProfile } from "@/types/auth";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { NavbarLinks } from "./NavbarLinks";
import { NotificationsPopover } from "./NotificationsPopover";
import { ProfileDropdown } from "./ProfileDropdown";

export interface NavLinkItem {
  label: string;
  href: string;
  isExternal?: boolean;
  /** Visible when the user holds ANY of these authorities (same rule as the sidebar). */
  permissions?: readonly string[];
}

interface DashboardNavbarProps {
  variant?: "light" | "dark" | "student";
  links?: NavLinkItem[];
  initialProfileData?: UserProfile | null;
  primaryHref?: string;
  centerContent?: React.ReactNode;
}

const DEFAULT_LINKS: NavLinkItem[] = [
  { label: "courses", href: "/dashboard/courses", permissions: [AUTHORITIES.course.read] },
  { label: "lessons", href: "/dashboard/lessons", permissions: [AUTHORITIES.course.read] },
  { label: "exams", href: "/dashboard/exams", permissions: [AUTHORITIES.exam.read] },
  { label: "questions", href: "/dashboard/questions", permissions: [AUTHORITIES.question.read] },
  { label: "students", href: "/dashboard/students", permissions: [AUTHORITIES.student.read] },
];

export function DashboardNavbar({
  variant = "light",
  links = DEFAULT_LINKS,
  initialProfileData,
  primaryHref = navConfig.primaryLink.href,
  centerContent,
}: DashboardNavbarProps = {}) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const router = useRouter();
  const { canAny } = usePermissions();
  const visibleLinks = links.filter((l) => !l.permissions || canAny(l.permissions));

  // Phones/tablets: the header blends into the page and only lifts once content scrolls under it.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isStudent = variant === "student";

  const providerProfileQuery = useProviderProfile({ enabled: !isStudent });
  const studentProfileQuery = useStudentProfile({ enabled: isStudent });
  const { mutate: providerLogout, isPending: isProviderLogoutPending } = useProviderLogout();
  const { mutate: studentLogout, isPending: isStudentLogoutPending } = useStudentLogout();

  const profileQuery = isStudent ? studentProfileQuery : providerProfileQuery;
  const isPending = isStudent ? isStudentLogoutPending : isProviderLogoutPending;

  // Zustand store supplements data before first query resolves
  const storeUser = useAuthStore((s) => s.user);
  const rawQueryUser = profileQuery.data;
  const queryUser =
    (rawQueryUser as { student?: UserProfile; user?: UserProfile; data?: UserProfile })?.student ??
    (rawQueryUser as { student?: UserProfile; user?: UserProfile; data?: UserProfile })?.user ??
    (rawQueryUser as { student?: UserProfile; user?: UserProfile; data?: UserProfile })?.data ??
    (rawQueryUser as UserProfile | undefined);

  const resolvedFullName = queryUser?.full_name ?? storeUser?.full_name ?? "";

  const resolvedRole =
    queryUser?.role ??
    queryUser?.user_type ??
    storeUser?.user_type ??
    (isStudent ? "student" : "provider");

  const user: UserProfile | null =
    queryUser != null
      ? {
          ...queryUser,
          avatar_url: queryUser.avatar_url ?? queryUser.flag ?? storeUser?.avatar_url ?? null,
          user_type: queryUser.user_type ?? storeUser?.user_type ?? null,
          role: resolvedRole,
        }
      : storeUser
        ? {
            id: storeUser.id,
            email: storeUser.email,
            firstName: resolvedFullName.split(" ")[0] ?? "",
            lastName: resolvedFullName.split(" ").slice(1).join(" ") ?? "",
            full_name: storeUser.full_name,
            avatar_url: storeUser.avatar_url ?? storeUser.avatarUrl ?? null,
            user_type: storeUser.user_type ?? null,
            role: resolvedRole,
            isVerified: true,
          }
        : initialProfileData
          ? {
              ...initialProfileData,
              user_type: initialProfileData.user_type ?? null,
              role: initialProfileData.role ?? resolvedRole,
            }
          : null;

  const handleLogout = () => {
    if (isStudent) {
      studentLogout(undefined, {
        onSuccess: () => {
          router.push("/auth/login");
          router.refresh();
        },
      });
    } else {
      providerLogout(undefined, {
        onSuccess: () => {
          router.push("/auth/login");
          router.refresh();
        },
      });
    }
  };

  const getNavLabel = (label: string) => {
    if (t.has(label)) return t(label);
    const key = label.toLowerCase();
    return t.has(key) ? t(key) : label;
  };

  return (
    <header
      data-scrolled={scrolled ? "true" : undefined}
      className="app-header sticky top-0 z-50 w-full border-b bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-backdrop-filter:bg-white/80"
    >
      <div className="container mx-auto flex h-14 items-center justify-between px-4 md:px-8 lg:h-16">
        {/* Brand Logo & Main Nav Links */}
        {/* Grows only on desktop, where it holds the links; on phones/tablets the search stays centred. */}
        <div className="flex items-center gap-4 md:gap-8 lg:flex-1">
          <Link
            href={primaryHref}
            className="flex items-center text-primary hover:text-primary/90 transition-colors"
          >
            <Logo />
          </Link>
          <Separator className="max-lg:hidden h-8 my-auto" orientation="vertical" />

          {/* Navigation Links (desktop only: phones/tablets use the bottom tab bar).
              Links that do not fit move into a "More" menu instead of running into the search. */}
          {visibleLinks.length > 0 && (
            <NavbarLinks links={visibleLinks} pathname={pathname} getLabel={getNavLabel} />
          )}
        </div>

        {/* Center Content (e.g., Search Bar) */}
        {/* On phones it stretches to fill the space between the logo and the icons. */}
        {centerContent && (
          <div className="app-header-actions mx-2 flex min-w-0 items-center max-sm:mx-2.5 max-sm:flex-1">
            {centerContent}
          </div>
        )}

        {/* User Actions & Controls */}
        <div className="app-header-actions flex shrink-0 items-center gap-1.5 sm:gap-2 md:gap-4">
          <NotificationsPopover role={isStudent ? "student" : "provider"} />
          <LanguageSwitcher variant={variant === "student" ? "light" : variant} />
          <Separator className="max-lg:hidden h-8 my-auto" orientation="vertical" />

          {/* Profile Dropdown (Desktop: on phones/tablets it lives in the "More" sheet) */}
          {user && (
            <div className="hidden lg:block">
              <ProfileDropdown
                user={user}
                handleLogout={handleLogout}
                isPending={isPending}
                expanded={true}
                showRole={true}
                variant={variant === "student" ? "light" : variant}
              />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
