"use client";

import { InstallAppDialog } from "@/components/pwa/InstallAppDialog";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { cn } from "@/lib/utils";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

/**
 * Self-contained "Install app" tile (icon chip + label) for 3-per-row tile grids.
 * Renders nothing when already installed or on a device that cannot install.
 */
export function InstallAppTile({ className }: { className?: string }) {
  const t = useTranslations("pwa");
  const { isStandalone, isIos, isAndroid, canPrompt } = useInstallPrompt();
  const [open, setOpen] = useState(false);

  if (isStandalone || !(isIos || isAndroid || canPrompt)) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex flex-col items-center gap-2 rounded-2xl p-3 text-center outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
          className,
        )}
      >
        <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Download className="size-6" />
        </span>
        <span className="text-xs font-medium leading-tight">{t("tile")}</span>
      </button>
      <InstallAppDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
