/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { Link, useRouter } from "@/i18n/routing";
import { PRIVACY_POLICY_URL, TERMS_URL } from "@/lib/legal-links";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  LockKeyhole,
  type LucideIcon,
  Phone,
  UserPlus,
  UserRound,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import * as z from "zod";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getErrorMessage } from "@/lib/api-utils";
import { StudentRegisterPayload, authService } from "@/lib/api/auth-service";
import { queryKeys } from "@/lib/api/queryKeys";
import { redirectQuery, sanitizeRedirectPath } from "@/lib/safe-redirect";

interface FormState {
  first_name: string;
  father_name: string;
  family_name: string;
  additional_name: string;
  phone_code: string;
  phone: string;
  guardian_phone_code: string;
  guardian_phone: string;
  gender: "male" | "female";
  country_id: string;
  governorate_id: string;
  educational_stage_id: string;
  password: string;
  password_confirmation: string;
}

/** A titled group of fields, so the long form reads as a few short steps. */
function FormSection({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-border/60 bg-muted/15 p-3.5 sm:p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-4" />
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function StudentRegisterPage() {
  const t = useTranslations("auth.register");
  const tVal = useTranslations("validation");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState<FormState>({
    first_name: "",
    father_name: "",
    family_name: "",
    additional_name: "",
    phone_code: "+20",
    phone: "",
    guardian_phone_code: "+20",
    guardian_phone: "",
    gender: "male",
    country_id: "",
    governorate_id: "",
    educational_stage_id: "",
    password: "",
    password_confirmation: "",
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const registerSchema = useMemo(
    () =>
      z
        .object({
          first_name: z.string().min(2, tVal("minTwoChars")).max(100),
          father_name: z.string().max(100).optional(),
          family_name: z.string().min(2, tVal("minTwoChars")).max(100),
          additional_name: z.string().max(100).optional(),
          phone_code: z.string().default("+20"),
          phone: z
            .string()
            .min(1, tVal("phoneRequired"))
            .refine((val) => !val || /^[0-9+\s-]{8,15}$/.test(val), tVal("invalidPhone")),
          guardian_phone_code: z.string().default("+20"),
          guardian_phone: z
            .string()
            .min(1, tVal("phoneRequired"))
            .refine((val) => !val || /^[0-9+\s-]{8,15}$/.test(val), tVal("invalidPhone")),
          gender: z.enum(["male", "female"]),
          country_id: z.string().min(1, tVal("required")),
          governorate_id: z.string().min(1, tVal("required")),
          educational_stage_id: z.string().min(1, tVal("required")),
          password: z.string().min(8, tVal("passwordMin8")),
          password_confirmation: z.string().min(8, tVal("passwordMin8")),
        })
        .refine((data) => data.password === data.password_confirmation, {
          message: tVal("passwordsDoNotMatch"),
          path: ["password_confirmation"],
        }),
    [tVal],
  );

  const [isMounted, setIsMounted] = useState(false);

  const [redirectPath, setRedirectPath] = useState<string | null>(null);

  useEffect(() => {
    setIsMounted(true);
    setRedirectPath(
      sanitizeRedirectPath(new URLSearchParams(window.location.search).get("redirect")),
    );
  }, []);

  // Fetch registration lookup options
  const selectedCountryId = formData.country_id ? Number(formData.country_id) : undefined;
  const { data: optionsData, isLoading: isLoadingOptionsQuery } = useQuery({
    queryKey: queryKeys.website.authOptions(selectedCountryId),
    queryFn: () =>
      authService.getRegisterOptions({
        country_id: selectedCountryId,
      }),
    staleTime: 1000 * 60 * 5,
  });

  const isLoadingOptions = isMounted ? isLoadingOptionsQuery : false;

  // Auto-select Egypt or first country if none selected
  useEffect(() => {
    if (optionsData?.countries?.length && !formData.country_id) {
      const egypt = optionsData.countries.find((c) => {
        const code = c.country_code ? c.country_code.replace(/^\+/, "") : "";
        const arName = c.name?.ar || "";
        const enName = c.name?.en || "";
        return code === "20" || arName.includes("مصر") || enName.toLowerCase().includes("egypt");
      });
      const selected = egypt || optionsData.countries[0];
      setFormData((prev) => ({
        ...prev,
        country_id: String(selected.id),
      }));
    }
  }, [optionsData?.countries, formData.country_id]);

  // Pre-select Qalyubia once. Only runs after a country is chosen so the governorates list
  // belongs to that country's query; the flag is set only when the default is applied.
  const defaultGovernorateApplied = useRef(false);
  useEffect(() => {
    if (
      defaultGovernorateApplied.current ||
      !formData.country_id ||
      formData.governorate_id ||
      !optionsData?.governorates?.length
    ) {
      return;
    }
    const qalyubia = optionsData.governorates.find(
      (g) =>
        (g.name?.en || "").toLowerCase().includes("qalyub") ||
        (g.name?.ar || "").includes("القليوبية"),
    );
    if (!qalyubia) return;
    defaultGovernorateApplied.current = true;
    setFormData((prev) =>
      prev.governorate_id ? prev : { ...prev, governorate_id: String(qalyubia.id) },
    );
  }, [optionsData?.governorates, formData.country_id, formData.governorate_id]);

  const handleChange = (field: keyof FormState, value: string) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };
      if (field === "country_id" && value !== prev.country_id) {
        updated.governorate_id = "";
      }
      return updated;
    });

    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    const validationResult = registerSchema.safeParse(formData);
    if (!validationResult.success) {
      const errors: Record<string, string> = {};
      for (const issue of validationResult.error.issues) {
        const fieldName = String(issue.path[0]);
        if (!errors[fieldName]) {
          errors[fieldName] = issue.message;
        }
      }
      setFieldErrors(errors);
      return;
    }

    const payload: StudentRegisterPayload = {
      first_name: formData.first_name.trim(),
      father_name: formData.father_name.trim() || undefined,
      family_name: formData.family_name.trim(),
      additional_name: formData.additional_name.trim() || undefined,
      phone_code: "+20",
      phone: formData.phone.trim(),
      guardian_phone_code: "+20",
      guardian_phone: formData.guardian_phone.trim(),
      gender: formData.gender,
      country_id: Number(formData.country_id),
      governorate_id: Number(formData.governorate_id),
      educational_stage_id: Number(formData.educational_stage_id),
      password: formData.password,
      password_confirmation: formData.password_confirmation,
    };

    setIsSubmitting(true);
    try {
      await authService.studentRegister(payload);

      await queryClient.invalidateQueries({
        queryKey: queryKeys.student.profile(),
      });

      toast.success(t("registerSuccess"));
      router.push(redirectPath ?? "/student-dashboard");
      router.refresh();
    } catch (err) {
      const axiosErr = err as {
        validationErrors?: Record<string, string[]>;
        response?: { data?: { errors?: Record<string, string[]> } };
      };
      const backendErrors = axiosErr?.validationErrors || axiosErr?.response?.data?.errors;

      if (backendErrors && typeof backendErrors === "object") {
        const mappedErrors: Record<string, string> = {};
        for (const [key, msgs] of Object.entries(backendErrors)) {
          if (Array.isArray(msgs) && msgs.length > 0) {
            mappedErrors[key] = msgs[0];
          }
        }
        setFieldErrors(mappedErrors);
      }

      const friendlyMsg = getErrorMessage(err);
      setErrorMessage(friendlyMsg || tCommon("genericError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const getLocalizedName = useCallback(
    (names: Record<string, string> | undefined) => {
      if (!names) return "";
      return names[locale] || names["ar"] || names["en"] || Object.values(names)[0] || "";
    },
    [locale],
  );

  return (
    <div className="w-full max-w-2xl py-2 sm:py-3 my-auto">
      <Card className="w-full relative bg-white text-foreground rounded-2xl shadow-2xl border border-white/20 overflow-hidden">
        {isSubmitting && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/60 backdrop-blur-[2px] rounded-2xl animate-in fade-in">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-sm font-semibold text-foreground">{t("submitText")}...</p>
            </div>
          </div>
        )}

        <CardHeader className="items-center text-center pb-2 pt-6 sm:pt-8">
          <span className="mx-auto mb-2 hidden size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary lg:flex">
            <UserPlus className="size-6" />
          </span>
          <CardTitle className="text-2xl sm:text-3xl font-bold tracking-tight">
            {t("title")}
          </CardTitle>
        </CardHeader>

        <CardContent className="px-4 sm:px-6 pb-4">
          {errorMessage && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={onSubmit} className="space-y-5">
            {/* Section 1: Personal Info */}
            <FormSection icon={UserRound} title={t("sections.personal")}>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="first_name">
                    {t("firstNameLabel")} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="first_name"
                    value={formData.first_name}
                    onChange={(e) => handleChange("first_name", e.target.value)}
                    placeholder={t("firstNamePlaceholder")}
                    className={fieldErrors.first_name ? "border-destructive" : ""}
                  />
                  {fieldErrors.first_name && (
                    <p className="text-xs text-destructive">{fieldErrors.first_name}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="father_name">{t("fatherNameLabel")}</Label>
                  <Input
                    id="father_name"
                    value={formData.father_name}
                    onChange={(e) => handleChange("father_name", e.target.value)}
                    placeholder={t("fatherNamePlaceholder")}
                  />
                  {fieldErrors.father_name && (
                    <p className="text-xs text-destructive">{fieldErrors.father_name}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="family_name">
                    {t("lastNameLabel")} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="family_name"
                    value={formData.family_name}
                    onChange={(e) => handleChange("family_name", e.target.value)}
                    placeholder={t("lastNamePlaceholder")}
                    className={fieldErrors.family_name ? "border-destructive" : ""}
                  />
                  {fieldErrors.family_name && (
                    <p className="text-xs text-destructive">{fieldErrors.family_name}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="additional_name">{t("additionalNameLabel")}</Label>
                  <Input
                    id="additional_name"
                    value={formData.additional_name}
                    onChange={(e) => handleChange("additional_name", e.target.value)}
                    placeholder={t("additionalNamePlaceholder")}
                  />
                  {fieldErrors.additional_name && (
                    <p className="text-xs text-destructive">{fieldErrors.additional_name}</p>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>{t("genderLabel")}</Label>
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    type="button"
                    variant={formData.gender === "male" ? "default" : "outline"}
                    className={`w-full justify-center h-11 rounded-xl ${
                      formData.gender === "male" ? "shadow-sm font-semibold" : ""
                    }`}
                    onClick={() => handleChange("gender", "male")}
                  >
                    {t("male")}
                  </Button>
                  <Button
                    type="button"
                    variant={formData.gender === "female" ? "default" : "outline"}
                    className={`w-full justify-center h-11 rounded-xl ${
                      formData.gender === "female" ? "shadow-sm font-semibold" : ""
                    }`}
                    onClick={() => handleChange("gender", "female")}
                  >
                    {t("female")}
                  </Button>
                </div>
                {fieldErrors.gender && (
                  <p className="text-xs text-destructive">{fieldErrors.gender}</p>
                )}
              </div>
            </FormSection>

            {/* Section 2: Contact Details */}
            <FormSection icon={Phone} title={t("sections.contact")}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="phone">
                    {t("phoneLabel")} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => handleChange("phone", e.target.value)}
                    disabled={isSubmitting}
                    required
                    placeholder={t("phonePlaceholder")}
                    className={`font-mono ${fieldErrors.phone ? "border-destructive" : ""}`}
                    dir="ltr"
                  />
                  {fieldErrors.phone && (
                    <p className="text-xs text-destructive">{fieldErrors.phone}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="guardian_phone">
                    {t("guardianPhoneLabel")} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="guardian_phone"
                    type="tel"
                    value={formData.guardian_phone}
                    onChange={(e) => handleChange("guardian_phone", e.target.value)}
                    disabled={isSubmitting}
                    required
                    placeholder={t("guardianPhonePlaceholder")}
                    className={`font-mono ${fieldErrors.guardian_phone ? "border-destructive" : ""}`}
                    dir="ltr"
                  />
                  {fieldErrors.guardian_phone && (
                    <p className="text-xs text-destructive">{fieldErrors.guardian_phone}</p>
                  )}
                </div>
              </div>
            </FormSection>

            {/* Section 3: Academic Stage & Location */}
            <FormSection icon={GraduationCap} title={t("sections.study")}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Governorate */}
                <div className="space-y-1.5">
                  <Label htmlFor="governorate_id">
                    {t("governorateLabel")} <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={formData.governorate_id}
                    onValueChange={(val) => handleChange("governorate_id", val)}
                    disabled={isLoadingOptions}
                  >
                    <SelectTrigger
                      id="governorate_id"
                      className={fieldErrors.governorate_id ? "border-destructive" : ""}
                    >
                      <SelectValue placeholder={t("selectGovernorate")} />
                    </SelectTrigger>
                    <SelectContent>
                      {optionsData?.governorates?.map((gov) => (
                        <SelectItem key={gov.id} value={String(gov.id)}>
                          {getLocalizedName(gov.name)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldErrors.governorate_id && (
                    <p className="text-xs text-destructive">{fieldErrors.governorate_id}</p>
                  )}
                </div>

                {/* Educational Stage */}
                <div className="space-y-1.5">
                  <Label htmlFor="educational_stage_id">
                    {t("stageLabel")} <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={formData.educational_stage_id}
                    onValueChange={(val) => handleChange("educational_stage_id", val)}
                    disabled={isLoadingOptions}
                  >
                    <SelectTrigger
                      id="educational_stage_id"
                      className={fieldErrors.educational_stage_id ? "border-destructive" : ""}
                    >
                      <SelectValue placeholder={t("selectStage")} />
                    </SelectTrigger>
                    <SelectContent>
                      {optionsData?.educational_stages?.map((stage) => (
                        <SelectItem key={stage.id} value={String(stage.id)}>
                          {getLocalizedName(stage.name)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldErrors.educational_stage_id && (
                    <p className="text-xs text-destructive">{fieldErrors.educational_stage_id}</p>
                  )}
                </div>
              </div>
            </FormSection>

            {/* Section 4: Password & Security */}
            <FormSection icon={LockKeyhole} title={t("sections.security")}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="password">
                    {t("passwordLabel")} <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={formData.password}
                      onChange={(e) => handleChange("password", e.target.value)}
                      placeholder={t("passwordPlaceholder")}
                      className={`pe-10 ${fieldErrors.password ? "border-destructive" : ""}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-xs text-destructive">{fieldErrors.password}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password_confirmation">
                    {t("confirmPasswordLabel")} <span className="text-destructive">*</span>
                  </Label>
                  <div className="relative">
                    <Input
                      id="password_confirmation"
                      type={showConfirmPassword ? "text" : "password"}
                      value={formData.password_confirmation}
                      onChange={(e) => handleChange("password_confirmation", e.target.value)}
                      placeholder={t("passwordPlaceholder")}
                      className={`pe-10 ${
                        fieldErrors.password_confirmation ? "border-destructive" : ""
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      tabIndex={-1}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password_confirmation && (
                    <p className="text-xs text-destructive">{fieldErrors.password_confirmation}</p>
                  )}
                </div>
              </div>
            </FormSection>

            {/* Terms notice */}
            <p className="text-xs text-muted-foreground text-center leading-relaxed">
              {t("termsNotice")}{" "}
              <a href={TERMS_URL} className="text-primary underline hover:text-primary/80">
                {t("termsOfService")}
              </a>{" "}
              &{" "}
              <a href={PRIVACY_POLICY_URL} className="text-primary underline hover:text-primary/80">
                {t("privacyPolicy")}
              </a>
            </p>

            {/* Submit Button */}
            <Button
              type="submit"
              className="w-full h-10 text-sm font-semibold gap-2 shadow-sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t("submitText")}...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{t("submitText")}</span>
                </>
              )}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="justify-center border-t bg-muted/20 py-3 text-center">
          <p className="text-sm text-muted-foreground">
            {t("alreadyHaveAccount")}{" "}
            <Link
              href={`/auth/login${redirectQuery(redirectPath)}`}
              className="font-semibold text-primary hover:underline transition-colors"
            >
              {t("signIn")}
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
