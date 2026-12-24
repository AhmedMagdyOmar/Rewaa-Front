"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyCourses } from "@/hooks/use-my-courses";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { BackendMyCourse } from "@/types/api-contracts";
import { ArrowRight, BookOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { StudentEnrolledCourseCard } from "./StudentEnrolledCourseCard";
import { courseRowShareClass, type CourseRowShare } from "./StudentLatestCourses";

interface StudentEnrolledCoursesProps {
  courses?: BackendMyCourse[];
  share?: CourseRowShare;
}

export function StudentEnrolledCourses({
  courses: propCourses,
  share = "full",
}: StudentEnrolledCoursesProps) {
  const t = useTranslations("studentDashboard.enrolledCourses");

  // Fetch live enrolled courses from API
  const { data: apiData, isLoading: isApiLoading } = useMyCourses({
    per_page: 4,
    sort: "latest",
  });

  const apiCourses = propCourses ?? apiData?.courses;
  const hasCourses = Boolean(apiCourses && apiCourses.length > 0);

  return (
    <section className={cn("flex w-full min-w-0 flex-col gap-4", courseRowShareClass[share])}>
      {/* Section Header with Title and "View All" */}
      <div className="flex items-center justify-between gap-4">
        <h2
          className={cn(
            "text-xl sm:text-2xl font-bold tracking-tight text-foreground",
            share !== "full" && "xl:max-2xl:text-xl xl:whitespace-nowrap",
          )}
        >
          {t("title")}
        </h2>

        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-primary hover:text-primary hover:bg-primary/10 gap-1.5 font-semibold text-sm h-8 px-3 rounded-lg group"
        >
          <Link href="/student-dashboard/courses">
            <span>{t("viewAll")}</span>
            <ArrowRight className="size-4 rtl:rotate-180 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
          </Link>
        </Button>
      </div>

      {/* Courses List */}
      {isApiLoading && !propCourses ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="flex flex-col rounded-xl bg-card border border-border/60 overflow-hidden p-4 space-y-3"
            >
              <Skeleton className="aspect-video w-full rounded-lg" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-2 w-full mt-4" />
              <Skeleton className="h-9 w-full rounded-lg mt-2" />
            </div>
          ))}
        </div>
      ) : hasCourses ? (
        <>
          {/* A single course with the row to itself: one wide row card. */}
          {apiCourses!.length === 1 && share !== "half" && (
            <div className={cn("hidden sm:max-xl:block", share === "full" && "xl:block")}>
              <StudentEnrolledCourseCard course={apiCourses![0]} layout="row" />
            </div>
          )}
          {/* Phones/tablets: swipeable carousel (like "latest courses") instead of a tall stack of cards.
            Small laptops (sidebar open): three columns, so the cards keep a readable width. */}
          <div
            className={cn(
              "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-2 max-sm:[scrollbar-width:none] max-sm:*:w-70 max-sm:*:shrink-0 max-sm:*:snap-start [&::-webkit-scrollbar]:hidden",
              "sm:max-lg:-mx-1 sm:max-lg:flex sm:max-lg:snap-x sm:max-lg:snap-mandatory sm:max-lg:gap-5 sm:max-lg:overflow-x-auto sm:max-lg:px-1 sm:max-lg:pt-1 sm:max-lg:pb-3 sm:max-lg:[scrollbar-width:none] sm:max-lg:*:w-[320px] sm:max-lg:*:shrink-0 sm:max-lg:*:snap-start",
              "lg:max-xl:grid-cols-3 lg:max-xl:*:nth-4:hidden",
              apiCourses!.length === 1 && "max-sm:*:only:w-full sm:max-lg:hidden lg:max-xl:hidden",
              // Laptops/desktops: up to three courses keep the size of the cards above.
              // Two share the row, so that no empty third column is left beside them.
              apiCourses!.length <= 3 && "xl:grid-cols-3",
              apiCourses!.length === 2 && "sm:max-lg:*:w-[calc((100%-1.25rem)/2)] lg:grid-cols-2",
              apiCourses!.length === 2 && share === "full" && "xl:grid-cols-2 xl:gap-5",
              apiCourses!.length === 1 && share === "full" && "xl:hidden",
              share !== "full" && "xl:flex-1 xl:pt-1 xl:pb-4",
              share === "third" && "xl:grid-cols-1",
              share === "twoThirds" && "xl:grid-cols-2 xl:*:nth-[n+3]:hidden",
              share === "half" &&
                "sm:flex-1 sm:grid-cols-1 sm:pt-1 sm:pb-4 sm:max-lg:mx-0 sm:max-lg:grid sm:max-lg:px-0 sm:max-lg:*:w-auto lg:max-xl:grid-cols-1 xl:grid-cols-1",
            )}
          >
            {apiCourses!.map((course, idx) => (
              <StudentEnrolledCourseCard
                key={course.course_id ?? course.enrollment_id ?? course.id ?? `course-${idx}`}
                course={course}
                layout="grid"
              />
            ))}
          </div>
        </>
      ) : (
        <div
          className={cn(
            "rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground bg-card/50",
            share !== "full" &&
              "sm:mt-1 sm:mb-4 sm:flex sm:flex-1 sm:flex-col sm:items-center sm:justify-center",
          )}
        >
          {/* Beside a course card: says what this place is for, instead of a big blank box. */}
          {share !== "full" && (
            <span className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <BookOpen className="size-8" />
            </span>
          )}
          <p className={cn(share !== "full" && "text-lg font-bold text-foreground")}>
            {t("empty")}
          </p>
          {share !== "full" && <p className="mt-1.5 max-w-xs leading-relaxed">{t("emptyHint")}</p>}
        </div>
      )}
    </section>
  );
}
