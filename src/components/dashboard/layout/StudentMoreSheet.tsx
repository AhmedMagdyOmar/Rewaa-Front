"use client";

import { buildSupportWhatsAppUrl } from "@/lib/support-whatsapp";
import { useStudentLogout, useStudentProfile } from "@/hooks/use-auth-queries";
import { Link, usePathname, useRouter } from "@/i18n/routing";
import { useAuthStore } from "@/lib/stores/auth-store";
import { cn, formatEgyptianPhone } from "@/lib/utils";
import { UserProfile } from "@/types/auth";
import {
  ChevronLeft,
  CreditCard,
  Globe,
  KeyRound,
  Loader2,
  LogOut,
  MessageCircle,
  ShoppingBag,
  SunMoon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { Dialog as DialogPrimitive } from "radix-ui";
import * as React from "react";
import { InstallAppTile } from "@/components/pwa/InstallAppTile";
import { ThemeModeControl } from "@/components/layout/ThemeSwitcher";
import { LogoutConfirmSheet } from "./LogoutConfirmSheet";
import { canOptimizeImage } from "@/lib/image-optimization";

interface StudentMoreSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onActivateCode: () => void;
}

const tileClass =
  "flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-border/60 bg-card px-2 py-4 text-center text-[13px] font-semibold text-foreground shadow-sm transition-colors active:bg-muted";
const chipClass = "flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary";

export function StudentMoreSheet({ open, onOpenChange, onActivateCode }: StudentMoreSheetProps) {
  const t = useTranslations("mobileNav");
  const tNav = useTranslations("nav");
  const tSupport = useTranslations("supportWhatsApp");
  const tTheme = useTranslations("common.theme");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const storeUser = useAuthStore((s) => s.user);
  const { data: profileData } = useStudentProfile();
  const raw = profileData as
    | (UserProfile & { student?: UserProfile; user?: UserProfile; data?: UserProfile })
    | undefined;
  const profile = raw?.student ?? raw?.user ?? raw?.data ?? raw;

  const fullName =
    profile?.full_name ||
    [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") ||
    storeUser?.full_name ||
    t("defaultName");
  const avatarUrl = profile?.avatar_url || profile?.flag || storeUser?.avatar_url || null;
  const phone = formatEgyptianPhone(profile?.phone);
  const supportHref = buildSupportWhatsAppUrl(
    profile?.phone && fullName !== t("defaultName")
      ? tSupport("messageUser", { name: fullName, phone })
      : tSupport("messageGeneric"),
  );
  const parts = fullName.trim().split(/\s+/);
  const initials = (
    parts.length >= 2 ? `${parts[0].charAt(0)}${parts[1].charAt(0)}` : fullName.slice(0, 2)
  ).toUpperCase();

  const { mutate: logout, isPending: isLoggingOut } = useStudentLogout();
  // Logging out asks first: the row only opens the confirmation.
  const [confirmLogoutOpen, setConfirmLogoutOpen] = React.useState(false);
  const handleLogout = () =>
    logout(undefined, {
      onSuccess: () => {
        router.push("/auth/login");
        router.refresh();
      },
    });

  const switchLocale = (next: "ar" | "en") => {
    if (next === locale) return;
    router.replace(pathname, { locale: next });
  };

  return (
    <>
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="bottom-sheet-overlay fixed inset-0 z-50 lg:hidden" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="bottom-sheet fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-3xl bg-background px-4 pt-3 sm:px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl outline-none lg:hidden"
          >
            <DialogPrimitive.Title className="sr-only">{t("more")}</DialogPrimitive.Title>
            <div
              aria-hidden
              className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-muted-foreground/30"
            />

            {/* Profile card: the whole card opens the profile, leaving the name the full width. */}
            <Link
              href="/student-dashboard/profile"
              className="flex items-center gap-3 rounded-3xl bg-linear-to-br from-primary to-primary-variant p-4 text-white shadow-lg shadow-primary/25 outline-none transition-transform active:scale-[0.98] focus-visible:ring-4 focus-visible:ring-primary/30"
            >
              <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/30 bg-white/15">
                {avatarUrl ? (
                  <Image
                    src={avatarUrl}
                    alt={fullName}
                    fill
                    sizes="56px"
                    className="object-cover"
                    unoptimized={!canOptimizeImage(avatarUrl)}
                  />
                ) : (
                  <span className="text-base font-bold">{initials}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-base leading-snug font-bold break-words" dir="auto">
                  {fullName}
                </p>
                <p className="mt-0.5 truncate text-xs text-white/80">
                  {phone ? t("studentWithPhone", { phone }) : t("student")}
                </p>
              </div>
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25"
                aria-hidden="true"
              >
                <ChevronLeft className="size-4 ltr:rotate-180" />
              </span>
              <span className="sr-only">{t("viewProfile")}</span>
            </Link>

            {/* Pages */}
            <h3 className="mt-5 mb-2 px-1 text-sm font-semibold text-muted-foreground">
              {t("pages")}
            </h3>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              <Link href="/student-dashboard/wallet" className={tileClass}>
                <span className={chipClass}>
                  <CreditCard className="size-5.5" />
                </span>
                {tNav("wallet")}
              </Link>
              <Link href="/student-dashboard/orders" className={tileClass}>
                <span className={chipClass}>
                  <ShoppingBag className="size-5.5" />
                </span>
                {tNav("orders")}
              </Link>
              <a href={supportHref} target="_blank" rel="noopener noreferrer" className={tileClass}>
                <span className={chipClass}>
                  <MessageCircle className="size-5.5" />
                </span>
                {tNav("contactUs")}
              </a>
              <button type="button" onClick={onActivateCode} className={tileClass}>
                <span className={chipClass}>
                  <KeyRound className="size-5.5" />
                </span>
                {t("activateCode")}
              </button>
              <InstallAppTile className={tileClass} />
            </div>

            {/* Account */}
            <h3 className="mt-5 mb-2 px-1 text-sm font-semibold text-muted-foreground">
              {t("account")}
            </h3>
            <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60 bg-card">
              <div className="flex items-center justify-between gap-3 p-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
                    <Globe className="size-5" />
                  </span>
                  <span className="text-sm font-semibold">{t("language")}</span>
                </div>
                <div
                  role="group"
                  aria-label={t("language")}
                  className="flex rounded-full bg-muted p-1 text-xs font-semibold"
                >
                  {(["ar", "en"] as const).map((l) => (
                    <button
                      key={l}
                      type="button"
                      aria-pressed={locale === l}
                      onClick={() => switchLocale(l)}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 transition-colors",
                        locale === l ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
                      )}
                    >
                      {l === "ar" ? "العربية" : "English"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-muted text-foreground">
                    <SunMoon className="size-5" />
                  </span>
                  <span className="text-sm font-semibold">{tTheme("label")}</span>
                </div>
                <ThemeModeControl />
              </div>
              <button
                type="button"
                onClick={() => setConfirmLogoutOpen(true)}
                disabled={isLoggingOut}
                className="flex w-full items-center gap-3 p-3 text-start text-sm font-semibold text-red-600 disabled:opacity-60"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  {isLoggingOut ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <LogOut className="size-5 rtl:rotate-180" />
                  )}
                </span>
                {isLoggingOut ? tNav("loggingOut") : tNav("logout")}
              </button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <LogoutConfirmSheet
        open={confirmLogoutOpen}
        onOpenChange={setConfirmLogoutOpen}
        onConfirm={handleLogout}
        pending={isLoggingOut}
      />
    </>
  );
}
