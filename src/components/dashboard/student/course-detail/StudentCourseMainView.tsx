"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MarkdownViewer } from "@/components/ui/markdown-viewer";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Link } from "@/i18n/routing";
import { BackendCourseContent, BackendStudentCourseDetails } from "@/types/api-contracts";
import { ArrowLeft, BookOpen, Calendar, ChevronDown, Play, User } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import * as React from "react";
import { ImagePreview } from "@/components/ui/image-preview";

interface StudentCourseMainViewProps {
  course: BackendStudentCourseDetails;
  content?: BackendCourseContent;
  onSelectLesson: (lessonId: number) => void;
}

export function StudentCourseMainView({
  course,
  content,
  onSelectLesson,
}: StudentCourseMainViewProps) {
  const t = useTranslations("studentDashboard.courseDetails");
  const locale = useLocale();
  const isRtl = locale === "ar";

  const getLocalized = (val?: Record<string, string> | null, fallback = "") => {
    if (!val) return fallback;
    return val[locale] || val.ar || val.en || Object.values(val)[0] || fallback;
  };

  const title = getLocalized(course.title);
  const description = getLocalized(course.description);
  const stageName = getLocalized(course.educational_stage?.name);
  const subjectName = getLocalized(course.subject?.name);
  const instructorName = course.instructor?.full_name || "";
  const accessEndDate = course.enrollment?.expires_at || undefined;

  const formatExpiryDate = (dateStr?: string) => {
    if (!dateStr) return t("overview.unlimitedAccess");
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return new Intl.DateTimeFormat(isRtl ? "ar-EG" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(d);
    } catch {
      return dateStr;
    }
  };

  // First unlocked lesson or next lesson to start
  const firstLessonId = content?.next_lesson?.id || content?.sections?.[0]?.lessons?.[0]?.id;
  const progress = Math.round(content?.progress?.percentage ?? 0);
  const hasStarted = Boolean(content?.progress?.completed_lessons);

  // ── Phones/tablets: one course card (clean cover, title, teacher, progress, continue) ──
  const nextLessonTitle = getLocalized(content?.next_lesson?.title);
  const expiryShort = (() => {
    if (!accessEndDate) return t("overview.unlimitedAccess");
    const d = new Date(accessEndDate);
    if (isNaN(d.getTime())) return accessEndDate;
    return d.toLocaleDateString(isRtl ? "ar-EG-u-nu-latn" : "en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  })();
  // Phones/tablets: the course description folds into a short preview under the course card,
  // above the lessons, and opens in place.
  const [aboutOpen, setAboutOpen] = React.useState(false);
  const mobileAbout = description ? (
    <section className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm lg:hidden max-lg:order-1">
      <button
        type="button"
        onClick={() => setAboutOpen((open) => !open)}
        aria-expanded={aboutOpen}
        className="flex w-full cursor-pointer items-center gap-3 px-4 pt-4 pb-2 text-start"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <BookOpen className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1 text-[15px] font-bold text-foreground">
          {t("mobile.about")}
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-muted-foreground transition-transform duration-200 ${aboutOpen ? "rotate-180" : ""}`}
        />
      </button>
      <div
        onClick={aboutOpen ? undefined : () => setAboutOpen(true)}
        className={
          aboutOpen
            ? "px-4 pb-2"
            : "max-h-[5.5rem] cursor-pointer overflow-hidden px-4 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]"
        }
      >
        {/* The viewer sets the full prose size itself; the phone card reads at body size. */}
        <MarkdownViewer
          content={description}
          isRtl={isRtl}
          className="prose-sm leading-relaxed prose-p:my-1.5 prose-headings:my-2"
        />
      </div>
      <button
        type="button"
        onClick={() => setAboutOpen((open) => !open)}
        className="w-full cursor-pointer px-4 pt-1 pb-3.5 text-start text-sm font-bold text-primary"
      >
        {aboutOpen ? t("mobile.showLess") : t("mobile.readMore")}
      </button>
    </section>
  ) : null;

  const mobileHero = (
    <div className="space-y-3 lg:hidden">
      <div className="flex items-center gap-3">
        <Button asChild variant="outline" size="icon" className="h-9 w-9 rounded-full shrink-0">
          <Link href="/student-dashboard/courses">
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold text-foreground">
          {t("mobile.pageTitle")}
        </h1>
      </div>

      <div className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm">
        {/* Tablets: cover beside the title/teacher, then progress and the action in one row. */}
        <div className="sm:flex sm:items-center sm:gap-5 sm:p-4">
          <ImagePreview images={{ src: course.cover_image || "", alt: title }}>
            <div className="relative aspect-video w-full bg-muted sm:w-[42%] sm:shrink-0 sm:overflow-hidden sm:rounded-2xl">
              {course.cover_image ? (
                <Image
                  src={course.cover_image}
                  alt={title}
                  fill
                  priority
                  className="object-cover"
                  sizes="100vw"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-primary to-primary-variant text-white">
                  <BookOpen className="size-10" />
                </div>
              )}
            </div>
          </ImagePreview>

          <div className="space-y-4 p-4 sm:min-w-0 sm:flex-1 sm:p-0">
            <div className="space-y-2">
              {(subjectName || stageName) && (
                <div className="flex flex-wrap gap-1.5">
                  {subjectName && (
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                      {subjectName}
                    </span>
                  )}
                  {stageName && (
                    <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-bold text-foreground/75">
                      {stageName}
                    </span>
                  )}
                </div>
              )}
              <h2 dir="auto" className="text-lg leading-snug font-extrabold md:text-xl">
                {title}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <User className="size-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{instructorName || "—"}</div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="size-3.5 shrink-0" />
                  <span className="truncate">
                    {accessEndDate
                      ? t("mobile.accessUntil", { date: expiryShort })
                      : t("overview.unlimitedAccess")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {(content?.progress || firstLessonId) && (
          <div className="space-y-4 px-4 pb-4 sm:flex sm:items-center sm:gap-4 sm:space-y-0">
            {content?.progress && (
              <div className="space-y-2 rounded-2xl bg-muted/50 p-3 sm:flex-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground/80">
                    {t("mobile.lessonsDone", {
                      done: content.progress.completed_lessons,
                      total: content.progress.total_lessons,
                    })}
                  </span>
                  <span className="text-sm font-extrabold text-primary tabular-nums">
                    {progress}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-primary/15">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {firstLessonId && (
              <div className="space-y-2 sm:w-64 sm:shrink-0 sm:space-y-1.5">
                <Button
                  type="button"
                  onClick={() => onSelectLesson(firstLessonId)}
                  className="h-12 w-full gap-2 rounded-2xl text-base font-bold shadow-md shadow-primary/25"
                >
                  <Play className="size-4 fill-current rtl:rotate-180" />
                  {hasStarted ? t("overview.continueLearning") : t("overview.startFirstLesson")}
                </Button>
                {hasStarted && nextLessonTitle && (
                  <p dir="auto" className="truncate text-center text-xs text-muted-foreground">
                    {t("mobile.nextLesson", { title: nextLessonTitle })}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <TooltipProvider delayDuration={200}>
      {/* Phones/tablets: course card → content list (sidebar) → description. */}
      <div className="lg:space-y-6 max-lg:contents">
        {mobileHero}
        {/* Header Navigation Bar */}
        <div className="flex items-center justify-between gap-3 max-lg:hidden">
          <div className="flex items-center gap-3 min-w-0 max-sm:flex-1">
            <Button asChild variant="outline" size="icon" className="h-9 w-9 rounded-full shrink-0">
              <Link href="/student-dashboard/courses">
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              </Link>
            </Button>
            <div className="min-w-0">
              <Tooltip>
                <TooltipTrigger asChild>
                  <h1
                    dir="auto"
                    className="text-xl sm:text-2xl font-bold tracking-tight text-foreground line-clamp-1 max-sm:line-clamp-2 cursor-default"
                  >
                    {title}
                  </h1>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-sm text-xs">
                  {title}
                </TooltipContent>
              </Tooltip>
              <p className="text-xs text-muted-foreground mt-0.5">{t("overview.courseOverview")}</p>
            </div>
          </div>

          {firstLessonId && (
            <Button
              type="button"
              onClick={() => onSelectLesson(firstLessonId)}
              className="gap-2 font-semibold shadow-xs shrink-0 max-sm:h-11 max-sm:w-full"
            >
              <Play className="size-3.5 fill-current rtl:rotate-180" />
              <span>
                {content?.progress?.completed_lessons && content.progress.completed_lessons > 0
                  ? t("overview.continueLearning")
                  : t("overview.startFirstLesson")}
              </span>
              <span className="hidden">{t("overview.startFirstLesson").split(" ")[0]}</span>
            </Button>
          )}
        </div>

        {/* Cover Hero Banner */}
        <ImagePreview images={{ src: course.cover_image || "", alt: title }}>
          <div className="max-lg:hidden relative aspect-video sm:aspect-21/9 w-full rounded-2xl sm:rounded-3xl overflow-hidden bg-muted border border-border/80 shadow-xs">
            {course.cover_image ? (
              <Image
                src={course.cover_image}
                alt={title}
                fill
                priority
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 75vw"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary text-2xl font-bold">
                {title.slice(0, 3)}
              </div>
            )}
            <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/30 to-transparent" />

            <div className="absolute bottom-4 inset-x-4 sm:bottom-6 sm:inset-x-6 flex flex-wrap items-end justify-between gap-3 text-white">
              <div className="space-y-1.5 max-w-xl">
                <div className="flex flex-wrap items-center gap-2">
                  {stageName && (
                    <Badge className="bg-primary text-primary-foreground font-bold text-xs">
                      {stageName}
                    </Badge>
                  )}
                  {subjectName && (
                    <Badge
                      variant="outline"
                      className="bg-black/40 text-white border-white/20 backdrop-blur-xs text-xs font-semibold"
                    >
                      {subjectName}
                    </Badge>
                  )}
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <h2
                      dir="auto"
                      className="text-lg sm:text-2xl font-bold tracking-tight text-white line-clamp-2 cursor-default"
                    >
                      {title}
                    </h2>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-sm text-xs">
                    {title}
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>
          </div>
        </ImagePreview>

        {/* Meta Info Bar: Teacher, Expiration Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 sm:p-5 rounded-2xl bg-card border border-border/80 shadow-xs max-lg:hidden">
          {/* Instructor */}
          <div className="flex items-center gap-3">
            <div className="relative size-11 rounded-full overflow-hidden bg-muted border border-border shrink-0 flex items-center justify-center">
              <User className="size-5 text-muted-foreground" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">{t("overview.instructor")}</div>
              <div className="text-sm font-bold text-foreground">{instructorName || "—"}</div>
            </div>
          </div>

          {/* Expiry Date */}
          <div className="flex items-center gap-3 sm:border-s sm:border-border/60 sm:ps-6">
            <div className="p-2.5 rounded-full bg-primary/10 text-primary shrink-0">
              <Calendar className="size-5" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">{t("overview.accessExpiry")}</div>
              <div className="text-sm font-bold text-foreground">
                {formatExpiryDate(accessEndDate)}
              </div>
            </div>
          </div>
        </div>

        {mobileAbout}

        {/* Markdown Course Description Overview */}
        {description && (
          <div className="p-6 sm:p-8 rounded-2xl sm:rounded-3xl bg-card border border-border/80 space-y-4 shadow-xs max-lg:hidden">
            <div className="flex items-center gap-2 border-b border-border/60 pb-3">
              <BookOpen className="size-5 text-primary" />
              <h3 className="text-base sm:text-lg font-bold text-foreground">
                {t("overview.syllabus")}
              </h3>
            </div>
            <div className="prose prose-sm sm:prose-base max-w-none">
              <MarkdownViewer content={description} isRtl={isRtl} />
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
