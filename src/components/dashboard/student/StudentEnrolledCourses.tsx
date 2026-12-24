"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyCourses } from "@/hooks/use-my-courses";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { BackendMyCourse } from "@/types/api-contracts";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { StudentEnrolledCourseCard } from "./StudentEnrolledCourseCard";

interface StudentEnrolledCoursesProps {
  courses?: BackendMyCourse[];
}

export function StudentEnrolledCourses({ courses: propCourses }: StudentEnrolledCoursesProps) {
  const t = useTranslations("studentDashboard.enrolledCourses");

  // Fetch live enrolled courses from API
  const { data: apiData, isLoading: isApiLoading } = useMyCourses({
    per_page: 4,
    sort: "latest",
  });

  const apiCourses = propCourses ?? apiData?.courses;
  const hasCourses = Boolean(apiCourses && apiCourses.length > 0);

  return (
    <section className="space-y-4 w-full">
      {/* Section Header with Title and "View All" */}
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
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
          {/* Tablets with a single course (and laptops/desktops with one or two): wide row cards
            instead of lone cards in a half-empty grid. */}
          {apiCourses!.length === 1 && (
            <div className="hidden sm:max-lg:block xl:block">
              <StudentEnrolledCourseCard course={apiCourses![0]} layout="row" />
            </div>
          )}
          {apiCourses!.length === 2 && (
            <div className="hidden xl:grid xl:gap-4">
              {apiCourses!.map((course, idx) => (
                <StudentEnrolledCourseCard
                  key={course.course_id ?? course.enrollment_id ?? course.id ?? `course-${idx}`}
                  course={course}
                  layout="row"
                />
              ))}
            </div>
          )}
          {/* Phones/tablets: swipeable carousel (like "latest courses") instead of a tall stack of cards.
            Small laptops (sidebar open): three columns, so the cards keep a readable width. */}
          <div
            className={cn(
              "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-2 max-sm:[scrollbar-width:none] max-sm:*:w-70 max-sm:*:shrink-0 max-sm:*:snap-start [&::-webkit-scrollbar]:hidden",
              "sm:max-lg:-mx-1 sm:max-lg:flex sm:max-lg:snap-x sm:max-lg:snap-mandatory sm:max-lg:gap-5 sm:max-lg:overflow-x-auto sm:max-lg:px-1 sm:max-lg:pt-1 sm:max-lg:pb-3 sm:max-lg:[scrollbar-width:none] sm:max-lg:*:w-[320px] sm:max-lg:*:shrink-0 sm:max-lg:*:snap-start",
              "lg:max-xl:grid-cols-3 lg:max-xl:*:nth-4:hidden",
              apiCourses!.length === 1 && "sm:max-lg:hidden",
              // Laptops/desktops: three courses fill three columns; one or two use the row cards above.
              apiCourses!.length === 3 && "xl:grid-cols-3",
              apiCourses!.length <= 2 && "xl:hidden",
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
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground bg-card/50">
          {t("empty")}
        </div>
      )}
    </section>
  );
}
