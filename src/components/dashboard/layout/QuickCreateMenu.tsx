"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { ChevronDown, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useQuickCreateActions } from "./MobileQuickCreateSheet";

/**
 * Desktop top bar (teacher dashboard): "Create new" menu with the same shortcuts as the phone's
 * centre "+" button (new course, lesson, exam, question, student — the ones the user may create).
 */
export function QuickCreateMenu({ className }: { className?: string }) {
  const t = useTranslations("nav.quickCreate");
  const actions = useQuickCreateActions();
  if (actions.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          className={cn(
            "h-10 gap-2 rounded-full ps-3 pe-4 font-semibold shadow-[0_8px_20px_-10px_rgb(0_127_255/0.8)]",
            className,
          )}
        >
          <Plus className="size-4" />
          {t("title")}
          <ChevronDown className="size-3.5 opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={8}
        className="w-80 rounded-2xl p-1.5 shadow-xl"
      >
        <DropdownMenuLabel className="px-2.5 pt-1.5 pb-2 text-xs font-medium text-muted-foreground">
          {t("subtitle")}
        </DropdownMenuLabel>
        {actions.map((action) => (
          <DropdownMenuItem
            key={action.key}
            asChild
            className="cursor-pointer gap-3 rounded-xl p-2.5"
          >
            <Link href={action.href}>
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl",
                  action.tone,
                )}
              >
                <action.icon className="size-[1.125rem]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{t(`${action.key}.title`)}</span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {t(`${action.key}.description`)}
                </span>
              </span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
