"use client";

import { Button } from "@/components/ui/button";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { Download, Plus, Share, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

export const APK_PATH = "/downloads/rewaa.apk";

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
        {n}
      </span>
      <span className="flex items-center gap-1.5 text-sm">{children}</span>
    </li>
  );
}

function IosSteps() {
  const t = useTranslations("pwa");
  return (
    <ol className="space-y-3">
      <Step n={1}>
        {t("iosStep1")}
        <Share className="size-4 text-primary" aria-label={t("share")} />
      </Step>
      <Step n={2}>
        {t("iosStep2")}
        <Plus className="size-4 rounded-sm border border-current p-px text-primary" />
      </Step>
      <Step n={3}>{t("iosStep3")}</Step>
    </ol>
  );
}

function AndroidActions() {
  const t = useTranslations("pwa");
  const { canPrompt, prompt } = useInstallPrompt();
  return (
    <div className="space-y-3">
      {canPrompt ? (
        <Button className="w-full" onClick={() => void prompt()}>
          <Download />
          {t("installButton")}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">{t("androidManual")}</p>
      )}
      <Button asChild variant="outline" className="w-full">
        {/* Plain anchor: a file download, not a Next route. */}
        <a href={APK_PATH} download>
          <Smartphone />
          {t("apkLink")}
        </a>
      </Button>
    </div>
  );
}

/**
 * Platform-aware install instructions.
 * mode "auto": only what applies to the current device (dialog).
 * mode "all": Android + iPhone sections (public /install page).
 */
export function InstallInstructions({ mode = "auto" }: { mode?: "auto" | "all" }) {
  const t = useTranslations("pwa");
  const { isStandalone, isIos, isIosSafari, isAndroid, canPrompt } = useInstallPrompt();

  if (isStandalone) return <p className="text-sm text-muted-foreground">{t("installed")}</p>;

  if (mode === "all") {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="space-y-3 rounded-xl border p-4">
          <h2 className="font-bold">{t("androidTitle")}</h2>
          <AndroidActions />
        </section>
        <section className="space-y-3 rounded-xl border p-4">
          <h2 className="font-bold">{t("iphoneTitle")}</h2>
          <IosSteps />
        </section>
      </div>
    );
  }

  if (isIos) {
    return (
      <div className="space-y-3">
        {!isIosSafari && <p className="text-sm text-muted-foreground">{t("iosOpenInSafari")}</p>}
        <IosSteps />
      </div>
    );
  }
  if (isAndroid || canPrompt) {
    return (
      <div className="space-y-3">
        <AndroidActions />
        {isAndroid && <p className="text-xs text-muted-foreground">{t("apkHint")}</p>}
      </div>
    );
  }
  return <p className="text-sm text-muted-foreground">{t("desktopHint")}</p>;
}
