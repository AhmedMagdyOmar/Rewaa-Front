"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AssistantItem, AssistantPermission } from "@/types/settings";
import type { CustomAxiosError } from "@/lib/apiClient";
import { getErrorMessage } from "@/lib/api-utils";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Loader2 } from "lucide-react";

interface AssistantDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assistantToEdit?: AssistantItem | null;
  /** Must reject on failure so the dialog stays open and shows the errors. */
  onSave: (
    assistant: Omit<AssistantItem, "id" | "authorities" | "isActive"> & {
      id?: string;
      password?: string;
      passwordConfirmation?: string;
    },
  ) => Promise<void>;
}

const PERMISSION_KEYS: AssistantPermission[] = [
  "manage-courses",
  "manage-exams-and-questions",
  "manage-students",
  "manage-billing",
];

export function AssistantDialog({
  open,
  onOpenChange,
  assistantToEdit,
  onSave,
}: AssistantDialogProps) {
  const t = useTranslations("settings.assistants.dialog");

  const [name, setName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectedPermissions, setSelectedPermissions] = useState<AssistantPermission[]>([]);

  const [prevAssistant, setPrevAssistant] = useState<AssistantItem | null | undefined>(undefined);
  const [prevOpen, setPrevOpen] = useState(false);

  if (open !== prevOpen || assistantToEdit !== prevAssistant) {
    setPrevOpen(open);
    setPrevAssistant(assistantToEdit);
    if (assistantToEdit) {
      setName(assistantToEdit.name || "");
      setNationalId(assistantToEdit.nationalId || "");
      setPhone(assistantToEdit.phone || "");
      setEmail(assistantToEdit.email || "");
      setPassword("");
      setPasswordConfirmation("");
      setSelectedPermissions(assistantToEdit.permissions || []);
    } else {
      setName("");
      setNationalId("");
      setPhone("");
      setEmail("");
      setPassword("");
      setPasswordConfirmation("");
      setSelectedPermissions([]);
    }
    setFieldErrors({});
    setFormError(null);
  }

  const togglePermission = (perm: AssistantPermission) => {
    setSelectedPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const passwordMismatch = !!password && password !== passwordConfirmation;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !name.trim() ||
      (nationalId.length > 0 && nationalId.length !== 14) ||
      selectedPermissions.length === 0
    )
      return;
    if (passwordMismatch) return;

    setSubmitting(true);
    setFieldErrors({});
    setFormError(null);
    try {
      await onSave({
        id: assistantToEdit?.id,
        name: name.trim(),
        nationalId: nationalId.trim(),
        email: email.trim(),
        phone: phone.trim(),
        permissions: selectedPermissions,
        password: password || undefined,
        passwordConfirmation: password ? passwordConfirmation : undefined,
      });
      onOpenChange(false);
    } catch (err: unknown) {
      const axiosErr = err as CustomAxiosError & {
        response?: { data?: { errors?: Record<string, string[]> } };
      };
      const backendErrors = axiosErr?.validationErrors || axiosErr?.response?.data?.errors;
      if (backendErrors && Object.keys(backendErrors).length > 0) {
        const mapped: Record<string, string> = {};
        for (const [key, msgs] of Object.entries(backendErrors)) {
          const field = key.split(".")[0];
          if (!mapped[field] && msgs?.[0]) mapped[field] = msgs[0];
        }
        setFieldErrors(mapped);
      } else {
        setFormError(getErrorMessage(err) || t("saveError"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fieldError = (...keys: string[]) => {
    const key = keys.find((k) => fieldErrors[k]);
    return key ? <p className="text-[11px] text-destructive">{fieldErrors[key]}</p> : null;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{assistantToEdit ? t("titleEdit") : t("titleAdd")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="assistant-name">{t("nameLabel")}</Label>
            <Input
              id="assistant-name"
              required
              placeholder={t("namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {fieldError("full_name")}
          </div>

          {/* National ID */}
          <div className="space-y-2">
            <Label htmlFor="assistant-national-id">{t("nationalIdLabel")}</Label>
            <Input
              id="assistant-national-id"
              maxLength={14}
              pattern="(\d{14})?"
              dir="ltr"
              placeholder={t("nationalIdPlaceholder")}
              value={nationalId}
              onChange={(e) => setNationalId(e.target.value.replace(/\D/g, "").slice(0, 14))}
              className="font-mono rtl:text-end"
            />
            {nationalId && nationalId.length !== 14 && (
              <p className="text-[11px] text-destructive">{t("nationalIdError")}</p>
            )}
            {fieldError("national_id")}
          </div>

          {/* Email */}
          <div className="space-y-2">
            <Label htmlFor="assistant-email">{t("emailLabel")}</Label>
            <Input
              id="assistant-email"
              type="email"
              required
              dir="ltr"
              placeholder={t("emailPlaceholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rtl:text-end"
            />
            {fieldError("email")}
          </div>

          {/* Phone Number */}
          <div className="space-y-2">
            <Label htmlFor="assistant-phone">{t("phoneLabel")}</Label>
            <Input
              id="assistant-phone"
              type="tel"
              required
              dir="ltr"
              placeholder={t("phonePlaceholder")}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="rtl:text-end font-mono"
            />
            {fieldError("phone", "phone_code")}
          </div>

          {/* Password */}
          <div className="space-y-2">
            <Label htmlFor="assistant-password">{t("passwordLabel")}</Label>
            <Input
              id="assistant-password"
              type="password"
              required={!assistantToEdit}
              placeholder={
                assistantToEdit ? t("passwordEditPlaceholder") : t("passwordPlaceholder")
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {fieldError("password")}
          </div>

          {/* Password confirmation */}
          <div className="space-y-2">
            <Label htmlFor="assistant-password-confirmation">
              {t("passwordConfirmationLabel")}
            </Label>
            <Input
              id="assistant-password-confirmation"
              type="password"
              required={!assistantToEdit}
              placeholder={t("passwordConfirmationPlaceholder")}
              value={passwordConfirmation}
              onChange={(e) => setPasswordConfirmation(e.target.value)}
            />
            {passwordMismatch && (
              <p className="text-[11px] text-destructive">{t("passwordMismatch")}</p>
            )}
          </div>

          {/* Permissions Checkbox List */}
          <div className="space-y-2">
            <Label>{t("permissionsLabel")}</Label>
            <div className="space-y-2 border rounded-lg p-3 bg-muted/10">
              {PERMISSION_KEYS.map((perm) => {
                const checked = selectedPermissions.includes(perm);
                return (
                  <div key={perm} className="flex items-center gap-2">
                    <Checkbox
                      id={`perm-${perm}`}
                      checked={checked}
                      onCheckedChange={() => togglePermission(perm)}
                    />
                    <label
                      htmlFor={`perm-${perm}`}
                      className="text-xs font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                    >
                      {t(`permissions.${perm}`)}
                    </label>
                  </div>
                );
              })}
            </div>
            {selectedPermissions.length === 0 && (
              <p className="text-[11px] text-destructive">{t("permissionsError")}</p>
            )}
            {fieldError("permissions", "role_ids")}
          </div>

          {formError && <p className="text-xs text-destructive">{formError}</p>}

          <DialogFooter className="gap-2 sm:gap-0 pt-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              disabled={
                submitting ||
                !name.trim() ||
                !email.trim() ||
                (nationalId.length > 0 && nationalId.length !== 14) ||
                selectedPermissions.length === 0 ||
                passwordMismatch
              }
            >
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
