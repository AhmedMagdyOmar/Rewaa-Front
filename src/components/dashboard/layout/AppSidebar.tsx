"use client";
import { Logo, LogoIcon } from "@/components/landing/layout/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  useProviderProfile,
  useProviderLogout,
  useStudentProfile,
  useStudentLogout,
} from "@/hooks/use-auth-queries";
import { usePermissions } from "@/hooks/use-can";
import { useAuthStore } from "@/lib/stores/auth-store";
import { UserProfile } from "@/types/auth";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfileDropdown } from "./ProfileDropdown";
import { navConfig, studentNavConfig } from "@/config/nav-config";
import { cn } from "@/lib/utils";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, PanelLeftIcon } from "lucide-react";
import { getActiveNavItem } from "./active-nav";

export function AppSidebar({
  initialProfileData,
  side: sideProp,
  variant = "admin",
}: {
  initialProfileData?: UserProfile | null;
  side?: "left" | "right";
  variant?: "admin" | "student";
}) {
  const currentNavConfig = variant === "student" ? studentNavConfig : navConfig;
  const { canAny } = usePermissions();
  const navItems = currentNavConfig.sidebarNav.filter(
    (item) => !item.permissions || canAny(item.permissions),
  );
  const primaryLink = currentNavConfig.primaryLink;
  const locale = useLocale();
  const side = sideProp ?? (locale === "ar" ? "right" : "left");
  const t = useTranslations("nav");

  // Role-aware profile & logout hooks
  const isStudent = variant === "student";

  const providerProfileQuery = useProviderProfile({ enabled: !isStudent });
  const studentProfileQuery = useStudentProfile({ enabled: isStudent });
  const { mutate: providerLogout, isPending: isProviderLogoutPending } = useProviderLogout();
  const { mutate: studentLogout, isPending: isStudentLogoutPending } = useStudentLogout();

  const profileQuery = isStudent ? studentProfileQuery : providerProfileQuery;
  const isLoading = profileQuery.status === "pending";
  const isPending = isStudent ? isStudentLogoutPending : isProviderLogoutPending;

  const router = useRouter();
  const pathname = usePathname();
  const { state, isMobile, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed" && !isMobile;

  // Zustand store user for immediate display on mount/rehydration
  const storeUser = useAuthStore((s) => s.user);

  // Normalise profile data from query or fall back to Zustand store
  const rawQueryUser = profileQuery.data;
  const queryUser =
    (rawQueryUser as { student?: UserProfile; user?: UserProfile; data?: UserProfile })?.student ??
    (rawQueryUser as { student?: UserProfile; user?: UserProfile; data?: UserProfile })?.user ??
    (rawQueryUser as { student?: UserProfile; user?: UserProfile; data?: UserProfile })?.data ??
    (rawQueryUser as UserProfile | undefined);

  const resolvedFullName = queryUser?.full_name ?? storeUser?.full_name ?? "";

  // Build user profile shape for ProfileDropdown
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

  // Helper to translate nav item label
  const getNavLabel = (label: string) => {
    if (t.has(label)) return t(label);
    const key = label.toLowerCase();
    return t.has(key) ? t(key) : label;
  };

  // The current page lights its item, sub-pages included (see getActiveNavItem).
  const activeHref = getActiveNavItem(navItems, pathname)?.href ?? null;

  // Sections in the order they first appear; the support link becomes a card at the bottom.
  const supportItem = navItems.find((item) => item.group === "support");
  const sections = navItems
    .filter((item) => item.group !== "support")
    .reduce<{ group?: string; items: typeof navItems }[]>((acc, item) => {
      const section = acc.find((s) => s.group === item.group);
      if (section) section.items.push(item);
      else acc.push({ group: item.group, items: [item] });
      return acc;
    }, []);

  const renderItem = (item: (typeof navItems)[number]) => {
    const translatedLabel = getNavLabel(item.label);
    const isActive = item.href === activeHref;
    const content = (
      <>
        <item.icon
          className={cn("size-[1.125rem]! shrink-0", isActive ? "text-sky-300" : "opacity-90")}
        />
        <span className="truncate group-data-[collapsible=icon]:hidden">{translatedLabel}</span>
      </>
    );
    return (
      // Folded: centred under the logo and in line with the account button.
      <SidebarMenuItem
        key={item.href}
        className="group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center"
      >
        <SidebarMenuButton
          asChild
          tooltip={translatedLabel}
          isActive={isActive}
          className={cn(
            "relative h-10 gap-3 rounded-lg px-3 text-[0.875rem] font-medium transition-colors group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0!",
            isActive
              ? "bg-white/[0.12]! font-semibold text-white! before:absolute before:inset-y-2 before:start-0 before:w-[3px] before:rounded-full before:bg-sky-300"
              : "text-white/65 hover:bg-white/[0.06]! hover:text-white!",
          )}
        >
          {item.isExternal ? (
            <a href={item.href} target="_blank" rel="noopener noreferrer">
              {content}
            </a>
          ) : (
            <Link href={item.href}>{content}</Link>
          )}
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar
      collapsible="icon"
      side={side}
      // Desktop: the sidebar is the app's frame (the page sits on it as a rounded panel), so no edge line.
      className="group-data-[side=left]:border-r-0 group-data-[side=right]:border-l-0"
    >
      {/* Same height as the top bar (its 0.5rem frame gap + 4rem bar), so both line up. */}
      <SidebarHeader className="h-18 flex-row items-center justify-center px-4 pt-2 pb-0 group-data-[collapsible=icon]:px-2">
        <button
          onClick={toggleSidebar}
          title={t("expandSidebar")}
          className="hidden group-data-[collapsible=icon]:flex group/logo-trigger size-11 shrink-0 aspect-square p-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/15 transition-colors duration-200"
        >
          <div className="group-hover/logo-trigger:hidden flex items-center justify-center">
            <Logo
              logoSvg={<LogoIcon width={30} height={30} variant="white" />}
              width={30}
              height={30}
            />
          </div>
          <PanelLeftIcon className="hidden group-hover/logo-trigger:inline-flex size-5 rtl:rotate-180 text-white" />
        </button>
        <div className="flex w-full items-center justify-between group-data-[collapsible=icon]:hidden">
          <Link href={primaryLink.href} className="flex items-center rounded-lg ps-1 text-white">
            <Logo
              logoSvg={<LogoIcon width={44} height={44} variant="white" />}
              width={44}
              height={44}
            />
          </Link>
          <SidebarTrigger className="size-8 rounded-lg text-white/60 hover:bg-white/10 hover:text-white [&_svg]:size-[1.125rem]" />
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-0 px-3 py-3 group-data-[collapsible=icon]:px-2">
        {sections.map((section, index) => (
          <SidebarGroup key={section.group ?? "top"} className={cn("p-0", index > 0 && "mt-5")}>
            {section.group && (
              <>
                <p className="mb-1.5 px-3 text-[0.6875rem] font-semibold tracking-wide text-white/40 uppercase group-data-[collapsible=icon]:hidden">
                  {t(`groups.${section.group}`)}
                </p>
                <div className="mx-auto mb-2 hidden h-px w-6 bg-white/10 group-data-[collapsible=icon]:block" />
              </>
            )}
            <SidebarMenu className="gap-0.5">{section.items.map(renderItem)}</SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="gap-3 p-3 group-data-[collapsible=icon]:px-2">
        {/* Support: a card while the sidebar is open, a plain icon when it is folded. */}
        {supportItem && (
          <>
            <a
              href={supportItem.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-xl bg-white/[0.06] p-3 ring-1 ring-white/10 transition-colors hover:bg-white/10 group-data-[collapsible=icon]:hidden"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300">
                <supportItem.icon className="size-[1.125rem]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-white">
                  {getNavLabel(supportItem.label)}
                </span>
                <span className="block truncate text-xs text-white/55">{t("supportHint")}</span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-white/40 rtl:-scale-x-100" />
            </a>
            <SidebarMenu className="hidden group-data-[collapsible=icon]:flex">
              {renderItem(supportItem)}
            </SidebarMenu>
          </>
        )}

        {/* The account: one place on desktop (the top bar does not repeat it). */}
        <SidebarMenu>
          <SidebarMenuItem>
            {/* Placeholder while the account loads (never raw loading/error text). */}
            {!user && isLoading && (
              <Skeleton className="h-14 w-full rounded-xl bg-white/10 group-data-[collapsible=icon]:size-11" />
            )}
            {user && (
              <ProfileDropdown
                user={user}
                handleLogout={handleLogout}
                isPending={isPending}
                expanded={!isCollapsed}
              />
            )}
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
