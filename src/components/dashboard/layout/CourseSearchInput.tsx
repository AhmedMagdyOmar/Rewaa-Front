"use client";

import * as React from "react";
import { Search, BookOpen } from "lucide-react";
import { useRouter } from "@/i18n/routing";
import { useLocale, useTranslations } from "next-intl";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useMyCourses } from "@/hooks/use-my-courses";
import { useExploreCourses } from "@/hooks/use-explore-courses";

const subscribeNoop = () => () => {};
const getModifierKey = () => (/Mac|iPhone|iPod|iPad/i.test(navigator.userAgent) ? "⌘" : "Ctrl");

export function CourseSearchInput({ className }: { className?: string }) {
  const [open, setOpen] = React.useState(false);
  const locale = useLocale() as "ar" | "en";
  const router = useRouter();
  const tCommon = useTranslations("common");

  // Server + hydration pass render "Ctrl"; the real value is applied right after
  // hydration, so Apple devices no longer hit a hydration mismatch.
  const modifier = React.useSyncExternalStore(subscribeNoop, getModifierKey, () => "Ctrl");

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  // Fetch student enrolled courses from live API
  const { data: myCoursesData } = useMyCourses({ per_page: 20 });
  // Fetch available courses from live API
  const { data: exploreCoursesData } = useExploreCourses({ per_page: 20 });

  const resolveText = (val: Record<string, string> | string | undefined | null): string => {
    if (!val) return "";
    if (typeof val === "string") return val;
    return val[locale] || val.ar || val.en || Object.values(val)[0] || "";
  };

  const enrolledCourses = myCoursesData?.courses || [];
  const exploreCourses = exploreCoursesData?.courses || [];

  const handleSelectCourse = (courseId: number | string | undefined) => {
    if (!courseId) return;
    setOpen(false);
    router.push(`/student-dashboard/courses/${courseId}`);
  };

  return (
    <>
      <Button
        variant="outline"
        className={cn(
          // Phones/tablets: a white search pill that fills the header between the logo and the
          // icons (capped on tablets so it stays a search field, not a banner); desktop keeps
          // the original search field.
          "relative h-9 w-full justify-start rounded-full bg-muted/50 px-3 text-xs font-normal text-muted-foreground shadow-none transition-all hover:bg-accent hover:text-accent-foreground active:scale-95 max-lg:border-slate-900/6 max-lg:bg-card max-lg:shadow-[0_2px_8px_-4px_rgb(15_23_42/0.18)] sm:px-3 sm:max-lg:h-10 sm:max-lg:max-w-md sm:max-lg:px-4 sm:max-lg:text-sm lg:h-10 lg:w-72 lg:max-w-full lg:px-4 lg:text-sm lg:max-xl:w-60 xl:w-96",
          className,
        )}
        aria-label={tCommon("search")}
        onClick={() => setOpen(true)}
      >
        <Search className="h-4 w-4 mr-2 rtl:ml-2 rtl:mr-0 shrink-0" />
        {/* Keep the label clear of the absolutely positioned shortcut hint. */}
        <span className="truncate sm:pointer-fine:pe-14">{tCommon("search")}</span>
        {/* Keyboard shortcut hint: only where there is a keyboard and mouse, never on touch. */}
        <kbd
          dir="ltr"
          className="pointer-events-none absolute right-[0.4rem] rtl:right-auto rtl:left-[0.4rem] top-[0.35rem] hidden h-5 select-none items-center gap-0.5 rounded border bg-background px-1.5 font-mono text-[10px] font-medium opacity-100 sm:pointer-fine:flex sm:top-[0.625rem]"
        >
          <span className="text-[10px]">{modifier}+</span>
          <span>K</span>
        </kbd>
      </Button>

      <CommandDialog open={open} onOpenChange={setOpen} className="sm:max-lg:max-w-xl">
        <CommandInput placeholder={tCommon("search")} />
        <CommandList className="sm:max-lg:max-h-[min(26rem,55dvh)]">
          <CommandEmpty>{tCommon("noResults")}</CommandEmpty>

          {enrolledCourses.length > 0 && (
            <CommandGroup heading={tCommon("enrolledCourses")}>
              {enrolledCourses.map((c) => {
                const id = c.course_id ?? c.id;
                const title = resolveText(c.title);
                const teacherName = c.instructor?.full_name || "";
                return (
                  <CommandItem
                    key={`enrolled-${id}`}
                    value={`${title} ${teacherName}`}
                    onSelect={() => handleSelectCourse(id)}
                    className="cursor-pointer flex items-center justify-between py-2.5"
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <BookOpen className="h-4 w-4 text-primary shrink-0" />
                      <div className="flex flex-col overflow-hidden">
                        <span className="font-medium text-sm truncate" dir="auto">
                          {title}
                        </span>
                        {teacherName && (
                          <span className="text-xs text-muted-foreground truncate" dir="auto">
                            {teacherName}
                          </span>
                        )}
                      </div>
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          )}

          {exploreCourses.length > 0 && (
            <CommandGroup heading={tCommon("availableCourses")}>
              {exploreCourses.map((course) => {
                const title = resolveText(course.title);
                const teacherName = course.instructor?.full_name || "";
                return (
                  <CommandItem
                    key={`available-${course.id}`}
                    value={`${title} ${teacherName}`}
                    onSelect={() => handleSelectCourse(course.id)}
                    className="cursor-pointer flex items-center justify-between py-2.5"
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <BookOpen className="h-4 w-4 text-primary/70 shrink-0" />
                      <div className="flex flex-col overflow-hidden">
                        <span className="font-medium text-sm truncate" dir="auto">
                          {title}
                        </span>
                        {teacherName && (
                          <span className="text-xs text-muted-foreground truncate" dir="auto">
                            {teacherName}
                          </span>
                        )}
                      </div>
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
