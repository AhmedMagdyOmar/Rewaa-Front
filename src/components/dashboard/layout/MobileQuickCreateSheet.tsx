"use client";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { usePermissions } from "@/hooks/use-can";
import { Link } from "@/i18n/routing";
import { AUTHORITIES } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import {
  BookOpen,
  ChevronRight,
  FileQuestion,
  HelpCircle,
  type LucideIcon,
  UserPlus,
  Video,
} from "lucide-react";
import { useTranslations } from "next-intl";

interface QuickCreateAction {
  key: "course" | "lesson" | "exam" | "question" | "student";
  href: string;
  icon: LucideIcon;
  /** Same authority the matching list page checks before showing its "create" button. */
  permission: string;
  tone: string;
}

const ACTIONS: QuickCreateAction[] = [
  {
    key: "course",
    href: "/dashboard/courses/new",
    icon: BookOpen,
    permission: AUTHORITIES.course.create,
    tone: "bg-primary/10 text-primary",
  },
  {
    key: "lesson",
    href: "/dashboard/lessons/new",
    icon: Video,
    permission: AUTHORITIES.course.create,
    tone: "bg-violet-500/10 text-violet-600",
  },
  {
    key: "exam",
    href: "/dashboard/exams/new",
    icon: FileQuestion,
    permission: AUTHORITIES.exam.create,
    tone: "bg-amber-500/12 text-amber-600",
  },
  {
    key: "question",
    href: "/dashboard/questions/new",
    icon: HelpCircle,
    permission: AUTHORITIES.question.create,
    tone: "bg-emerald-500/10 text-emerald-600",
  },
  {
    key: "student",
    href: "/dashboard/students/new",
    icon: UserPlus,
    permission: AUTHORITIES.student.create,
    tone: "bg-rose-500/10 text-rose-600",
  },
];

/** Quick-create actions the current user is allowed to use. */
export function useQuickCreateActions() {
  const { canAny } = usePermissions();
  return ACTIONS.filter((action) => canAny([action.permission]));
}

/**
 * Bottom sheet opened by the centre "+" button of the mobile tab bar.
 * Every option simply links to the existing "new …" page.
 */
export function MobileQuickCreateSheet({
  open,
  onOpenChange,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actions: QuickCreateAction[];
}) {
  const t = useTranslations("nav.quickCreate");
  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="max-h-[88dvh] gap-0 overflow-y-auto outline-none overscroll-contain rounded-t-[1.75rem] border-0 bg-background p-0 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-[0_-12px_40px_-12px_rgb(15_23_42/0.3)] sm:mx-auto sm:max-w-[40rem] lg:hidden"
      >
        <div className="sticky top-0 z-10 flex justify-center bg-background pt-3 pb-2">
          <span className="h-1.5 w-10 rounded-full bg-muted-foreground/25" aria-hidden="true" />
        </div>

        <div className="mx-auto w-full max-w-lg px-4 pb-2 sm:max-w-none sm:px-5">
          <div className="mb-4 px-1">
            <SheetTitle className="text-lg font-bold">{t("title")}</SheetTitle>
            <SheetDescription className="mt-0.5 text-sm text-muted-foreground">
              {t("subtitle")}
            </SheetDescription>
          </div>

          <ul className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/70 bg-card">
            {actions.map((action) => (
              <li key={action.key}>
                <Link
                  href={action.href}
                  onClick={close}
                  className="flex items-center gap-3.5 px-4 py-3.5 transition-colors active:bg-muted/60"
                >
                  <span
                    className={cn(
                      "flex size-11 shrink-0 items-center justify-center rounded-2xl",
                      action.tone,
                    )}
                  >
                    <action.icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{t(`${action.key}.title`)}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {t(`${action.key}.description`)}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground/70 rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </SheetContent>
    </Sheet>
  );
}
