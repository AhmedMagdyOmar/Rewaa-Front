"use client";

import * as React from "react";
import Image from "next/image";
import { ImagePreview } from "@/components/ui/image-preview";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  BadgeCheck,
  Camera,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sliders,
  User as UserIcon,
} from "lucide-react";
import { Link } from "@/i18n/routing";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useProviderProfileQuery } from "@/hooks/use-profile";
import { cn } from "@/lib/utils";
import { ProfileGeneralTab, type AvatarDraft } from "./profile-general-tab";
import { ProfileSecurityTab } from "./profile-security-tab";
import { ProfilePreferencesTab } from "./profile-preferences-tab";
import { ProfilePermissionsTab } from "./profile-permissions-tab";
import { canOptimizeImage } from "@/lib/image-optimization";

const TABS = [
  { value: "general", icon: UserIcon },
  { value: "security", icon: ShieldCheck },
  { value: "preferences", icon: Sliders },
  { value: "permissions", icon: KeyRound },
] as const;

export function ProviderProfileClient() {
  const t = useTranslations("providerProfile");

  const { data: profile, isLoading, isError, error, refetch } = useProviderProfileQuery();
  const [tab, setTab] = React.useState<string>("general");
  // A picked (or removed) photo waiting to be saved with the general details; null = unchanged.
  const [avatarDraft, setAvatarDraft] = React.useState<AvatarDraft | null>(null);
  const avatarInputRef = React.useRef<HTMLInputElement>(null);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-100 gap-3 text-muted-foreground">
        <Loader2 className="size-8 animate-spin text-primary" />
        <span className="text-sm font-medium">{t("loadingProfile")}</span>
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-100 gap-4 text-center">
        <div className="size-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
          <Shield className="size-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">{t("errorLoadingTitle")}</h2>
          <p className="text-sm text-muted-foreground">
            {error instanceof Error ? error.message : t("errorLoadingSubtitle")}
          </p>
        </div>
        <Button onClick={() => refetch()} variant="outline" className="gap-2">
          <RefreshCw className="size-4" />
          <span>{t("retry")}</span>
        </Button>
      </div>
    );
  }

  const userType = (profile.user_type || "provider").toLowerCase();
  const roleLabel =
    userType === "center" || userType === "provider"
      ? t("roles.owner")
      : userType === "teacher"
        ? t("roles.teacher")
        : userType === "assistant"
          ? t("roles.assistant")
          : userType;
  // Only the platform owner may change the account photo (same rule as the general tab).
  const canEditAvatar =
    !profile.user_type || profile.user_type === "center" || profile.user_type === "group";

  const savedAvatar = profile.flag || profile.avatar_url || null;
  const shownAvatar = avatarDraft ? avatarDraft.preview : savedAvatar;
  const initials = profile.full_name
    ? profile.full_name
        .split(/\s+/)
        .filter(Boolean)
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  const pickAvatar = () => avatarInputRef.current?.click();
  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // picking the same file again should still trigger a change
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatarDraft({ preview: reader.result as string, file, remove: false });
      setTab("general"); // the photo is saved together with the general details
    };
    reader.readAsDataURL(file);
  };
  const removeAvatar = () => {
    setAvatarDraft({ preview: null, file: null, remove: true });
    setTab("general");
  };

  return (
    <div className="space-y-6 max-sm:space-y-4">
      {/* Header Row with Standardized Round Back Button */}
      <div className="flex items-center gap-3">
        <Button asChild variant="outline" size="icon" className="h-9 w-9 rounded-full shrink-0">
          <Link href="/dashboard" aria-label={t("backToDashboard")}>
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </Link>
        </Button>
        <div className="min-w-0">
          <h1 className="text-2xl max-sm:text-xl md:text-3xl font-bold tracking-tight text-foreground">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5 max-sm:text-xs">{t("subtitle")}</p>
        </div>
      </div>

      {/* Profile card: photo (owners can tap the camera to change it), name, contact, role. */}
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-primary to-primary-variant p-5 text-white shadow-[0_18px_40px_-18px_rgb(0_127_255/0.7)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -end-16 size-48 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative flex items-center gap-4">
          <div className="relative shrink-0">
            <ImagePreview images={{ src: shownAvatar || "", alt: profile.full_name }}>
              <div className="relative flex size-20 items-center justify-center overflow-hidden rounded-full bg-white/15 ring-4 ring-white/25 sm:size-24">
                {shownAvatar ? (
                  <Image
                    src={shownAvatar}
                    alt={profile.full_name}
                    fill
                    sizes="96px"
                    className="object-cover"
                    unoptimized={!canOptimizeImage(shownAvatar)}
                  />
                ) : (
                  <span className="text-2xl font-bold">{initials}</span>
                )}
              </div>
            </ImagePreview>
            {canEditAvatar && (
              <button
                type="button"
                onClick={pickAvatar}
                aria-label={t("changePhotoAria")}
                title={t("changePhotoAria")}
                className="absolute -bottom-1 -end-1 flex size-9 items-center justify-center rounded-full bg-white text-primary shadow-lg outline-none ring-2 ring-primary/20 transition-transform active:scale-90 focus-visible:ring-4 focus-visible:ring-white/60"
              >
                <Camera className="size-[1.125rem]" />
              </button>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p
              className="line-clamp-2 text-lg leading-snug font-bold break-words sm:text-xl"
              dir="auto"
            >
              {profile.full_name}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[0.6875rem] font-semibold">
                {roleLabel}
              </span>
              {profile.is_active && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/25 px-2.5 py-0.5 text-[0.6875rem] font-semibold">
                  <BadgeCheck className="size-3.5" />
                  {t("active")}
                </span>
              )}
            </div>
          </div>
        </div>

        {(profile.email || profile.phone) && (
          <div className="relative mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
            {profile.email && (
              <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-xl bg-white/12 px-3 py-1.5 text-xs font-medium">
                <Mail className="size-3.5 shrink-0" />
                <span className="truncate" dir="auto">
                  {profile.email}
                </span>
              </span>
            )}
            {profile.phone && (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-1.5 text-xs font-medium tabular-nums">
                <Phone className="size-3.5 shrink-0" />
                <span dir="ltr">
                  {profile.phone_code ? `${profile.phone_code} ` : ""}
                  {profile.phone}
                </span>
              </span>
            )}
          </div>
        )}
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleAvatarFile}
        />
      </section>

      {/* Tabs: four across on every screen; phones show the icon over a short label. */}
      <Tabs value={tab} onValueChange={setTab} className="space-y-6 max-sm:space-y-4">
        <TabsList className="grid h-auto! w-full max-w-3xl grid-cols-4 gap-1 rounded-2xl p-1">
          {TABS.map(({ value, icon: Icon }) => (
            <TabsTrigger
              key={value}
              value={value}
              className={cn(
                "h-auto! cursor-pointer gap-2 rounded-xl py-2",
                "max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:py-2 max-sm:text-[0.6875rem]",
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate max-sm:hidden">{t(`tabs.${value}`)}</span>
              <span className="truncate sm:hidden">{t(`tabsShort.${value}`)}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {/* Tab 1: General Info */}
        <TabsContent value="general">
          <ProfileGeneralTab
            profile={profile}
            canEditAvatar={canEditAvatar}
            avatar={shownAvatar}
            avatarDraft={avatarDraft}
            onPickAvatar={pickAvatar}
            onRemoveAvatar={removeAvatar}
            onAvatarSaved={() => setAvatarDraft(null)}
          />
        </TabsContent>

        {/* Tab 2: Security & Password */}
        <TabsContent value="security">
          <ProfileSecurityTab />
        </TabsContent>

        {/* Tab 3: Preferences */}
        <TabsContent value="preferences">
          <ProfilePreferencesTab profile={profile} />
        </TabsContent>

        {/* Tab 4: Roles & Permissions */}
        <TabsContent value="permissions">
          <ProfilePermissionsTab profile={profile} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
