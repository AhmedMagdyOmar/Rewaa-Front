"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { BackendPaymentAccount } from "@/types/api-contracts";
import type { PaymentAccountType, StorePaymentAccountData } from "@/lib/api/billing-service";

export const PAYMENT_ACCOUNT_TYPES: PaymentAccountType[] = [
  "vodafone_cash",
  "instapay",
  "bank_account",
  "other",
];

type FormState = {
  type: PaymentAccountType;
  name_ar: string;
  name_en: string;
  account_number: string;
  instapay_username: string;
  payment_link: string;
  bank_name: string;
  account_holder_name: string;
  iban: string;
  swift_code: string;
  branch_name: string;
  instructions_ar: string;
  instructions_en: string;
  is_active: boolean;
};

const emptyForm: FormState = {
  type: "vodafone_cash",
  name_ar: "",
  name_en: "",
  account_number: "",
  instapay_username: "",
  payment_link: "",
  bank_name: "",
  account_holder_name: "",
  iban: "",
  swift_code: "",
  branch_name: "",
  instructions_ar: "",
  instructions_en: "",
  is_active: true,
};

function fromAccount(a: BackendPaymentAccount): FormState {
  const bank = a.bank_details;
  return {
    type: (PAYMENT_ACCOUNT_TYPES.includes(a.type as PaymentAccountType)
      ? a.type
      : "other") as PaymentAccountType,
    name_ar: a.account_name?.ar ?? "",
    name_en: a.account_name?.en ?? "",
    account_number: a.account_number ?? "",
    instapay_username: a.instapay_username ?? "",
    payment_link: a.payment_link ?? "",
    bank_name: bank?.bank_name ?? "",
    account_holder_name: bank?.account_holder_name ?? "",
    iban: bank?.iban ?? "",
    swift_code: bank?.swift_code ?? "",
    branch_name: bank?.branch_name ?? "",
    instructions_ar: a.instructions?.ar ?? "",
    instructions_en: a.instructions?.en ?? "",
    is_active: a.is_active,
  };
}

// Backend error keys (e.g. "account_name.ar") -> form field keys.
const ERROR_KEY_MAP: Record<string, keyof FormState> = {
  "account_name.ar": "name_ar",
  "account_name.en": "name_en",
  "instructions.ar": "instructions_ar",
  "instructions.en": "instructions_en",
  account_name: "name_en",
  instructions: "instructions_en",
};

export function mapServerErrors(
  errors?: Record<string, string[]>,
): Partial<Record<string, string>> {
  const out: Partial<Record<string, string>> = {};
  for (const [key, msgs] of Object.entries(errors ?? {})) {
    const field = ERROR_KEY_MAP[key] ?? key;
    if (!out[field] && msgs?.[0]) out[field] = msgs[0];
  }
  return out;
}

interface PaymentAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountToEdit?: BackendPaymentAccount | null;
  isSaving: boolean;
  serverErrors: Partial<Record<string, string>>;
  onClearServerErrors: () => void;
  onSave: (data: StorePaymentAccountData) => void;
}

export function PaymentAccountDialog({
  open,
  onOpenChange,
  accountToEdit,
  isSaving,
  serverErrors,
  onClearServerErrors,
  onSave,
}: PaymentAccountDialogProps) {
  const t = useTranslations("settings.paymentAccounts");
  const [form, setForm] = useState<FormState>(emptyForm);
  const [clientErrors, setClientErrors] = useState<Partial<Record<string, string>>>({});
  const [prevOpen, setPrevOpen] = useState(false);
  const [prevAccount, setPrevAccount] = useState<BackendPaymentAccount | null | undefined>(
    undefined,
  );

  if (open !== prevOpen || accountToEdit !== prevAccount) {
    setPrevOpen(open);
    setPrevAccount(accountToEdit);
    setForm(accountToEdit ? fromAccount(accountToEdit) : emptyForm);
    setClientErrors({});
  }

  const isEdit = !!accountToEdit;
  const errors = { ...serverErrors, ...clientErrors };

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setClientErrors((e) => ({ ...e, [key]: undefined }));
    onClearServerErrors();
  };

  const validate = (): boolean => {
    const e: Partial<Record<string, string>> = {};
    const required = t("validation.required");
    if (!form.name_ar.trim()) e.name_ar = required;
    if (!form.name_en.trim()) e.name_en = required;
    // Students are shown the account number at checkout, so it is always required here.
    if (!form.account_number.trim()) e.account_number = required;
    if (form.type === "bank_account") {
      if (!form.bank_name.trim()) e.bank_name = required;
      if (!form.account_holder_name.trim()) e.account_holder_name = required;
    }
    if (form.type === "instapay" && form.payment_link.trim()) {
      if (!/^https?:\/\//i.test(form.payment_link.trim())) {
        e.payment_link = t("validation.url");
      }
    }
    setClientErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    const opt = (v: string) => (v.trim() ? v.trim() : null);
    const isBank = form.type === "bank_account";
    const isInstapay = form.type === "instapay";
    onSave({
      type: form.type,
      account_name: { ar: form.name_ar.trim(), en: form.name_en.trim() },
      account_number: form.account_number.trim(),
      instapay_username: isInstapay ? opt(form.instapay_username) : null,
      payment_link: isInstapay ? opt(form.payment_link) : null,
      bank_name: isBank ? opt(form.bank_name) : null,
      account_holder_name: isBank ? opt(form.account_holder_name) : null,
      iban: isBank ? opt(form.iban) : null,
      swift_code: isBank ? opt(form.swift_code) : null,
      branch_name: isBank ? opt(form.branch_name) : null,
      instructions: { ar: form.instructions_ar.trim(), en: form.instructions_en.trim() },
      is_active: form.is_active,
    });
  };

  const field = (
    key: keyof FormState,
    label: string,
    opts: { placeholder?: string; ltr?: boolean; required?: boolean } = {},
  ) => (
    <div className="space-y-2">
      <Label htmlFor={`pa-${key}`}>
        {label}
        {opts.required && <span className="text-destructive"> *</span>}
      </Label>
      <Input
        id={`pa-${key}`}
        value={form[key] as string}
        placeholder={opts.placeholder}
        dir={opts.ltr ? "ltr" : undefined}
        aria-invalid={!!errors[key]}
        onChange={(e) => set(key, e.target.value as never)}
      />
      {errors[key] && <p className="text-xs text-destructive">{errors[key]}</p>}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? t("dialog.titleEdit") : t("dialog.titleAdd")}</DialogTitle>
          <DialogDescription>{t("dialog.description")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2" noValidate>
          <div className="space-y-2">
            <Label>{t("fields.type")}</Label>
            <Select
              value={form.type}
              disabled={isEdit}
              onValueChange={(v) => set("type", v as PaymentAccountType)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_ACCOUNT_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {t(`types.${type}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isEdit && <p className="text-xs text-muted-foreground">{t("fields.typeLocked")}</p>}
            {errors.type && <p className="text-xs text-destructive">{errors.type}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {field("name_ar", t("fields.nameAr"), {
              placeholder: t("fields.namePlaceholder"),
              required: true,
            })}
            {field("name_en", t("fields.nameEn"), {
              placeholder: t("fields.namePlaceholderEn"),
              required: true,
            })}
          </div>

          {field(
            "account_number",
            form.type === "bank_account" ? t("fields.accountNumber") : t("fields.numberOrAccount"),
            { ltr: true, required: true },
          )}

          {form.type === "instapay" && (
            <>
              {field("instapay_username", t("fields.instapayUsername"), { ltr: true })}
              {field("payment_link", t("fields.paymentLink"), {
                ltr: true,
                placeholder: "https://",
              })}
            </>
          )}

          {form.type === "bank_account" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {field("bank_name", t("fields.bankName"), { required: true })}
                {field("account_holder_name", t("fields.accountHolder"), { required: true })}
              </div>
              {field("iban", t("fields.iban"), { ltr: true })}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {field("swift_code", t("fields.swift"), { ltr: true })}
                {field("branch_name", t("fields.branch"))}
              </div>
            </>
          )}

          <div className="space-y-2">
            <Label htmlFor="pa-instructions_ar">{t("fields.instructionsAr")}</Label>
            <Textarea
              id="pa-instructions_ar"
              rows={2}
              value={form.instructions_ar}
              placeholder={t("fields.instructionsPlaceholder")}
              onChange={(e) => set("instructions_ar", e.target.value)}
            />
            {errors.instructions_ar && (
              <p className="text-xs text-destructive">{errors.instructions_ar}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="pa-instructions_en">{t("fields.instructionsEn")}</Label>
            <Textarea
              id="pa-instructions_en"
              rows={2}
              value={form.instructions_en}
              onChange={(e) => set("instructions_en", e.target.value)}
            />
            {errors.instructions_en && (
              <p className="text-xs text-destructive">{errors.instructions_en}</p>
            )}
          </div>

          <div className="flex items-start gap-3">
            <Checkbox
              id="pa-active"
              checked={form.is_active}
              onCheckedChange={(v) => set("is_active", v === true)}
            />
            <div className="space-y-0.5">
              <Label htmlFor="pa-active">{t("fields.active")}</Label>
              <p className="text-xs text-muted-foreground">{t("fields.activeHint")}</p>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("dialog.cancel")}
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="size-4 animate-spin" />}
              {t("dialog.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
