"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentTeachers } from "@/hooks/use-student-teachers";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/routing";
import { ChevronLeft, ChevronRight, GraduationCap, User } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { canOptimizeImage } from "@/lib/image-optimization";

export function StudentTeachersSection() {
  const locale = useLocale();
  const isRtl = locale === "ar";
  const t = useTranslations("studentDashboard.teachers");

  const { data: teachers = [], isLoading } = useStudentTeachers();

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const { scrollLeft, scrollWidth, clientWidth } = el;
    const maxScroll = scrollWidth - clientWidth;

    if (maxScroll <= 5) {
      setCanScrollPrev(false);
      setCanScrollNext(false);
      return;
    }

    const absScroll = Math.abs(scrollLeft);
    const atStart = absScroll <= 5;
    const atEnd = absScroll >= maxScroll - 5;

    setCanScrollPrev(!atStart);
    setCanScrollNext(!atEnd);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    checkScroll();

    const handleScroll = () => checkScroll();
    el.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);

    return () => {
      el.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, [checkScroll, teachers]);

  const scroll = (direction: "prev" | "next") => {
    const el = scrollContainerRef.current;
    if (!el) return;

    // Card width (approx 176px - 200px) + gap
    const scrollAmount = 240;
    // In RTL: next moves left (-1), prev moves right (+1)
    // In LTR: next moves right (+1), prev moves left (-1)
    const factor = isRtl ? (direction === "next" ? -1 : 1) : direction === "next" ? 1 : -1;

    el.scrollBy({
      left: factor * scrollAmount,
      behavior: "smooth",
    });
  };

  const showControls = !isLoading && teachers.length > 0;
  // Tablets / small laptops: the cards stretch to fill the row, so the arrows only show when it scrolls.
  const canScroll = canScrollPrev || canScrollNext;

  // In RTL, "prev" points right and "next" points left. In LTR, "prev" points left and "next" points right.
  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <section className="space-y-4 w-full">
      {/* Header with Title and Carousel Controls */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
              <GraduationCap className="size-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              {t("title")}
            </h2>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5 hidden sm:block">{t("subtitle")}</p>
        </div>

        {/* Navigation Forward / Backward Buttons */}
        {showControls && (
          <div
            className={cn("flex items-center gap-2", !canScroll && "sm:max-xl:hidden xl:hidden")}
          >
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-9 rounded-full border-border/80 hover:bg-accent disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              disabled={!canScrollPrev}
              onClick={() => scroll("prev")}
              aria-label={t("scrollPrev")}
            >
              <PrevIcon className="size-5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-9 rounded-full border-border/80 hover:bg-accent disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
              disabled={!canScrollNext}
              onClick={() => scroll("next")}
              aria-label={t("scrollNext")}
            >
              <NextIcon className="size-5" />
            </Button>
          </div>
        )}
      </div>

      {/* Teachers Carousel Container / Empty State */}
      {!isLoading && teachers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/80 bg-card/50 p-8 sm:p-10 shadow-2xs">
          <EmptyState
            icon={GraduationCap}
            title={t("empty")}
            description={t("emptyDescription")}
            action={{
              label: t("exploreCourses"),
              href: "/explore",
              variant: "outline",
            }}
            className="border-0 bg-transparent p-0"
          />
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto pb-3 pt-1 snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-hidden"
        >
          {isLoading
            ? Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="w-40 sm:w-48 shrink-0 flex flex-col items-center p-5 bg-card rounded-2xl border border-border/60 shadow-2xs space-y-3"
                >
                  <Skeleton className="size-20 sm:size-24 rounded-full" />
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-20" />
                </div>
              ))
            : teachers.map((teacher) => {
                const fullName = teacher.full_name || "";
                const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
                const initials =
                  nameParts.length >= 2
                    ? `${nameParts[0].charAt(0)}${nameParts[1].charAt(0)}`
                    : fullName.slice(0, 2);

                return (
                  <Link
                    key={teacher.id}
                    href={`/student-dashboard/teachers/${teacher.id}`}
                    className={cn(
                      "w-44 sm:w-52 shrink-0 snap-start flex flex-col items-center text-center",
                      // Tablets / small laptops: share the row (176–256px each), centred when few.
                      "sm:max-xl:w-auto sm:max-xl:min-w-44 sm:max-xl:max-w-64 sm:max-xl:flex-1 sm:max-xl:first:ms-auto sm:max-xl:last:me-auto",
                      // Laptops/desktops: up to 5 (6 on wide screens) share the row; one or two stay centred
                      // at a third of the row; more than that scroll.
                      "xl:w-auto xl:min-w-[calc((100%-5rem)/5)] xl:max-w-[calc((100%-2.5rem)/3)] xl:flex-1 xl:first:ms-auto xl:last:me-auto 2xl:min-w-[calc((100%-6.25rem)/6)]",
                      "p-5 rounded-2xl bg-card border border-border/70 shadow-2xs",
                      "transition-all duration-200 hover:shadow-md hover:border-primary/40 hover:-translate-y-0.5",
                      "group cursor-pointer select-none",
                    )}
                  >
                    {/* Rounded Profile Picture */}
                    <div className="relative size-20 sm:size-24 rounded-full border-2 border-border/80 bg-muted overflow-hidden shrink-0 shadow-2xs group-hover:border-primary/50 transition-colors">
                      {teacher.avatar ? (
                        <Image
                          src={teacher.avatar}
                          alt={fullName}
                          fill
                          sizes="96px"
                          className="object-cover"
                          unoptimized={!canOptimizeImage(teacher.avatar)}
                        />
                      ) : initials ? (
                        <div className="size-full flex items-center justify-center bg-primary/10 text-primary font-bold text-lg sm:text-xl">
                          {initials}
                        </div>
                      ) : (
                        <div className="size-full flex items-center justify-center bg-muted text-muted-foreground">
                          <User className="size-8" />
                        </div>
                      )}
                    </div>

                    {/* Teacher Name */}
                    <h3
                      dir="auto"
                      className="mt-3.5 text-base font-bold text-foreground line-clamp-1 group-hover:text-primary transition-colors"
                    >
                      {fullName}
                    </h3>
                  </Link>
                );
              })}
        </div>
      )}
    </section>
  );
}
