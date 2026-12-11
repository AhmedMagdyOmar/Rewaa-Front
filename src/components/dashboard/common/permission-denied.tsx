"use client";

import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";

/** Shown when a page query is rejected with HTTP 403. */
export function PermissionDenied({ className }: { className?: string }) {
  const t = useTranslations("common.permissionDenied");

  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-12 text-center ${className ?? ""}`}
    >
      <ShieldAlert className="size-10 text-muted-foreground" aria-hidden="true" />
      <h2 className="text-lg font-semibold">{t("title")}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{t("description")}</p>
    </div>
  );
}
