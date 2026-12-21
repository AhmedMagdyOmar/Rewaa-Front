"use client";

import { resolveErrorMessage } from "@/lib/api-utils";
import * as React from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff, KeyRound, Loader2, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormSectionCard } from "@/components/ui/form-section-card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpdatePasswordMutation } from "@/hooks/use-profile";

function PasswordField({
  id,
  label,
  placeholder,
  value,
  onChange,
  icon: Icon,
  autoComplete,
  disabled,
  hint,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  icon: React.ElementType;
  autoComplete: string;
  disabled: boolean;
  hint?: string;
}) {
  const t = useTranslations("providerProfile.security");
  const [visible, setVisible] = React.useState(false);

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm font-medium">
        {label} <span className="text-destructive">*</span>
      </Label>
      <div className="relative">
        <Icon className="absolute start-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="h-11 rounded-xl bg-muted/40 ps-10 pe-11 shadow-none focus-visible:bg-background"
          required
          disabled={disabled}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          aria-pressed={visible}
          className="absolute end-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ProfileSecurityTab() {
  const t = useTranslations("providerProfile.security");
  const updatePasswordMutation = useUpdatePasswordMutation();

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const isPending = updatePasswordMutation.isPending;
  const canSubmit = !!currentPassword && !!newPassword && !!confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentPassword) {
      toast.error(t("errors.currentRequired"));
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      toast.error(t("errors.passwordMinLength"));
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(t("errors.passwordsMismatch"));
      return;
    }
    if (newPassword === currentPassword) {
      toast.error(t("errors.passwordMustBeDifferent"));
      return;
    }

    try {
      await updatePasswordMutation.mutateAsync({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });

      toast.success(t("successToast"));

      // Reset fields
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: unknown) {
      const errorMsg = resolveErrorMessage(err, t("errors.updateFailed"));
      toast.error(errorMsg);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <FormSectionCard
        title={t("title")}
        description={t("subtitle")}
        icon={ShieldCheck}
        className="rounded-3xl"
      >
        <div className="max-w-xl space-y-4">
          <PasswordField
            id="current_password"
            label={t("fields.currentLabel")}
            placeholder={t("fields.currentPlaceholder")}
            value={currentPassword}
            onChange={setCurrentPassword}
            icon={Lock}
            autoComplete="current-password"
            disabled={isPending}
          />
          <PasswordField
            id="new_password"
            label={t("fields.newLabel")}
            placeholder={t("fields.newPlaceholder")}
            value={newPassword}
            onChange={setNewPassword}
            icon={KeyRound}
            autoComplete="new-password"
            disabled={isPending}
            hint={t("fields.passwordRequirements")}
          />
          <PasswordField
            id="confirm_password"
            label={t("fields.confirmLabel")}
            placeholder={t("fields.confirmPlaceholder")}
            value={confirmPassword}
            onChange={setConfirmPassword}
            icon={KeyRound}
            autoComplete="new-password"
            disabled={isPending}
          />
        </div>

        {/* Form Actions */}
        <div className="mt-6 flex items-center justify-end gap-3 border-t pt-5 max-sm:mt-5 max-sm:pt-4">
          <Button
            type="submit"
            disabled={isPending || !canSubmit}
            className="min-w-40 gap-2 rounded-xl shadow-sm max-sm:h-12 max-sm:w-full max-sm:text-base"
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ShieldCheck className="size-4" />
            )}
            <span>{isPending ? t("updating") : t("updatePassword")}</span>
          </Button>
        </div>
      </FormSectionCard>
    </form>
  );
}
