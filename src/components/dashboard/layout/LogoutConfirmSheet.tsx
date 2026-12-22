"use client";

import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";

/** "Log out?" confirmation shared by every logout entry point (menus, sidebar, More sheets). */
export function LogoutConfirmSheet({
  open,
  onOpenChange,
  onConfirm,
  pending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  pending: boolean;
}) {
  const t = useTranslations("nav");
  return (
    <ConfirmSheet
      open={open}
      onOpenChange={onOpenChange}
      tone="destructive"
      icon={<LogOut className="rtl:rotate-180" />}
      title={t("logoutConfirm.title")}
      description={t("logoutConfirm.description")}
      confirmLabel={t("logout")}
      pendingLabel={t("loggingOut")}
      cancelLabel={t("logoutConfirm.cancel")}
      onConfirm={onConfirm}
      pending={pending}
    />
  );
}
