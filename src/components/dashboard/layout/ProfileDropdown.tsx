import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenuButton } from "@/components/ui/sidebar";
import { cn, formatEgyptianPhone } from "@/lib/utils";
import { UserProfile } from "@/types/auth";
import { ChevronsUpDown, Loader2, LogOut, MessageCircle, User } from "lucide-react";
import { ThemeModeControl } from "@/components/layout/ThemeSwitcher";
import { Link } from "@/i18n/routing";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import * as React from "react";
import { useAuthStore } from "@/lib/stores/auth-store";
import { SUPPORT_WHATSAPP_URL } from "@/config/nav-config";
import { LogoutConfirmSheet } from "./LogoutConfirmSheet";
import { canOptimizeImage } from "@/lib/image-optimization";

interface ProfileDropdownProps {
  user: UserProfile;
  handleLogout: () => void;
  isPending: boolean;
  expanded?: boolean;
  showRole?: boolean;
  variant?: "light" | "dark";
}

export function ProfileDropdown({
  user,
  handleLogout,
  isPending,
  showRole = false,
  variant = "dark",
}: ProfileDropdownProps) {
  const locale = useLocale();
  const t = useTranslations("nav");
  const tTheme = useTranslations("common.theme");
  // Logging out asks first: the menu item only opens the confirmation.
  const [confirmLogoutOpen, setConfirmLogoutOpen] = React.useState(false);

  // Localized user display name
  const isAr = locale === "ar";
  const firstName = isAr && user.firstNameAr ? user.firstNameAr : user.firstName || "";
  const lastName = isAr && user.lastNameAr ? user.lastNameAr : user.lastName || "";
  const formattedPhone = formatEgyptianPhone(user.phone);
  const fullName =
    user.full_name ||
    (firstName && lastName ? `${firstName} ${lastName}`.trim() : "") ||
    user.email ||
    formattedPhone ||
    "";

  // Contact info (email or phone)
  const contactInfo = user.email || formattedPhone || "";

  // Localized role
  const storeUser = useAuthStore((s) => s.user);
  const storeRole = useAuthStore((s) => s.role);
  const rawRole = (
    user.user_type ||
    user.role ||
    storeUser?.user_type ||
    (storeRole === "student" ? "student" : "") ||
    "user"
  ).toLowerCase();
  const localizedRole =
    isAr && user.roleAr
      ? user.roleAr
      : t.has(`roles.${rawRole}`)
        ? t(`roles.${rawRole}`)
        : user.role || t("roles.user");

  const isLight = variant === "light";
  const isStudent = rawRole === "student";
  const profileHref = isStudent ? "/student-dashboard/profile" : "/dashboard/profile";
  const effectiveAvatar =
    user.avatar_url ||
    user.flag ||
    user.avatarUrl ||
    storeUser?.avatar_url ||
    storeUser?.avatarUrl ||
    null;

  const avatarContent = effectiveAvatar ? (
    <Image
      src={effectiveAvatar}
      alt={fullName}
      fill
      sizes="40px"
      className="object-cover"
      unoptimized={!canOptimizeImage(effectiveAvatar)}
    />
  ) : firstName && lastName ? (
    <span className="text-xs font-bold uppercase">{firstName.charAt(0) + lastName.charAt(0)}</span>
  ) : (
    <User className="h-5 w-5" />
  );

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuButton
            size="lg"
            className={cn(
              "relative flex items-center transition-colors cursor-pointer w-full justify-start gap-3 group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:bg-transparent! group-data-[collapsible=icon]:hover:bg-transparent!",
              isLight && "rounded-lg p-3 hover:bg-muted text-foreground",
              // Sidebar footer: avatar first, then name and contact; the tile only shows on hover/open.
              !isLight &&
                "h-14 rounded-xl px-2.5 text-white hover:bg-white/[0.06] data-[state=open]:bg-white/[0.08]",
            )}
          >
            {!isLight && (
              <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 text-white ring-1 ring-white/20 group-data-[collapsible=icon]:size-10">
                {avatarContent}
              </div>
            )}
            <div className="flex flex-col text-start overflow-hidden flex-1 group-data-[collapsible=icon]:hidden">
              <p
                dir="auto"
                className={cn(
                  "text-sm font-semibold leading-none truncate",
                  isLight ? "text-foreground" : "text-white",
                )}
              >
                {fullName}
              </p>
              <p
                dir="auto"
                className={cn(
                  "text-xs leading-none truncate mt-1",
                  isLight ? "text-muted-foreground" : "text-white/70",
                )}
              >
                {showRole ? localizedRole : contactInfo}
              </p>
            </div>
            {isLight ? (
              <div className="relative flex size-8 shrink-0 items-center justify-center rounded-full border overflow-hidden transition-colors bg-muted border-border text-foreground">
                {avatarContent}
              </div>
            ) : (
              <ChevronsUpDown className="size-4! shrink-0 text-white/50 group-data-[collapsible=icon]:hidden" />
            )}
          </SidebarMenuButton>
        </DropdownMenuTrigger>
        {/* Navbar (light): opens below, aligned to the end. Sidebar footer (dark): opens above. */}
        <DropdownMenuContent
          side={isLight ? "bottom" : "top"}
          align={isLight ? "end" : "start"}
          sideOffset={8}
          className="w-64 rounded-2xl p-1.5 shadow-xl"
        >
          <div className="flex items-center gap-3 rounded-xl bg-muted/60 p-3">
            <span className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary ring-2 ring-background">
              {avatarContent}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground" dir="auto">
                {fullName}
              </p>
              {contactInfo && (
                <p className="mt-0.5 truncate text-xs text-muted-foreground" dir="auto">
                  {contactInfo}
                </p>
              )}
              <span className="mt-1.5 inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                {localizedRole}
              </span>
            </div>
          </div>

          <div className="mt-1.5 space-y-0.5">
            <DropdownMenuItem asChild className="h-10 cursor-pointer gap-3 rounded-xl px-3">
              <Link href={profileHref}>
                <User className="text-muted-foreground" />
                <span>{t("profile")}</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="h-10 cursor-pointer gap-3 rounded-xl px-3">
              <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="text-muted-foreground" />
                <span>{t("contactUs")}</span>
              </a>
            </DropdownMenuItem>
          </div>

          <DropdownMenuSeparator className="mx-1 my-1.5" />

          <div className="px-1.5 pb-1.5">
            <p className="mb-1.5 px-1.5 text-xs font-medium text-muted-foreground">
              {tTheme("label")}
            </p>
            <ThemeModeControl fullWidth />
          </div>

          <DropdownMenuSeparator className="mx-1 my-1.5" />

          <DropdownMenuItem
            variant="destructive"
            className="h-10 cursor-pointer gap-3 rounded-xl px-3 font-medium"
            onSelect={() => setConfirmLogoutOpen(true)}
            disabled={isPending}
          >
            {isPending ? (
              <Loader2 className="animate-spin" />
            ) : (
              <LogOut className="rtl:rotate-180" />
            )}
            <span>{isPending ? t("loggingOut") : t("logout")}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <LogoutConfirmSheet
        open={confirmLogoutOpen}
        onOpenChange={setConfirmLogoutOpen}
        onConfirm={handleLogout}
        pending={isPending}
      />
    </>
  );
}
