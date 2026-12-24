"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useMyCourses } from "@/hooks/use-my-courses";
import { useStudentCourseContent } from "@/hooks/use-student-course-content";
import { Link } from "@/i18n/routing";
import { canOptimizeImage } from "@/lib/image-optimization";
import { useLastLesson } from "@/lib/last-lesson";
import { hasCourseAccess, myCourseId, myCourseProgress } from "@/lib/my-course";
import { useAuthStore } from "@/lib/stores/auth-store";
import { BookOpen, Play } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import * as React from "react";

/**
 * Home shortcut back into studying: the course of the lesson opened last on this device or, when
 * that is unknown, a started course, then a new one, then any. Nothing without a course.
 */
export function StudentContinueLearning() {
  const t = useTranslations("studentDashboard.continueLearning");
  const locale = useLocale();
  const userId = useAuthStore((s) => s.user?.id);
  const last = useLastLesson(userId);
  const [imageError, setImageError] = React.useState(false);

  const { data } = useMyCourses({ per_page: 20 });
  const courses = (data?.courses ?? []).filter(hasCourseAccess);
  const unfinished = courses.filter((c) => myCourseProgress(c) < 100);
  const course =
    courses.find((c) => myCourseId(c) === last?.courseId) ??
    unfinished.find((c) => myCourseProgress(c) > 0) ??
    unfinished[0] ??
    courses[0];
  const courseId = course ? myCourseId(course) : 0;

  const { data: content, isLoading: isLoadingContent } = useStudentCourseContent(courseId);
  if (!course) return null;

  const text = (value?: Record<string, string> | null) =>
    value ? value[locale] || value.ar || value.en || Object.values(value)[0] || "" : "";

  // The lesson left half way, else the next one the course offers.
  const lastLesson =
    last?.courseId === courseId
      ? content?.sections.flatMap((s) => s.lessons ?? []).find((l) => l.id === last.lessonId)
      : undefined;
  const candidate =
    lastLesson && !lastLesson.is_completed ? lastLesson : (content?.next_lesson ?? lastLesson);
  const lesson = candidate && !candidate.is_locked ? candidate : null;

  const progress = myCourseProgress(course);
  const cover = course.cover_image ?? course.cover_image_url;
  // Every lesson published so far is ticked. That is not "course finished": more may be added.
  const allDone = progress >= 100;
  const started = progress > 0 || last?.courseId === courseId;

  return (
    // Phones and tablets: one row. Beside the cover on laptops: two lines (course, then progress
    // and button). Laptops, when it is the only card beside the cover: the image on top.
    <Link
      href={`/student-dashboard/courses/${courseId}${lesson ? `?lesson=${lesson.id}` : ""}`}
      className="group group/step flex flex-wrap content-between gap-x-3 gap-y-3 sm:gap-x-3.5 rounded-2xl border border-border/60 bg-card p-2.5 shadow-sm sm:p-3.5 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none max-xl:flex-nowrap max-xl:items-center sm:max-xl:gap-5 xl:flex-1 xl:only:flex-col xl:only:flex-nowrap"
    >
      <span className="relative aspect-square w-14 shrink-0 overflow-hidden rounded-xl bg-primary/10 sm:max-xl:aspect-video sm:max-xl:w-36 xl:aspect-4/3 xl:w-20 xl:group-only/step:aspect-auto xl:group-only/step:min-h-28 xl:group-only/step:w-full xl:group-only/step:flex-1">
        {cover && !imageError ? (
          <Image
            src={cover}
            alt=""
            fill
            unoptimized={!canOptimizeImage(cover)}
            onError={() => setImageError(true)}
            className="object-cover"
            sizes="(min-width: 1280px) 420px, 160px"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-primary/60">
            <BookOpen className="size-7" />
          </span>
        )}
      </span>

      <span className="min-w-0 flex-1 xl:group-only/step:flex-none">
        <span className="block truncate text-xs font-bold text-primary">
          {allDone ? t("titleDone") : started ? t("title") : t("titleNew")}
        </span>
        <span className="mt-0.5 line-clamp-1 text-[15px] leading-snug font-bold text-foreground">
          <bdi>{text(course.title)}</bdi>
        </span>
        {isLoadingContent ? (
          <Skeleton className="mt-1.5 h-4 w-40 max-sm:hidden" />
        ) : (
          lesson && (
            <span className="mt-1 line-clamp-1 text-xs leading-relaxed text-muted-foreground max-sm:hidden">
              <bdi>{text(lesson.title)}</bdi>
            </span>
          )
        )}
        <Progress
          value={progress}
          label={t("progress")}
          className="mt-1.5 flex sm:mt-2 xl:hidden"
        />
      </span>

      <span className="flex shrink-0 items-center gap-4 xl:w-full">
        <Progress value={progress} label={t("progress")} className="hidden flex-1 xl:flex" />
        <span className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-sm sm:px-5 font-bold text-white transition-colors group-hover:bg-primary/90">
          {allDone ? t("open") : started ? t("continue") : t("start")}
          <Play className="size-3.5 fill-current rtl:rotate-180" />
        </span>
      </span>
    </Link>
  );
}

function Progress({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className?: string;
}) {
  return (
    <span className={`items-center gap-2.5 ${className ?? ""}`}>
      <span
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary/15"
      >
        <span className="block h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </span>
      <span dir="ltr" className="text-xs font-bold text-foreground tabular-nums">
        {value}%
      </span>
    </span>
  );
}
