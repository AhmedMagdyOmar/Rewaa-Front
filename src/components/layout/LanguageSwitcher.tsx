"use client";

import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePathname, useRouter } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { Check, ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

interface LanguageSwitcherProps {
  className?: string;
  variant?: "light" | "dark";
}

type Lang = { code: "ar" | "en"; short: string; name: string; hint: string };

// Each language is named in its own script (with the other script as a hint), so a student who
// lands on the wrong language can still find theirs.
const LANGS: Lang[] = [
  { code: "ar", short: "ع", name: "العربية", hint: "Arabic" },
  { code: "en", short: "EN", name: "English", hint: "الإنجليزية" },
];

/** The current language's letters (ع / EN); the Arabic letter is drawn larger to match EN. */
function LangCode({ lang, className }: { lang: Lang; className?: string }) {
  return (
    <span
      className={cn(
        "font-extrabold leading-none",
        lang.code === "ar" ? "text-[1.15em]" : "text-[0.85em] tracking-wide",
        className,
      )}
    >
      {lang.short}
    </span>
  );
}

function LangOption({ lang, active, large }: { lang: Lang; active: boolean; large?: boolean }) {
  return (
    <span className="flex w-full items-center gap-3">
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full",
          large ? "size-11 text-sm" : "size-8 text-xs",
          active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
        )}
      >
        <LangCode lang={lang} />
      </span>
      <span className="min-w-0 flex-1 text-start">
        <span className={cn("block font-semibold", large ? "text-base" : "text-sm")}>
          {lang.name}
        </span>
        <span className="block text-xs text-muted-foreground">{lang.hint}</span>
      </span>
      {active && <Check className={cn("shrink-0 text-primary", large ? "size-5" : "size-4")} />}
    </span>
  );
}

/**
 * Language switcher. Phones/tablets: a round button (like the notifications bell) that opens a
 * bottom sheet. Desktop: a button with the language's name that opens a menu. Choosing never
 * happens on a single stray tap, since switching flips the whole page direction.
 * The dark variant sits on the login pages' photo, next to their white chips.
 */
export function LanguageSwitcher({ className, variant = "light" }: LanguageSwitcherProps) {
  const t = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const current = LANGS.find((l) => l.code === locale) ?? LANGS[0];
  const isDark = variant === "dark";

  const changeLanguage = (code: Lang["code"]) => {
    setSheetOpen(false);
    if (code === locale) return;
    router.replace(pathname, { locale: code });
  };

  const darkChip =
    "inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90 backdrop-blur-sm transition-colors hover:bg-white/20 hover:text-white sm:text-sm";

  if (isMobile) {
    return (
      <>
        {isDark ? (
          <button
            type="button"
            aria-label={t("language")}
            className={cn(darkChip, "min-w-9 justify-center", className)}
            onClick={() => setSheetOpen(true)}
          >
            <LangCode lang={current} />
          </button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("language")}
            className={cn(
              "relative h-9 w-9 rounded-full text-sm text-foreground transition-transform active:scale-95",
              className,
            )}
            onClick={() => setSheetOpen(true)}
          >
            <LangCode lang={current} />
          </Button>
        )}
        <BottomSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          title={t("language")}
          closeLabel={t("close")}
        >
          <div className="space-y-2.5 px-4 pt-1 pb-[max(env(safe-area-inset-bottom),1.25rem)]">
            {LANGS.map((lang) => {
              const active = lang.code === current.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => changeLanguage(lang.code)}
                  className={cn(
                    "w-full rounded-2xl border p-3 transition-colors active:scale-[0.99]",
                    active
                      ? "border-primary/40 bg-primary/5 ring-1 ring-primary/20"
                      : "border-border bg-card hover:bg-muted/50",
                  )}
                >
                  <LangOption lang={lang} active={active} large />
                </button>
              );
            })}
          </div>
        </BottomSheet>
      </>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        {isDark ? (
          <button type="button" aria-label={t("language")} className={cn(darkChip, className)}>
            <span>{current.name}</span>
            <ChevronDown className="size-3.5 opacity-70" />
          </button>
        ) : (
          <Button
            variant="ghost"
            aria-label={t("language")}
            className={cn(
              "h-9 gap-2 rounded-full ps-1.5 pe-3 font-semibold text-foreground aria-expanded:bg-accent",
              className,
            )}
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-[11px] text-primary">
              <LangCode lang={current} />
            </span>
            {current.name}
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 rounded-xl p-1.5">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {t("interfaceLanguage")}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {LANGS.map((lang) => {
          const active = lang.code === current.code;
          return (
            <DropdownMenuItem
              key={lang.code}
              onSelect={() => changeLanguage(lang.code)}
              className={cn("rounded-lg p-2", active && "bg-primary/5")}
            >
              <LangOption lang={lang} active={active} />
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
