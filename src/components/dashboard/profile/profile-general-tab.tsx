/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { resolveErrorMessage } from "@/lib/api-utils";
import * as React from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Camera, Check, Loader2, Mail, Phone, Trash2, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormSectionCard } from "@/components/ui/form-section-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpdateProfileMutation } from "@/hooks/use-profile";
import type { BackendProviderProfile } from "@/types/api-contracts";

/** A picked photo (or a removal) that is saved together with the general details. */
export interface AvatarDraft {
  preview: string | null;
  file: File | null;
  remove: boolean;
}

interface ProfileGeneralTabProps {
  profile: BackendProviderProfile;
  canEditAvatar: boolean;
  /** Photo currently shown (the draft if any, otherwise the saved one). */
  avatar: string | null;
  avatarDraft: AvatarDraft | null;
  onPickAvatar: () => void;
  onRemoveAvatar: () => void;
  onAvatarSaved: () => void;
}

const fieldClass = "h-11 rounded-xl bg-muted/40 shadow-none focus-visible:bg-background";

export function ProfileGeneralTab({
  profile,
  canEditAvatar,
  avatar,
  avatarDraft,
  onPickAvatar,
  onRemoveAvatar,
  onAvatarSaved,
}: ProfileGeneralTabProps) {
  const t = useTranslations("providerProfile.general");
  const tProfile = useTranslations("providerProfile");
  const updateProfileMutation = useUpdateProfileMutation();

  const [fullName, setFullName] = React.useState(profile.full_name || "");
  const [email, setEmail] = React.useState(profile.email || "");
  const [phoneCode, setPhoneCode] = React.useState(profile.phone_code || "+20");
  const [phone, setPhone] = React.useState(profile.phone || "");

  // Sync state if profile query updates externally
  React.useEffect(() => {
    setFullName(profile.full_name || "");
    setEmail(profile.email || "");
    setPhoneCode(profile.phone_code || "+20");
    setPhone(profile.phone || "");
  }, [profile]);

  const isPending = updateProfileMutation.isPending;
  const isDirty =
    fullName !== (profile.full_name || "") ||
    email !== (profile.email || "") ||
    phoneCode !== (profile.phone_code || "+20") ||
    phone !== (profile.phone || "") ||
    !!avatarDraft;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isDirty) {
      toast.info(t("noChanges"));
      return;
    }
    if (!fullName.trim()) {
      toast.error(t("errors.nameRequired"));
      return;
    }
    if (!email.trim()) {
      toast.error(t("errors.emailRequired"));
      return;
    }

    try {
      if (avatarDraft?.file || avatarDraft?.remove) {
        const formData = new FormData();
        formData.append("full_name", fullName.trim());
        formData.append("email", email.trim());
        if (phoneCode) formData.append("phone_code", phoneCode.trim());
        if (phone) formData.append("phone", phone.trim());

        if (avatarDraft.file) {
          formData.append("flag", avatarDraft.file);
        } else {
          formData.append("remove_flag", "1");
        }

        await updateProfileMutation.mutateAsync(formData);
      } else {
        await updateProfileMutation.mutateAsync({
          full_name: fullName.trim(),
          email: email.trim(),
          phone_code: phoneCode.trim() || null,
          phone: phone.trim() || null,
        });
      }

      onAvatarSaved();
      toast.success(t("successToast"));
    } catch (err: unknown) {
      const errorMsg = resolveErrorMessage(err, t("errors.updateFailed"));
      toast.error(errorMsg);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-sm:space-y-4">
      <FormSectionCard
        title={t("title")}
        description={t("subtitle")}
        icon={UserIcon}
        className="rounded-3xl"
      >
        <div className="space-y-5">
          {/* Photo: compact row (the big camera button on the profile card does the same). */}
          <div className="flex items-center gap-4 rounded-2xl border border-border/60 bg-muted/30 p-3 sm:p-4">
            <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary ring-2 ring-background">
              {avatar ? (
                <Image src={avatar} alt="" fill sizes="56px" className="object-cover" unoptimized />
              ) : (
                <UserIcon className="size-6" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">{t("fields.avatarLabel")}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {avatarDraft
                  ? avatarDraft.remove
                    ? t("photoRemovePending")
                    : t("photoPending")
                  : canEditAvatar
                    ? t("fields.avatarHint")
                    : t("fields.avatarDisabledHint")}
              </p>
              {canEditAvatar && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onPickAvatar}
                    disabled={isPending}
                    className="h-8 gap-1.5 rounded-lg bg-background"
                  >
                    <Camera className="size-3.5" />
                    {t("changePhoto")}
                  </Button>
                  {avatar && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={onRemoveAvatar}
                      disabled={isPending}
                      className="h-8 gap-1.5 rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                      {tProfile("removePhoto")}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Full Name */}
            <div className="space-y-2">
              <Label htmlFor="full_name" className="text-sm font-medium">
                {t("fields.nameLabel")} <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <UserIcon className="absolute start-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  id="full_name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("fields.namePlaceholder")}
                  className={`${fieldClass} ps-10`}
                  required
                  disabled={isPending}
                />
              </div>
            </div>

            {/* Email Address */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                {t("fields.emailLabel")} <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <Mail className="absolute start-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("fields.emailPlaceholder")}
                  className={`${fieldClass} px-10`}
                  dir="auto"
                  required
                  disabled={isPending}
                />
              </div>
            </div>

            {/* Phone: country code + number side by side */}
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="phone" className="text-sm font-medium">
                {t("fields.phoneLabel")}
              </Label>
              <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2 md:max-w-md">
                <Input
                  id="phone_code"
                  aria-label={t("fields.phoneCodeLabel")}
                  value={phoneCode}
                  onChange={(e) => setPhoneCode(e.target.value)}
                  placeholder="+20"
                  dir="ltr"
                  className={`${fieldClass} text-center tabular-nums`}
                  disabled={isPending}
                />
                <div className="relative">
                  <Phone className="absolute start-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t("fields.phonePlaceholder")}
                    className={`${fieldClass} px-10 tabular-nums`}
                    dir="ltr"
                    disabled={isPending}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Form Actions */}
        <div className="mt-6 flex items-center justify-end gap-3 border-t pt-5 max-sm:mt-5 max-sm:pt-4">
          <Button
            type="submit"
            disabled={isPending || !isDirty}
            className="min-w-40 gap-2 rounded-xl shadow-sm max-sm:h-12 max-sm:w-full max-sm:text-base"
          >
            {isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            <span>{isPending ? t("saving") : t("saveChanges")}</span>
          </Button>
        </div>
      </FormSectionCard>
    </form>
  );
}
