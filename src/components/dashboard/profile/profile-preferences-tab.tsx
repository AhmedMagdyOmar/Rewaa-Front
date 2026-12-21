/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { resolveErrorMessage } from "@/lib/api-utils";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bell, Globe, Loader2, Sliders } from "lucide-react";
import { toast } from "sonner";
// import { useTheme } from "next-themes";
import { usePathname, useRouter } from "@/i18n/routing";
import { FormSectionCard } from "@/components/ui/form-section-card";
import { FormToggleSetting } from "@/components/ui/form-toggle-setting";
import { cn } from "@/lib/utils";
import {
  // useUpdateDarkModeMutation,
  useUpdateLocaleMutation,
  useUpdateNotificationMutation,
} from "@/hooks/use-profile";
import type { BackendProviderProfile } from "@/types/api-contracts";

interface ProfilePreferencesTabProps {
  profile: BackendProviderProfile;
}

export function ProfilePreferencesTab({ profile }: ProfilePreferencesTabProps) {
  const t = useTranslations("providerProfile.preferences");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  // const { theme, setTheme } = useTheme();

  const updateLocaleMutation = useUpdateLocaleMutation();
  const updateNotificationMutation = useUpdateNotificationMutation();
  // const updateDarkModeMutation = useUpdateDarkModeMutation();

  const [notificationsEnabled, setNotificationsEnabled] = React.useState(
    profile.allow_notification ?? true,
  );
  // const [darkModeEnabled, setDarkModeEnabled] = React.useState(
  //   profile.allow_dark_mode ?? theme === "dark",
  // );

  React.useEffect(() => {
    if (profile.allow_notification !== undefined) {
      setNotificationsEnabled(Boolean(profile.allow_notification));
    }
    // if (profile.allow_dark_mode !== undefined) {
    //   setDarkModeEnabled(Boolean(profile.allow_dark_mode));
    // }
  }, [profile]);

  const handleLanguageChange = async (newLocale: string) => {
    if (newLocale === locale) return;

    try {
      await updateLocaleMutation.mutateAsync(newLocale);
      toast.success(
        newLocale === "ar"
          ? "تم تحديث لغة الواجهة إلى العربية"
          : "Interface language updated to English",
      );
      router.replace(pathname, { locale: newLocale });
    } catch (err: unknown) {
      const errorMsg = resolveErrorMessage(err, t("errors.localeUpdateFailed"));
      toast.error(errorMsg);
    }
  };

  const handleToggleNotifications = async (checked: boolean) => {
    setNotificationsEnabled(checked);
    try {
      await updateNotificationMutation.mutateAsync(checked);
      toast.success(checked ? t("toasts.notificationsEnabled") : t("toasts.notificationsDisabled"));
    } catch (err: unknown) {
      setNotificationsEnabled(!checked);
      const errorMsg = resolveErrorMessage(err, t("errors.notificationUpdateFailed"));
      toast.error(errorMsg);
    }
  };

  // const handleToggleDarkMode = async (checked: boolean) => {
  //   setDarkModeEnabled(checked);
  //   try {
  //     await updateDarkModeMutation.mutateAsync(checked);
  //     if (setTheme) {
  //       setTheme(checked ? "dark" : "light");
  //     }
  //     toast.success(checked ? t("toasts.darkModeEnabled") : t("toasts.darkModeDisabled"));
  //   } catch (err: unknown) {
  //     setDarkModeEnabled(!checked);
  //     const errorMsg = resolveErrorMessage(err, t("errors.darkModeUpdateFailed"));
  //     toast.error(errorMsg);
  //   }
  // };

  return (
    <div className="space-y-6">
      <FormSectionCard
        title={t("title")}
        description={t("subtitle")}
        icon={Sliders}
        className="rounded-3xl"
      >
        <div className="space-y-4">
          {/* Language: two-option switch, same pattern as the mobile "More" sheet. */}
          <div className="flex flex-col gap-3 rounded-2xl border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl border bg-background p-2 text-muted-foreground shadow-2xs">
                <Globe className="size-4 shrink-0" />
              </div>
              <div className="space-y-0.5">
                <p id="language-label" className="text-sm font-medium text-foreground">
                  {t("language.title")}
                </p>
                <p className="text-xs text-muted-foreground">{t("language.subtitle")}</p>
              </div>
            </div>

            <div
              role="radiogroup"
              aria-labelledby="language-label"
              className="grid grid-cols-2 gap-1 rounded-xl bg-background p-1 ring-1 ring-border sm:w-56"
            >
              {(
                [
                  ["ar", "العربية"],
                  ["en", "English"],
                ] as const
              ).map(([value, label]) => {
                const selected = locale === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    lang={value}
                    disabled={updateLocaleMutation.isPending}
                    onClick={() => handleLanguageChange(value)}
                    className={cn(
                      "flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-60",
                      selected
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {updateLocaleMutation.isPending && !selected ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : null}
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notifications Setting */}
          <FormToggleSetting
            id="notifications-toggle"
            title={t("notifications.title")}
            subtitle={t("notifications.subtitle")}
            icon={Bell}
            checked={notificationsEnabled}
            onCheckedChange={handleToggleNotifications}
            disabled={updateNotificationMutation.isPending}
          />

          {/* Dark Mode Setting */}
          {/* <FormToggleSetting
            id="dark-mode-toggle"
            title={t("darkMode.title")}
            subtitle={t("darkMode.subtitle")}
            icon={darkModeEnabled ? Moon : Sun}
            checked={darkModeEnabled}
            onCheckedChange={handleToggleDarkMode}
            disabled={updateDarkModeMutation.isPending}
          /> */}
        </div>
      </FormSectionCard>
    </div>
  );
}
