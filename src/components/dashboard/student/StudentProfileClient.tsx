/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import {
  ArrowLeft,
  Camera,
  Check,
  GraduationCap,
  Info,
  Loader2,
  Lock,
  MapPin,
  Phone,
  RotateCcw,
  ShieldCheck,
  Trash2,
  User,
  UserRound,
  Users,
} from "lucide-react";
import Image from "next/image";
import { ImagePreview } from "@/components/ui/image-preview";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { FormSectionCard } from "@/components/ui/form-section-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useStudentProfileOptions,
  useStudentProfileQuery,
  useUpdateStudentPasswordMutation,
  useUpdateStudentProfileMutation,
} from "@/hooks/use-student-profile";
import { getErrorMessage } from "@/lib/api-utils";
import { cn } from "@/lib/utils";
import { Gender } from "@/types/student";
import { canOptimizeImage } from "@/lib/image-optimization";

interface StudentProfileFormData {
  firstName: string;
  fatherName: string;
  familyName: string;
  additionalName: string;
  phoneCode: string;
  phoneNumber: string;
  guardianPhoneCode: string;
  parentPhoneNumber: string;
  gender: Gender;
  email?: string;
  image: string;
  avatarFile?: File | null;
  removeAvatar?: boolean;
  password?: string;
  confirmPassword?: string;
  countryId: string;
  governorateId: string;
  educationalStageId: string;
}

/** Fields the student can actually change; used to tell whether there is anything to save. */
const EDITABLE_FIELDS = [
  "firstName",
  "fatherName",
  "familyName",
  "additionalName",
  "gender",
  "governorateId",
  "educationalStageId",
] as const;

const fieldClass = "h-11 rounded-xl bg-muted/40 shadow-none focus-visible:bg-background";
const selectTriggerClass =
  "h-11! w-full rounded-xl bg-muted/40 shadow-none data-[state=open]:bg-background";

/** Localised name of an option that may come as a plain string or as { ar, en }. */
function optionName(name: unknown, locale: string): string {
  if (name && typeof name === "object") {
    const map = name as Record<string, string>;
    return map[locale] || Object.values(map)[0] || "";
  }
  return name ? String(name) : "";
}

function ReadOnlyPhone({
  icon: Icon,
  label,
  code,
  number,
  emptyLabel,
}: {
  icon: React.ElementType;
  label: string;
  code: string;
  number: string;
  emptyLabel: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-muted/30 p-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-[1.125rem]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        {number ? (
          <p className="mt-0.5 font-semibold tabular-nums tracking-wide text-foreground">
            {/* The number reads left-to-right while the line stays aligned with the page. */}
            <span dir="ltr">
              <span className="text-muted-foreground">{code}</span> {number}
            </span>
          </p>
        ) : (
          <p className="mt-0.5 text-sm text-muted-foreground">{emptyLabel}</p>
        )}
      </div>
      <Lock className="size-4 shrink-0 text-muted-foreground/70" aria-hidden="true" />
    </div>
  );
}

export function StudentProfileClient() {
  const locale = useLocale();
  const t = useTranslations("studentDashboard.profilePage");

  const { data: profileData, isLoading: isProfileLoading, refetch } = useStudentProfileQuery();
  const updateProfileMutation = useUpdateStudentProfileMutation();
  const updatePasswordMutation = useUpdateStudentPasswordMutation();

  const [formData, setFormData] = React.useState<
    StudentProfileFormData & { currentPassword?: string }
  >({
    firstName: "",
    fatherName: "",
    familyName: "",
    additionalName: "",
    phoneCode: "+20",
    phoneNumber: "",
    guardianPhoneCode: "+20",
    parentPhoneNumber: "",
    gender: "male",
    email: "",
    image: "",
    avatarFile: null,
    removeAvatar: false,
    currentPassword: "",
    password: "",
    confirmPassword: "",
    countryId: "",
    governorateId: "",
    educationalStageId: "",
  });
  // What the form looked like right after the profile loaded, to detect unsaved changes.
  const [baseline, setBaseline] = React.useState<typeof formData | null>(null);

  const { data: optionsData } = useStudentProfileOptions(formData.countryId || undefined);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const avatarInputRef = React.useRef<HTMLInputElement>(null);

  // Sync state when backend profile loads or is refreshed
  React.useEffect(() => {
    if (profileData) {
      // Find country code from options if not set on profile
      const matchedCountry = optionsData?.countries?.find(
        (c) => String(c.id) === String(profileData.country_id),
      );
      const fallbackCode = matchedCountry?.country_code || "+20";

      const next = {
        firstName: profileData.first_name || "",
        fatherName: profileData.father_name || "",
        familyName: profileData.family_name || "",
        additionalName: profileData.additional_name || "",
        phoneCode: profileData.phone_code || fallbackCode,
        phoneNumber: profileData.phone || "",
        guardianPhoneCode: profileData.guardian_phone_code || fallbackCode,
        parentPhoneNumber: profileData.guardian_phone || "",
        gender: (profileData.gender as Gender) || "male",
        email: profileData.email || "",
        image: profileData.avatar_url || "",
        avatarFile: null,
        removeAvatar: false,
        currentPassword: "",
        password: "",
        confirmPassword: "",
        countryId: profileData.country_id ? String(profileData.country_id) : "",
        governorateId: profileData.governorate_id ? String(profileData.governorate_id) : "",
        educationalStageId: profileData.educational_stage_id
          ? String(profileData.educational_stage_id)
          : "",
      };
      setFormData(next);
      setBaseline(next);
    }
  }, [profileData, optionsData?.countries]);

  const handleChange = (field: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errorMsg) setErrorMsg(null);
  };

  const handleReset = () => {
    if (baseline) setFormData(baseline);
    refetch();
    setErrorMsg(null);
  };

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // picking the same file again should still trigger a change
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setFormData((prev) => ({
        ...prev,
        image: reader.result as string,
        avatarFile: file,
        removeAvatar: false,
      }));
      if (errorMsg) setErrorMsg(null);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = () => {
    setFormData((prev) => ({ ...prev, image: "", avatarFile: null, removeAvatar: true }));
  };

  const isDirty =
    !!baseline &&
    (EDITABLE_FIELDS.some((field) => formData[field] !== baseline[field]) ||
      !!formData.avatarFile ||
      !!formData.removeAvatar ||
      !!formData.currentPassword ||
      !!formData.password ||
      !!formData.confirmPassword);

  const validate = (): boolean => {
    if (!formData.firstName.trim() || !formData.familyName.trim()) {
      setErrorMsg(t("requiredFieldsError"));
      return false;
    }

    if (formData.password && !formData.currentPassword?.trim()) {
      setErrorMsg(t("currentPasswordRequired"));
      return false;
    }

    if (formData.password && formData.password !== formData.confirmPassword) {
      setErrorMsg(t("passwordMismatch"));
      return false;
    }

    return true;
  };

  const isSubmitting = updateProfileMutation.isPending || updatePasswordMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDirty) {
      toast.info(t("noChanges"));
      return;
    }
    if (!validate()) return;

    try {
      // 1. Update Profile Information (phone numbers are not editable by students)
      await updateProfileMutation.mutateAsync({
        first_name: formData.firstName.trim(),
        father_name: formData.fatherName.trim(),
        family_name: formData.familyName.trim(),
        additional_name: formData.additionalName.trim(),
        gender: formData.gender,
        country_id: formData.countryId ? Number(formData.countryId) : undefined,
        governorate_id: formData.governorateId ? Number(formData.governorateId) : undefined,
        educational_stage_id: formData.educationalStageId
          ? Number(formData.educationalStageId)
          : undefined,
        avatar: formData.avatarFile,
        remove_avatar: formData.removeAvatar,
      });

      // 2. Update Password if provided
      if (formData.password?.trim()) {
        await updatePasswordMutation.mutateAsync({
          current_password: formData.currentPassword?.trim() || "",
          password: formData.password.trim(),
          password_confirmation: formData.confirmPassword?.trim() || formData.password.trim(),
        });
        setFormData((prev) => ({
          ...prev,
          currentPassword: "",
          password: "",
          confirmPassword: "",
        }));
      }

      toast.success(t("successToast"));
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to update profile");
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  if (isProfileLoading) {
    return (
      <div className="flex items-center justify-center min-h-100">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  // Header card reflects the form as it is being edited.
  const displayName =
    [formData.firstName, formData.fatherName, formData.familyName]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(" ") ||
    profileData?.full_name ||
    "";
  const initials =
    `${formData.firstName.trim().charAt(0)}${formData.familyName.trim().charAt(0)}` ||
    displayName.slice(0, 2);
  const stageName =
    optionName(
      optionsData?.educational_stages?.find((s) => String(s.id) === formData.educationalStageId)
        ?.name,
      locale,
    ) || optionName(profileData?.educational_stage?.name, locale);
  const governorateName =
    optionName(
      optionsData?.governorates?.find((g) => String(g.id) === formData.governorateId)?.name,
      locale,
    ) || optionName(profileData?.governorate?.name, locale);

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 max-sm:space-y-4 max-sm:pb-4">
      {/* Header Row with Standardized Round Back Button */}
      <div className="flex items-center gap-3">
        <Button
          asChild
          variant="outline"
          size="icon"
          className="h-9 w-9 rounded-full shrink-0"
          title={t("backToDashboard")}
        >
          <Link href={`/${locale}/student-dashboard`}>
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </Link>
        </Button>

        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl max-sm:text-xl sm:max-lg:text-2xl">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5 max-sm:text-xs">{t("subtitle")}</p>
        </div>
      </div>

      {/* Profile card: photo (tap the camera to change it), name, phone and study details. */}
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-primary to-primary-variant p-5 text-white shadow-[0_18px_40px_-18px_rgb(0_127_255/0.7)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -end-16 size-48 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative flex items-center gap-4">
          <div className="relative shrink-0">
            <ImagePreview images={{ src: formData.image || "", alt: displayName }}>
              <div className="relative flex size-20 items-center justify-center overflow-hidden rounded-full bg-white/15 ring-4 ring-white/25 sm:size-24">
                {formData.image ? (
                  <Image
                    src={formData.image}
                    alt={displayName}
                    fill
                    sizes="96px"
                    className="object-cover"
                    unoptimized={!canOptimizeImage(formData.image)}
                  />
                ) : initials ? (
                  <span className="text-2xl font-bold uppercase">{initials}</span>
                ) : (
                  <UserRound className="size-9" />
                )}
              </div>
            </ImagePreview>
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              aria-label={t("changePhotoAria")}
              title={t("imageChange")}
              className="absolute -bottom-1 -end-1 flex size-9 items-center justify-center rounded-full bg-white text-primary shadow-lg outline-none ring-2 ring-primary/20 transition-transform active:scale-90 focus-visible:ring-4 focus-visible:ring-white/60"
            >
              <Camera className="size-[1.125rem]" />
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarFile}
            />
          </div>

          <div className="min-w-0 flex-1">
            <p
              className="line-clamp-2 text-lg leading-snug font-bold break-words sm:text-xl"
              dir="auto"
            >
              {displayName}
            </p>
            {formData.phoneNumber && (
              <p className="mt-1 text-sm text-white/85 tabular-nums">
                <span dir="ltr">
                  {formData.phoneCode} {formData.phoneNumber}
                </span>
              </p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[0.6875rem] font-semibold">
                {t("studentRole")}
              </span>
              {profileData?.student_code && (
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[0.6875rem] font-medium">
                  {t("studentCode")}:{" "}
                  <span className="tabular-nums" dir="ltr">
                    {profileData.student_code}
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>

        {(stageName || governorateName || formData.image) && (
          <div className="relative mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
            {stageName && (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-1.5 text-xs font-medium">
                <GraduationCap className="size-3.5" />
                {stageName}
              </span>
            )}
            {governorateName && (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-1.5 text-xs font-medium">
                <MapPin className="size-3.5" />
                {governorateName}
              </span>
            )}
            {formData.image && (
              <button
                type="button"
                onClick={handleRemoveAvatar}
                className="ms-auto inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-medium text-white/85 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <Trash2 className="size-3.5" />
                {t("removePhoto")}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Main Profile Form */}
      <form onSubmit={handleSubmit} className="space-y-6 max-sm:space-y-4">
        {errorMsg && (
          <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm font-semibold">
            {errorMsg}
          </div>
        )}

        {/* Section 1: Personal information */}
        <FormSectionCard
          title={t("personalInfo")}
          description={t("personalInfoSubtitle")}
          icon={User}
          className="rounded-3xl"
        >
          <div className="space-y-5">
            {/* Names: two per row, also on phones. */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">{t("firstNameLabel")}</Label>
                <Input
                  id="firstName"
                  value={formData.firstName}
                  onChange={(e) => handleChange("firstName", e.target.value)}
                  required
                  className={fieldClass}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="fatherName">{t("middleNameLabel")}</Label>
                <Input
                  id="fatherName"
                  value={formData.fatherName}
                  onChange={(e) => handleChange("fatherName", e.target.value)}
                  className={fieldClass}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="familyName">{t("lastNameLabel")}</Label>
                <Input
                  id="familyName"
                  value={formData.familyName}
                  onChange={(e) => handleChange("familyName", e.target.value)}
                  required
                  className={fieldClass}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="additionalName">{t("additionalNameLabel")}</Label>
                <Input
                  id="additionalName"
                  value={formData.additionalName}
                  onChange={(e) => handleChange("additionalName", e.target.value)}
                  className={fieldClass}
                />
              </div>
            </div>

            {/* Gender */}
            <div className="space-y-2">
              <Label id="gender-label">{t("genderLabel")}</Label>
              <div
                role="radiogroup"
                aria-labelledby="gender-label"
                className="grid grid-cols-2 gap-3"
              >
                {(["male", "female"] as const).map((value) => {
                  const selected = formData.gender === value;
                  return (
                    <Button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      variant={selected ? "default" : "outline"}
                      onClick={() => handleChange("gender", value)}
                      className={cn(
                        "h-11 w-full justify-center rounded-xl",
                        selected ? "font-semibold shadow-sm" : "bg-muted/40 shadow-none",
                      )}
                    >
                      {selected && <Check className="size-4" />}
                      {value === "male" ? t("genderMale") : t("genderFemale")}
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>
        </FormSectionCard>

        {/* Section 2: Contact numbers (read-only for students) */}
        <FormSectionCard
          title={t("contactInfo")}
          description={t("contactInfoSubtitle")}
          icon={Phone}
          className="rounded-3xl"
        >
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <ReadOnlyPhone
                icon={Phone}
                label={t("phoneNumberLabel")}
                code={formData.phoneCode}
                number={formData.phoneNumber}
                emptyLabel={t("notSet")}
              />
              <ReadOnlyPhone
                icon={Users}
                label={t("parentPhoneNumberLabel")}
                code={formData.guardianPhoneCode}
                number={formData.parentPhoneNumber}
                emptyLabel={t("notSet")}
              />
            </div>
            <p className="flex items-start gap-2 rounded-xl bg-primary/5 p-3 text-xs leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <span>{t("phoneReadOnlyNote")}</span>
            </p>
          </div>
        </FormSectionCard>

        {/* Section 3: Academic & Location Information */}
        <FormSectionCard
          title={t("academicAndLocation")}
          description={t("academicAndLocationSubtitle")}
          icon={MapPin}
          className="rounded-3xl"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-sm:gap-3">
            {/* State / Governorate */}
            <div className="space-y-2">
              <Label htmlFor="governorateId">{t("stateLabel")}</Label>
              <Select
                value={formData.governorateId}
                // Radix reports "" while the saved value is not in the (still loading) list;
                // ignoring it keeps the student's governorate instead of wiping it.
                onValueChange={(val) => val && handleChange("governorateId", val)}
              >
                <SelectTrigger id="governorateId" className={selectTriggerClass}>
                  <SelectValue placeholder={t("stateLabel")} />
                </SelectTrigger>
                <SelectContent>
                  {optionsData?.governorates?.map((g) => (
                    <SelectItem key={g.id} value={String(g.id)}>
                      {optionName(g.name, locale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Educational Stage */}
            <div className="space-y-2">
              <Label htmlFor="educationalStageId">{t("gradeLabel")}</Label>
              <Select
                value={formData.educationalStageId}
                onValueChange={(val) => val && handleChange("educationalStageId", val)}
              >
                <SelectTrigger id="educationalStageId" className={selectTriggerClass}>
                  <SelectValue placeholder={t("gradeLabel")} />
                </SelectTrigger>
                <SelectContent>
                  {optionsData?.educational_stages?.map((stage) => (
                    <SelectItem key={stage.id} value={String(stage.id)}>
                      {optionName(stage.name, locale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </FormSectionCard>

        {/* Section 4: Account Security and Password Change */}
        <FormSectionCard
          title={t("accountSecurity")}
          description={t("accountSecuritySubtitle")}
          icon={ShieldCheck}
          className="rounded-3xl"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-sm:gap-3">
            {/* Current Password */}
            <div className="space-y-2">
              <Label htmlFor="currentPassword">{t("currentPasswordLabel")}</Label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                placeholder={t("currentPasswordLabel")}
                value={formData.currentPassword || ""}
                onChange={(e) => handleChange("currentPassword", e.target.value)}
                dir="ltr"
                className={fieldClass}
              />
            </div>

            {/* New Password */}
            <div className="space-y-2">
              <Label htmlFor="password">{t("passwordLabel")}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                placeholder={t("passwordPlaceholder")}
                value={formData.password || ""}
                onChange={(e) => handleChange("password", e.target.value)}
                dir="ltr"
                className={fieldClass}
              />
            </div>

            {/* Confirm New Password */}
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">{t("confirmPasswordLabel")}</Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder={t("confirmPasswordPlaceholder")}
                value={formData.confirmPassword || ""}
                onChange={(e) => handleChange("confirmPassword", e.target.value)}
                dir="ltr"
                className={fieldClass}
              />
            </div>
          </div>
        </FormSectionCard>

        {/* Action Buttons: save is the main action (full width on phones); reset only matters
            once something has changed. */}
        <div className="flex items-center justify-end gap-3 pt-2 max-sm:flex-col-reverse max-sm:items-stretch max-sm:gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={handleReset}
            disabled={isSubmitting || !isDirty}
            className="gap-1.5 rounded-xl max-sm:h-11"
          >
            <RotateCcw className="size-4" />
            <span>{t("resetChanges")}</span>
          </Button>

          <Button
            type="submit"
            disabled={isSubmitting || !isDirty}
            className="gap-1.5 min-w-40 rounded-xl shadow-sm max-sm:h-12 max-sm:text-base"
          >
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Check className="size-4" />
            )}
            <span>{t("saveChanges")}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
