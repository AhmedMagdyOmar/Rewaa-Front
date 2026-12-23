"use client";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Link } from "@/i18n/routing";
import type { BackendMyCourse } from "@/types/api-contracts";
import type { Course } from "@/types/course";
import { BookOpen, Calendar, Clock, Play, User } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatDuration } from "@/lib/utils";
import { canOptimizeImage } from "@/lib/image-optimization";
import { joinIsolated } from "@/lib/bidi";

export interface StudentEnrolledCourseCardProps {
  course: BackendMyCourse | Course;
  teacherImage?: string;
  accessEndDate?: string;
  progressPercentage?: number;
  layout?: "grid" | "row";
  /** Phones/tablets: a compact horizontal card (cover, teacher, progress, expiry) in list views. */
  compactOnMobile?: boolean;
}

export function StudentEnrolledCourseCard({
  course,
  teacherImage,
  accessEndDate,
  progressPercentage: customProgress,
  layout = "grid",
  compactOnMobile = false,
}: StudentEnrolledCourseCardProps) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const t = useTranslations("studentDashboard.enrolledCourses");
  const tCourses = useTranslations("courses");
  const [imageError, setImageError] = React.useState(false);

  // Helper to resolve multilingual strings
  const resolveText = (field: Record<string, string> | string | null | undefined): string => {
    if (!field) return "";
    if (typeof field === "string") return field;
    return field[locale] || field.ar || field.en || Object.values(field)[0] || "";
  };

  // Course normalization
  const backendCourse =
    "course_id" in course || "enrollment_id" in course || "progress_percentage" in course
      ? (course as BackendMyCourse)
      : null;
  const legacyCourse = !backendCourse ? (course as Course) : null;

  const title = resolveText(course.title);
  const courseId = backendCourse?.course_id ?? backendCourse?.id ?? legacyCourse?.id;

  const rawCoverImage =
    backendCourse?.cover_image ?? backendCourse?.cover_image_url ?? legacyCourse?.coverImage ?? "";

  const stageName = resolveText(backendCourse?.educational_stage?.name);
  const subjectName = resolveText(backendCourse?.subject?.name);

  // Instructor Info
  const instructorName = backendCourse?.instructor?.full_name || legacyCourse?.teacherName || "";
  const instructorId = backendCourse?.instructor?.id;
  const instructorAvatar =
    backendCourse?.instructor?.avatar_url ||
    backendCourse?.instructor?.avatar ||
    teacherImage ||
    legacyCourse?.teacherImage ||
    "";

  // Progress percentage
  const progressPercentage = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        customProgress ??
          backendCourse?.progress?.percentage ??
          backendCourse?.progress_percentage ??
          legacyCourse?.progressPercentage ??
          0,
      ),
    ),
  );

  // Access End Date
  const rawEndDate =
    backendCourse?.expires_at ??
    backendCourse?.access_ends_at ??
    accessEndDate ??
    legacyCourse?.offerEndDate;

  const parseExpiryTimestamp = (val?: string | null): number | null => {
    if (!val) return null;
    const iso = val.includes("T") || val.endsWith("Z") ? val : val.replace(" ", "T") + "Z";
    const t = new Date(iso).getTime();
    if (!isNaN(t)) return t;
    const fallback = new Date(val).getTime();
    return isNaN(fallback) ? null : fallback;
  };

  const isExpired = React.useSyncExternalStore(
    (onStoreChange) => {
      if (!rawEndDate) return () => {};
      const end = parseExpiryTimestamp(rawEndDate);
      if (!end) return () => {};
      const remainingMs = end - Date.now();
      if (remainingMs <= 0) return () => {};
      const MAX_32_BIT_INT = 2147483647;
      if (remainingMs > MAX_32_BIT_INT) return () => {};
      const timer = setTimeout(onStoreChange, remainingMs);
      return () => clearTimeout(timer);
    },
    () => {
      if (!rawEndDate) return false;
      const end = parseExpiryTimestamp(rawEndDate);
      return Boolean(end && end <= Date.now());
    },
    () => false,
  );

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return null;
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      return new Intl.DateTimeFormat(isAr ? "ar-EG-u-nu-latn" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(date);
    } catch {
      return dateStr;
    }
  };

  const formattedDate = formatDate(rawEndDate);
  const showImage = Boolean(rawCoverImage) && !imageError;
  const courseTargetUrl = `/student-dashboard/courses/${courseId}`;
  const lessonsCount = backendCourse?.lessons_count ?? backendCourse?.progress?.total_lessons;
  const durationMinutes = backendCourse?.duration_in_minutes ?? legacyCourse?.duration_in_minutes;

  // Render Horizontal Row Card (for list views / backwards compatibility)
  if (layout === "row") {
    return (
      <div className="group relative flex flex-col md:flex-row items-stretch md:items-center justify-between gap-5 p-4 sm:p-5 rounded-2xl bg-card border border-border/70 shadow-xs hover:shadow-md hover:border-primary/40 transition-all duration-200">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 flex-1 min-w-0">
          <div className="relative aspect-video sm:aspect-4/3 w-full sm:w-36 md:w-44 h-auto sm:h-28 rounded-xl overflow-hidden bg-muted shrink-0 shadow-xs">
            {showImage ? (
              <Image
                src={rawCoverImage}
                alt={title || "Course Cover"}
                fill
                unoptimized={!canOptimizeImage(rawCoverImage)}
                onError={() => setImageError(true)}
                className="object-cover group-hover:scale-105 transition-transform duration-300"
                sizes="(max-width: 640px) 100vw, 180px"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary font-bold text-lg">
                {title ? title.slice(0, 2) : "CR"}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5 flex-1 min-w-0">
            <Link
              dir="auto"
              href={courseTargetUrl}
              className="text-base sm:text-lg font-bold text-foreground hover:text-primary transition-colors line-clamp-2 leading-snug"
            >
              {title}
            </Link>

            <div className="flex flex-wrap items-center gap-y-2 gap-x-4 text-xs text-muted-foreground">
              {instructorName && (
                <div className="flex items-center gap-2">
                  <div className="relative size-6 rounded-full overflow-hidden bg-muted border border-border shrink-0 flex items-center justify-center">
                    {instructorAvatar ? (
                      <Image
                        src={instructorAvatar}
                        alt={instructorName}
                        fill
                        unoptimized={!canOptimizeImage(instructorAvatar)}
                        className="object-cover"
                        sizes="24px"
                      />
                    ) : (
                      <User className="size-3.5 text-muted-foreground" />
                    )}
                  </div>
                  <span
                    dir="auto"
                    className="font-medium text-foreground truncate max-w-35 sm:max-w-50"
                  >
                    {instructorName}
                  </span>
                </div>
              )}

              {formattedDate && (
                <>
                  {instructorName && <span className="text-border hidden sm:inline">•</span>}
                  <div
                    className={cn(
                      "flex items-center gap-1.5",
                      isExpired ? "text-destructive font-medium" : "text-muted-foreground/90",
                    )}
                  >
                    <Calendar className="size-3.5 shrink-0 opacity-80" />
                    <span>
                      {isExpired
                        ? t("accessExpired", { date: formattedDate })
                        : t("accessEnds", { date: formattedDate })}
                    </span>
                  </div>
                </>
              )}

              {Boolean(durationMinutes && durationMinutes > 0) && (
                <>
                  <span className="text-border hidden sm:inline">•</span>
                  <div className="flex items-center gap-1.5 text-muted-foreground/90 font-medium">
                    <Clock className="size-3.5 shrink-0 text-primary" />
                    <span>{formatDuration(durationMinutes, locale)}</span>
                  </div>
                </>
              )}
            </div>

            <div className="space-y-1.5 pt-1 max-w-md w-full">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-muted-foreground">{t("progress")}</span>
                <span className="text-primary font-mono">{progressPercentage}%</span>
              </div>
              <Progress value={progressPercentage} className="h-2 bg-primary/15" />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border/50 self-end md:self-center">
          <Button
            asChild
            size="default"
            variant={isExpired ? "destructive" : "default"}
            className="font-semibold gap-2 shadow-xs shrink-0 px-5"
          >
            <Link href={courseTargetUrl}>
              <span>{isExpired ? t("renew") : t("continue")}</span>
              <Play className="size-3.5 fill-current rtl:rotate-180" />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const isFinished = progressPercentage >= 100;
  const compactCard = compactOnMobile ? (
    <Link
      href={courseTargetUrl}
      className="group flex gap-3 rounded-3xl border border-border/60 bg-card p-3 shadow-sm transition-colors active:bg-muted/40 lg:hidden"
    >
      <div
        className={cn(
          "relative w-24 shrink-0 self-stretch overflow-hidden rounded-2xl bg-muted",
          isExpired && "saturate-50",
        )}
      >
        {showImage ? (
          <Image
            src={rawCoverImage}
            alt={title || "Course cover"}
            fill
            unoptimized={!canOptimizeImage(rawCoverImage)}
            onError={() => setImageError(true)}
            className="object-cover"
            sizes="96px"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-primary/10 text-primary">
            <BookOpen className="size-7" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 py-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {isExpired ? (
            <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-bold text-destructive">
              {t("expired")}
            </span>
          ) : isFinished ? (
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
              {t("finished")}
            </span>
          ) : (
            subjectName && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                {subjectName}
              </span>
            )
          )}
        </div>
        <h3
          dir="auto"
          className="mt-1 line-clamp-2 text-[15px] leading-snug font-bold text-foreground"
        >
          {title}
        </h3>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {joinIsolated([
            instructorName,
            lessonsCount ? tCourses("card.lessonsShort", { count: lessonsCount }) : null,
          ])}
        </p>
        {isExpired ? (
          <div className="mt-2 flex items-center justify-between gap-2">
            {formattedDate && (
              <span className="truncate text-[11px] text-destructive">
                {t("accessExpired", { date: formattedDate })}
              </span>
            )}
            <span className="shrink-0 rounded-xl bg-destructive px-3 py-1.5 text-xs font-bold text-white">
              {t("renew")}
            </span>
          </div>
        ) : (
          <>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-primary/15">
              <div
                className={cn("h-full rounded-full", isFinished ? "bg-emerald-500" : "bg-primary")}
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <span>
                <b className="font-bold text-foreground tabular-nums">{progressPercentage}%</b>{" "}
                {t("progressShort")}
              </span>
              <span className="truncate">
                {formattedDate ? t("endsShort", { date: formattedDate }) : t("noExpiry")}
              </span>
            </div>
          </>
        )}
      </div>
    </Link>
  ) : null;

  // Render Grid Card (exact same architecture and visual design as StudentAvailableCourseCard + progress)
  return (
    <>
      {compactCard}
      <div
        className={cn(
          "group flex flex-col bg-card rounded-xl border border-border/60 overflow-hidden shadow-xs hover:shadow-md transition-all duration-200",
          compactOnMobile && "max-lg:hidden",
        )}
      >
        {/* Cover Image Container */}
        <div className="relative aspect-video w-full overflow-hidden bg-muted flex items-center justify-center">
          {showImage ? (
            <Image
              src={rawCoverImage}
              alt={title || "Course cover"}
              fill
              unoptimized={!canOptimizeImage(rawCoverImage)}
              onError={() => setImageError(true)}
              className="object-cover group-hover:scale-105 transition-transform duration-300"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground/50">
              <BookOpen className="size-10" />
            </div>
          )}
          <div className="absolute inset-0 bg-linear-to-t from-black/50 via-transparent to-black/20" />

          {/* Progress Badge on top-start */}
          <div className="absolute top-2.5 inset-s-2.5">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide shadow-xs backdrop-blur-xs bg-primary/95 text-primary-foreground">
              {progressPercentage}%
            </span>
          </div>

          {/* Expired / Active End Date Strip at bottom of image if available */}
          {formattedDate && (
            <div
              className={cn(
                "absolute bottom-0 inset-x-0 flex items-center gap-1.5 px-3 py-1.5 backdrop-blur-xs text-white",
                isExpired ? "bg-destructive/85 font-semibold" : "bg-black/60",
              )}
            >
              <Calendar className="h-3 w-3 shrink-0 opacity-80" />
              <span className="text-[10px] font-medium truncate">
                {isExpired
                  ? t("accessExpired", { date: formattedDate })
                  : t("accessEnds", { date: formattedDate })}
              </span>
            </div>
          )}
        </div>

        {/* Card Body */}
        <div className="flex flex-col flex-1 p-4">
          {/* Course Title */}
          <div className="flex items-start gap-1.5 mb-2 group-hover:text-primary transition-colors">
            <Link href={courseTargetUrl} className="block w-full">
              <h3
                dir="auto"
                className="font-bold text-foreground line-clamp-2 text-base leading-snug"
              >
                {title}
              </h3>
            </Link>
          </div>

          {/* Subject & Educational Stage */}
          {(subjectName || stageName) && (
            <div className="text-xs font-semibold text-primary/80 mb-1">
              {[subjectName, stageName].filter(Boolean).join(" / ")}
            </div>
          )}

          {/* Teacher Info */}
          {instructorName && (
            <div className="mb-3">
              {instructorId ? (
                <Link
                  href={`/student-dashboard/teachers/${instructorId}`}
                  className="inline-flex items-center gap-2 text-xs text-muted-foreground truncate hover:text-primary transition-colors group/teacher w-fit max-w-full"
                >
                  <div className="relative size-5 rounded-full overflow-hidden bg-primary/10 border border-border/60 shrink-0 flex items-center justify-center">
                    {instructorAvatar ? (
                      <Image
                        src={instructorAvatar}
                        alt={instructorName}
                        fill
                        unoptimized={!canOptimizeImage(instructorAvatar)}
                        sizes="20px"
                        className="object-cover"
                      />
                    ) : (
                      <User className="size-3 text-primary/70" />
                    )}
                  </div>
                  <span
                    dir="auto"
                    className="font-medium truncate text-foreground/80 group-hover/teacher:text-primary group-hover/teacher:underline"
                  >
                    {instructorName}
                  </span>
                </Link>
              ) : (
                <div className="inline-flex items-center gap-2 text-xs text-muted-foreground truncate w-fit max-w-full">
                  <div className="relative size-5 rounded-full overflow-hidden bg-primary/10 border border-border/60 shrink-0 flex items-center justify-center">
                    {instructorAvatar ? (
                      <Image
                        src={instructorAvatar}
                        alt={instructorName}
                        fill
                        unoptimized={!canOptimizeImage(instructorAvatar)}
                        sizes="20px"
                        className="object-cover"
                      />
                    ) : (
                      <User className="size-3 text-primary/70" />
                    )}
                  </div>
                  <span className="font-medium truncate text-foreground/80" dir="auto">
                    {instructorName}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Info Row: Lessons count & Total Duration (if available) */}
          {((lessonsCount !== undefined && lessonsCount > 0) ||
            Boolean(durationMinutes && durationMinutes > 0)) && (
            <div className="mt-auto pt-2 pb-2 border-t border-border/40 flex flex-row items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-3">
                {lessonsCount !== undefined && lessonsCount > 0 && (
                  <div className="flex items-center gap-1.5 truncate">
                    <BookOpen className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="truncate font-medium">
                      {tCourses("card.lessonsShort", { count: lessonsCount })}
                    </span>
                  </div>
                )}
                {Boolean(durationMinutes && durationMinutes > 0) && (
                  <div
                    className="flex items-center gap-1.5 truncate"
                    title={isAr ? "مدة الدورة" : "Course Duration"}
                  >
                    <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="truncate font-medium">
                      {formatDuration(durationMinutes, locale)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Progress Bar */}
          <div className="space-y-1.5 pt-2 border-t border-border/30">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-muted-foreground text-[11px]">{t("progress")}</span>
              <span className="text-primary font-mono text-xs">{progressPercentage}%</span>
            </div>
            <Progress value={progressPercentage} className="h-2 bg-primary/15" />
          </div>

          {/* Action Button */}
          <div className="mt-4 pt-1">
            <Button
              asChild
              variant={isExpired ? "destructive" : "default"}
              size="sm"
              className="w-full font-bold text-sm py-3.5! cursor-pointer shadow-xs gap-1.5"
            >
              <Link href={courseTargetUrl}>
                <span>{isExpired ? t("renew") : t("continue")}</span>
                <Play className="size-3.5 fill-current rtl:rotate-180" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

/** Placeholder for a compact course row while the list loads (phones/tablets). */
export function CompactCourseSkeleton() {
  return (
    <div className="flex gap-3 rounded-3xl border border-border/60 bg-card p-3 shadow-sm">
      <Skeleton className="h-24 w-24 shrink-0 rounded-2xl" />
      <div className="flex-1 space-y-2 py-1">
        <Skeleton className="h-4 w-16 rounded-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="mt-3 h-1.5 w-full rounded-full" />
      </div>
    </div>
  );
}
