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
import { cn } from "@/lib/utils";
import { UserProfile } from "@/types/auth";
import { useTranslations } from "next-intl";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSidebar } from "@/components/ui/sidebar";
import { NotificationsPopover } from "./NotificationsPopover";
import { ProfileDropdown } from "./ProfileDropdown";

export interface NavLinkItem {
  label: string;
  href: string;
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
  const { toggleSidebar } = useSidebar();
  const { canAny } = usePermissions();
  const visibleLinks = links.filter((l) => !l.permissions || canAny(l.permissions));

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
    <header className="sticky top-0 z-50 w-full border-b bg-white/95 backdrop-blur supports-backdrop-filter:bg-white/80">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-8">
        {/* Brand Logo & Main Nav Links */}
        <div className="flex items-center gap-4 md:gap-8">
          <Link
            href={primaryHref}
            className="flex items-center text-primary hover:text-primary/90 transition-colors"
          >
            <Logo />
          </Link>
          <Separator className="max-md:hidden h-8 my-auto" orientation="vertical" />

          {/* Navigation Links */}
          {visibleLinks.length > 0 && (
            <nav className="hidden md:flex items-center gap-1 md:gap-2 h-16">
              {visibleLinks.map((link) => {
                const isExternal =
                  (link as { isExternal?: boolean }).isExternal || link.href.startsWith("http");
                const isActive = pathname === link.href;
                const linkClass = cn(
                  "relative flex items-center h-full px-3 text-sm font-medium transition-colors border-b-2 hover:border-primary hover:text-primary",
                  isActive
                    ? "border-primary text-primary font-semibold"
                    : "border-transparent text-muted-foreground",
                );

                if (isExternal) {
                  return (
                    <a
                      key={link.href}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={linkClass}
                    >
                      {getNavLabel(link.label)}
                    </a>
                  );
                }

                return (
                  <Link key={link.href} href={link.href} className={linkClass}>
                    {getNavLabel(link.label)}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        {/* Center Content (e.g., Search Bar) */}
        {centerContent && <div className="flex items-center mx-2">{centerContent}</div>}

        {/* User Actions & Controls */}
        <div className="flex items-center gap-2 md:gap-4">
          <NotificationsPopover role={isStudent ? "student" : "provider"} />
          <LanguageSwitcher variant={variant === "student" ? "light" : variant} />
          <Separator className="max-md:hidden h-8 my-auto" orientation="vertical" />

          {/* Profile Dropdown (Desktop) */}
          {user && (
            <div className="hidden md:block">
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

          {/* Mobile Hamburger Menu (opens sidebar). Hidden for students: phones use the bottom nav. */}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            className={cn("md:hidden hover:bg-muted text-foreground", isStudent && "hidden")}
            aria-label="Toggle Sidebar"
          >
            <Menu className="size-5" />
          </Button>
        </div>
      </div>
    </header>
  );
}
