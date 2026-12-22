"use client";

import { THEME_BAR_COLORS } from "@/lib/theme-colors";
import { cn } from "@/lib/utils";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useSyncExternalStore } from "react";

const MODES = [
  { value: "light", icon: Sun },
  { value: "dark", icon: Moon },
  { value: "system", icon: Monitor },
] as const;

const subscribeNoop = () => () => {};

/** True after hydration: the stored theme is only known in the browser. */
function useMounted() {
  return useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
}

interface ThemeModeControlProps {
  className?: string;
  /** Stretch the three options over the available width (menus) instead of hugging them. */
  fullWidth?: boolean;
}

/** Light / dark / follow-the-system segmented control. */
export function ThemeModeControl({ className, fullWidth }: ThemeModeControlProps) {
  const t = useTranslations("common.theme");
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const current = mounted ? (theme ?? "system") : null;

  return (
    <div
      role="radiogroup"
      aria-label={t("label")}
      className={cn(
        "flex rounded-full bg-muted p-0.5 text-xs font-medium",
        fullWidth && "w-full",
        className,
      )}
    >
      {MODES.map(({ value, icon: Icon }) => {
        const active = current === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(value)}
            className={cn(
              "flex items-center justify-center gap-1 rounded-full px-2.5 py-1.5 transition-colors",
              fullWidth && "flex-1",
              active ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            <span>{t(value)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Keeps <meta name="theme-color"> on the theme actually shown, also when the user picked a
 *  theme different from the system one (the media-query variants only follow the system).
 *  While the dark launch screen is up (data-splash-active) the bar stays dark; AppSplashDismiss
 *  sets the theme's colour as the splash leaves. */
export function ThemeColorSync() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (resolvedTheme !== "light" && resolvedTheme !== "dark") return;
    if (document.documentElement.hasAttribute("data-splash-active")) return;
    const color = THEME_BAR_COLORS[resolvedTheme];
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute("content", color);
    });
  }, [resolvedTheme]);

  return null;
}
