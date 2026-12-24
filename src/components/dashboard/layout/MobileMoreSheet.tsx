"use client";

import { InstallAppTile } from "@/components/pwa/InstallAppTile";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { NavItem } from "@/config/nav-config";
import { useProviderLogout, useProviderProfile } from "@/hooks/use-auth-queries";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import { useAuthStore } from "@/lib/stores/auth-store";
import { cn, formatEgyptianPhone } from "@/lib/utils";
import type { UserProfile } from "@/types/auth";
import { ChevronRight, Globe, Loader2, LogOut, SunMoon, User } from "lucide-react";
import { ThemeModeControl } from "@/components/layout/ThemeSwitcher";
import { useLocale, useTranslations } from "next-intl";
import { LogoutConfirmSheet } from "./LogoutConfirmSheet";
import Image from "next/image";
import { useState } from "react";
import { canOptimizeImage } from "@/lib/image-optimization";

type ProfilePayload = { student?: UserProfile; user?: UserProfile; data?: UserProfile };

function unwrapProfile(data: unknown): UserProfile | undefined {
  const payload = data as ProfilePayload | undefined;
  return payload?.student ?? payload?.user ?? payload?.data ?? (data as UserProfile | undefined);
}

export function isNavItemActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface MobileMoreSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Destinations that are not already bottom tabs. */
  items: NavItem[];
  initialProfileData?: UserProfile | null;
}

/**
 * App-style "More" bottom sheet for phones and portrait tablets: profile card,
 * the remaining pages as a grid, language and logout.
 */
export function MobileMoreSheet({
  open,
  onOpenChange,
  items,
  initialProfileData,
}: MobileMoreSheetProps) {
  const t = useTranslations("nav");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  // Same queries the navbar already runs — served from the React Query cache.
  const providerProfile = useProviderProfile();
  const { mutate: logout, isPending: isLoggingOut } = useProviderLogout();
  const storeUser = useAuthStore((s) => s.user);

  const user = unwrapProfile(providerProfile.data) ?? initialProfileData ?? null;

  const isAr = locale === "ar";
  const firstName = (isAr && user?.firstNameAr) || user?.firstName || "";
  const lastName = (isAr && user?.lastNameAr) || user?.lastName || "";
  const phone = formatEgyptianPhone(user?.phone);
  const fullName =
    user?.full_name ||
    storeUser?.full_name ||
    `${firstName} ${lastName}`.trim() ||
    user?.email ||
    phone ||
    "";
  const avatar =
    user?.avatar_url ||
    user?.flag ||
    user?.avatarUrl ||
    storeUser?.avatar_url ||
    storeUser?.avatarUrl ||
    null;
  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("");
  const rawRole = (user?.user_type || user?.role || "user").toLowerCase();
  const roleLabel =
    isAr && user?.roleAr
      ? user.roleAr
      : t.has(`roles.${rawRole}`)
        ? t(`roles.${rawRole}`)
        : t("roles.user");
  const subtitle = [roleLabel, phone || user?.email].filter(Boolean).join(" · ");
  const profileHref = "/dashboard/profile";

  const close = () => onOpenChange(false);

  const getNavLabel = (label: string) => {
    if (t.has(label)) return t(label);
    const key = label.toLowerCase();
    return t.has(key) ? t(key) : label;
  };

  // Logging out asks first: the row only opens the confirmation.
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const handleLogout = () => {
    const onSuccess = () => {
      close();
      router.push("/auth/login");
      router.refresh();
    };
    logout(undefined, { onSuccess });
  };

  const switchLanguage = (next: "ar" | "en") => {
    if (next === locale) return;
    close();
    router.replace(pathname, { locale: next });
  };

  const tileClass =
    "flex flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-3.5 text-center text-xs font-medium leading-tight transition-[transform,background-color] duration-150 active:scale-95";

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          // Touch UI: don't flash a focus ring on the first control when the sheet opens.
          onOpenAutoFocus={(event) => event.preventDefault()}
          overlayClassName="bottom-sheet-overlay"
          className="bottom-sheet max-h-[88dvh] gap-0 overflow-y-auto outline-none overscroll-contain rounded-t-[1.75rem] border-0 bg-background p-0 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-[0_-12px_40px_-12px_rgb(15_23_42/0.3)] lg:hidden"
        >
          {/* Grab handle */}
          <div className="sticky top-0 z-10 flex justify-center bg-background pt-3 pb-2">
            <span className="h-1.5 w-10 rounded-full bg-muted-foreground/25" aria-hidden="true" />
          </div>
          <SheetTitle className="sr-only">{t("more")}</SheetTitle>
          <SheetDescription className="sr-only">{t("pages")}</SheetDescription>

          <div className="mx-auto w-full max-w-lg space-y-5 px-4 pb-2 sm:max-w-none sm:px-5">
            {/* Profile card */}
            <Link
              href={profileHref}
              onClick={close}
              className="flex items-center gap-3 rounded-3xl bg-linear-to-br from-primary to-primary-variant p-4 text-white shadow-[0_10px_30px_-12px_rgb(0_127_255/0.6)] transition-transform active:scale-[0.98]"
            >
              <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/15 ring-2 ring-white/30">
                {avatar ? (
                  <Image
                    src={avatar}
                    alt=""
                    fill
                    sizes="48px"
                    className="object-cover"
                    unoptimized={!canOptimizeImage(avatar)}
                  />
                ) : initials ? (
                  <span className="text-sm font-bold uppercase">{initials}</span>
                ) : (
                  <User className="size-5" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className="line-clamp-2 text-base leading-snug font-semibold break-words"
                  dir="auto"
                >
                  {fullName}
                </span>
                {subtitle && (
                  <span className="mt-0.5 block truncate text-xs text-white/80" dir="auto">
                    {subtitle}
                  </span>
                )}
              </span>
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25"
                aria-hidden="true"
              >
                <ChevronRight className="size-4 rtl:rotate-180" />
              </span>
              <span className="sr-only">{t("viewProfile")}</span>
            </Link>

            {/* Remaining pages */}
            {items.length > 0 && (
              <section>
                <h3 className="mb-2 px-1 text-xs font-semibold text-muted-foreground">
                  {t("pages")}
                </h3>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {items.map((item) => {
                    const label = getNavLabel(item.label);
                    const isActive = !item.isExternal && isNavItemActive(pathname, item.href);
                    const content = (
                      <>
                        <span
                          className={cn(
                            "flex size-11 items-center justify-center rounded-xl",
                            isActive ? "bg-primary text-white" : "bg-primary/10 text-primary",
                          )}
                        >
                          <item.icon className="size-5" />
                        </span>
                        <span className="line-clamp-2">{label}</span>
                      </>
                    );
                    const className = cn(
                      tileClass,
                      isActive
                        ? "border-primary/30 bg-primary/5 text-primary"
                        : "border-border/70 bg-card text-foreground",
                    );
                    return item.isExternal ? (
                      <a
                        key={item.href}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={close}
                        className={className}
                      >
                        {content}
                      </a>
                    ) : (
                      <Link key={item.href} href={item.href} onClick={close} className={className}>
                        {content}
                      </Link>
                    );
                  })}
                  <InstallAppTile
                    className={cn(tileClass, "border-border/70 bg-card text-foreground")}
                  />
                </div>
              </section>
            )}

            {/* Account */}
            <section>
              <h3 className="mb-2 px-1 text-xs font-semibold text-muted-foreground">
                {t("account")}
              </h3>
              <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/70 bg-card">
                <div className="flex items-center gap-3 px-4 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                    <Globe className="size-[1.125rem]" />
                  </span>
                  <span className="flex-1 text-sm font-medium">{tCommon("language")}</span>
                  <div className="flex rounded-full bg-muted p-0.5 text-xs font-medium">
                    {(["ar", "en"] as const).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => switchLanguage(code)}
                        aria-pressed={locale === code}
                        className={cn(
                          "rounded-full px-3 py-1.5 transition-colors",
                          locale === code
                            ? "bg-card text-primary shadow-sm"
                            : "text-muted-foreground",
                        )}
                      >
                        {code === "ar" ? tCommon("arabic") : tCommon("english")}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                    <SunMoon className="size-[1.125rem]" />
                  </span>
                  <span className="flex-1 text-sm font-medium">{tCommon("theme.label")}</span>
                  <ThemeModeControl />
                </div>

                <button
                  type="button"
                  onClick={() => setConfirmLogoutOpen(true)}
                  disabled={isLoggingOut}
                  className="flex w-full items-center gap-3 px-4 py-3 text-start text-sm font-medium text-destructive transition-colors active:bg-destructive/5 disabled:opacity-60"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-destructive/10">
                    {isLoggingOut ? (
                      <Loader2 className="size-[1.125rem] animate-spin" />
                    ) : (
                      <LogOut className="size-[1.125rem] rtl:rotate-180" />
                    )}
                  </span>
                  {isLoggingOut ? t("loggingOut") : t("logout")}
                </button>
              </div>
            </section>
          </div>
        </SheetContent>
      </Sheet>
      <LogoutConfirmSheet
        open={confirmLogoutOpen}
        onOpenChange={setConfirmLogoutOpen}
        onConfirm={handleLogout}
        pending={isLoggingOut}
      />
    </>
  );
}
