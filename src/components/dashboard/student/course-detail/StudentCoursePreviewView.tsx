"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CustomVideoPlayer } from "@/components/ui/custom-video-player";
import { MobileActionBar, useMobileActionScreen } from "@/components/ui/mobile-action-bar";
import { MarkdownViewer } from "@/components/ui/markdown-viewer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Link } from "@/i18n/routing";
import type { BackendStudentCourseDetails } from "@/types/api-contracts";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  ChevronLeft,
  Clock,
  FileText,
  Hourglass,
  KeyRound,
  Layers,
  Lock,
  PlayCircle,
  Receipt,
  ShieldCheck,
  Sparkles,
  Tag,
  User,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { ImagePreview } from "@/components/ui/image-preview";
import * as React from "react";
import { cn, formatDurationDetail } from "@/lib/utils";
import { StudentRedeemCodeDialog } from "../courses/StudentRedeemCodeDialog";
import { myCoursesService } from "@/lib/api/my-courses-service";
import type { BackendStudentLessonDetail } from "@/types/api-contracts";
import { canOptimizeImage } from "@/lib/image-optimization";

interface StudentCoursePreviewViewProps {
  course: BackendStudentCourseDetails;
  onEnroll: (courseId: number) => void;
  isEnrolling?: boolean;
}

export function StudentCoursePreviewView({
  course,
  onEnroll,
  isEnrolling = false,
}: StudentCoursePreviewViewProps) {
  const locale = useLocale();
  const isRtl = locale === "ar";
  const t = useTranslations("studentDashboard.coursePreview");
  const tCourses = useTranslations("courses");
  const tRedeem = useTranslations("studentDashboard.activationCodeRedemption");
  const [redeemDialogOpen, setRedeemDialogOpen] = React.useState(false);
  const [imageError, setImageError] = React.useState(false);
  const tm = useTranslations("studentDashboard.coursePreview.mobile");
  // Phones/tablets: the price and the enroll button sit in a bar pinned at the bottom.
  useMobileActionScreen();

  // Free Preview Modal State
  const [previewLessonId, setPreviewLessonId] = React.useState<number | null>(null);
  const [previewLessonTitle, setPreviewLessonTitle] = React.useState<string>("");
  const [previewLessonDetail, setPreviewLessonDetail] =
    React.useState<BackendStudentLessonDetail | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = React.useState(false);

  const handleOpenFreePreview = async (lessonId: number, lessonTitle: string) => {
    setPreviewLessonId(lessonId);
    setPreviewLessonTitle(lessonTitle);
    setPreviewLessonDetail(null);
    setIsPreviewLoading(true);

    try {
      const res = await myCoursesService.getLessonDetail(course.id, lessonId);
      setPreviewLessonDetail(res.lesson);
    } catch (err) {
      console.error("Failed to load free preview lesson:", err);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  // Helper to extract bilingual record
  const resolveText = (field: Record<string, string> | string | null | undefined): string => {
    if (!field) return "";
    if (typeof field === "string") return field;
    return field[locale] || field.ar || field.en || Object.values(field)[0] || "";
  };

  const title = resolveText(course.title);
  const description = resolveText(course.description);
  const stageName = resolveText(course.educational_stage?.name);
  const subjectName = resolveText(course.subject?.name);

  // Pricing & Discounts
  const isFree = course.is_free || course.final_price === 0;
  const originalPrice = course.base_price;
  const finalPrice = course.final_price;
  const hasDiscount = !isFree && finalPrice < originalPrice;
  const discountPercentage = hasDiscount
    ? Math.round(((originalPrice - finalPrice) / originalPrice) * 100)
    : 0;
  const currency = course.currency_code || "EGP";

  const formatPrice = (price: number) => {
    if (isFree || price === 0) {
      return t("free");
    }
    const currencyStr = isRtl ? (currency === "EGP" ? tCourses("card.egp") : currency) : currency;
    // Western digits in both languages, like every other number in the app.
    return `${price.toLocaleString("en-US")} ${currencyStr}`;
  };

  const showCover = Boolean(course.cover_image) && !imageError;

  // ── Phones/tablets ──────────────────────────────────────────────────────────
  const minutes = course.duration_in_minutes ?? 0;
  const facts = [
    { icon: PlayCircle, value: course.lessons_count, label: tm("facts.lessons") },
    {
      icon: Clock,
      value:
        minutes >= 60
          ? minutes % 60
            ? tm("hoursMinutes", { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
            : tm("hours", { count: minutes / 60 })
          : tm("minutes", { count: minutes }),
      label: tm("facts.duration"),
    },
    { icon: Layers, value: course.sections_count, label: tm("facts.sections") },
    course.has_limited_access && course.access_duration_days
      ? { icon: ShieldCheck, value: course.access_duration_days, label: tm("facts.accessDays") }
      : { icon: ShieldCheck, value: tm("facts.unlimited"), label: tm("facts.access") },
  ];
  const orderBanner = course.has_pending_order
    ? { title: tm("pendingOrderTitle"), desc: tm("pendingOrderDesc"), icon: Hourglass }
    : course.has_unpaid_order
      ? { title: tm("unpaidOrderTitle"), desc: tm("unpaidOrderDesc"), icon: Receipt }
      : null;

  const mobileTop = (
    <div className="space-y-3 lg:hidden">
      <section className="overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm">
        {course.intro_video_url ? (
          <div className="relative aspect-video w-full bg-black">
            <CustomVideoPlayer
              url={course.intro_video_url}
              title={title || "Course Intro Video"}
              poster={course.cover_image || undefined}
            />
          </div>
        ) : null}
        {/* The cover opens full screen on tap, like the desktop one. */}
        <ImagePreview
          images={
            !course.intro_video_url && showCover
              ? { src: course.cover_image!, alt: title || "Course cover" }
              : []
          }
        >
          <div
            className={cn(
              "relative flex flex-col justify-end overflow-hidden p-4 text-white",
              course.intro_video_url
                ? "bg-linear-to-br from-primary to-primary-variant"
                : "min-h-52 bg-linear-to-br from-primary to-primary-variant sm:min-h-64",
            )}
          >
            {!course.intro_video_url && showCover && (
              <Image
                src={course.cover_image!}
                alt={title || "Course cover"}
                fill
                priority
                unoptimized={!canOptimizeImage(course.cover_image)}
                onError={() => setImageError(true)}
                className="object-cover"
                sizes="100vw"
              />
            )}
            {!course.intro_video_url && (
              <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/85 via-black/35 to-black/5" />
            )}
            <div className="relative">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {stageName && (
                  <span className="rounded-lg bg-primary px-2 py-0.5 text-[11px] font-bold">
                    {stageName}
                  </span>
                )}
                {subjectName && (
                  <span className="rounded-lg bg-white/20 px-2 py-0.5 text-[11px] font-bold backdrop-blur-sm">
                    {subjectName}
                  </span>
                )}
              </div>
              <h1 dir="auto" className="text-lg leading-snug font-extrabold">
                {title}
              </h1>
            </div>
          </div>
        </ImagePreview>
        {course.instructor?.full_name && (
          <Link
            href={`/student-dashboard/teachers/${course.instructor.id}`}
            className="flex items-center gap-3 px-4 py-3 active:bg-muted/50"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <User className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] text-muted-foreground">{tm("teacher")}</span>
              <span className="block truncate text-sm font-bold">
                {course.instructor.full_name}
              </span>
            </span>
            <ChevronLeft className="size-5 shrink-0 text-muted-foreground ltr:rotate-180" />
          </Link>
        )}
      </section>

      <div className="grid grid-cols-4 gap-2">
        {facts.map(({ icon: Icon, value, label }) => (
          <div
            key={label}
            className="rounded-2xl border border-border/60 bg-card px-1 py-2.5 text-center shadow-sm"
          >
            <Icon className="mx-auto size-4.5 text-primary" />
            <p className="mt-1 truncate text-[15px] font-extrabold tabular-nums">{value}</p>
            <p className="truncate text-[11px] text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      {orderBanner && (
        <Link
          href="/student-dashboard/orders"
          className="flex items-center gap-3 rounded-3xl bg-amber-500/10 p-3.5 text-amber-700 dark:text-amber-300"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15">
            <orderBanner.icon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{orderBanner.title}</span>
            <span className="block text-xs text-muted-foreground">{orderBanner.desc}</span>
          </span>
          <ChevronLeft className="size-5 shrink-0 ltr:rotate-180" />
        </Link>
      )}

      <button
        type="button"
        onClick={() => setRedeemDialogOpen(true)}
        className="flex w-full items-center gap-3 rounded-3xl border border-border/60 bg-card p-3.5 text-start shadow-sm"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <KeyRound className="size-5" />
        </span>
        <span className="min-w-0 flex-1 text-sm font-semibold">{tRedeem("haveCodePrompt")}</span>
        <span className="shrink-0 text-sm font-bold text-primary">{tRedeem("redeemHere")}</span>
      </button>
    </div>
  );

  const mobileBar = (
    <MobileActionBar>
      <div className="shrink-0 leading-tight">
        <p className="text-xl font-extrabold tabular-nums">{formatPrice(finalPrice)}</p>
        {hasDiscount && (
          <p className="flex items-center gap-1.5 text-xs">
            <span className="text-muted-foreground line-through tabular-nums">
              {formatPrice(originalPrice)}
            </span>
            {discountPercentage > 0 && (
              <span
                dir="ltr"
                className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
              >
                -{discountPercentage}%
              </span>
            )}
          </p>
        )}
      </div>
      {course.has_pending_order ? (
        <Button
          disabled
          className="h-12 flex-1 gap-2 rounded-2xl bg-amber-500/15 text-[15px] font-bold text-amber-700 disabled:opacity-100 dark:text-amber-300 sm:ms-auto sm:w-80 sm:flex-none"
        >
          <Hourglass className="size-4" />
          {tm("underReview")}
        </Button>
      ) : (
        <Button
          onClick={() => onEnroll(course.id)}
          disabled={isEnrolling}
          className={cn(
            // Tablets: a fixed-width action at the end of the bar, the price at the start.
            "h-12 flex-1 gap-2 rounded-2xl text-[15px] font-bold shadow-md sm:ms-auto sm:w-80 sm:flex-none",
            course.has_unpaid_order
              ? "bg-amber-600 text-white shadow-amber-600/25 hover:bg-amber-700"
              : "shadow-primary/25",
          )}
        >
          {course.has_unpaid_order ? (
            <Receipt className="size-4" />
          ) : (
            <Sparkles className="size-4 fill-current" />
          )}
          {isEnrolling
            ? t("enrolling")
            : course.has_unpaid_order
              ? t("completePayment")
              : t("enrollInCourse")}
        </Button>
      )}
    </MobileActionBar>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <div className="w-full space-y-6 max-lg:space-y-3">
        {/* Header Back Button Row */}
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="icon" className="h-9 w-9 rounded-full shrink-0">
            <Link href="/student-dashboard/courses/explore">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </Button>
          <span className="text-sm font-medium text-muted-foreground max-lg:hidden">
            {t("backToExplore")}
          </span>
          <span className="text-lg font-bold lg:hidden">{tm("title")}</span>
        </div>
        {mobileTop}

        {/* 2-Column Responsive Grid. Laptops/desktops: a purchase card of fixed width beside the details. */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start max-lg:gap-3 xl:grid-cols-[minmax(0,1fr)_24rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
          {/* ────────────────────────────────────────────────────────────────────────
              COLUMN 1: MAIN INFO & TABS (7 Cols on LG)
          ──────────────────────────────────────────────────────────────────────── */}
          {/* Phones/tablets: title → purchase card → details (the columns interleave). */}
          <div className="lg:col-span-7 lg:space-y-6 max-lg:contents xl:col-span-1">
            {/* 1. Header Badges, Title & Teacher info */}
            <div className="space-y-4 bg-card p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-border/80 shadow-xs max-lg:hidden">
              {/* Badges for Grade, Subject */}
              <div className="flex flex-wrap items-center gap-2">
                {stageName && (
                  <Badge className="bg-primary text-primary-foreground font-bold text-xs px-3 py-1">
                    {stageName}
                  </Badge>
                )}
                {subjectName && (
                  <Badge
                    variant="outline"
                    className="bg-muted/60 text-foreground border-border/80 text-xs font-semibold px-3 py-1"
                  >
                    {subjectName}
                  </Badge>
                )}
              </div>

              {/* Course Title */}
              <h1 className="text-xl sm:text-3xl lg:text-4xl lg:max-xl:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
                {title}
              </h1>

              {/* Teacher Info */}
              {course.instructor?.full_name && (
                <div className="flex flex-wrap items-center gap-4 sm:gap-6 pt-2 border-t border-border/60">
                  <div className="flex items-center gap-3">
                    <div className="relative size-11 rounded-full overflow-hidden bg-primary/10 border border-border shrink-0 flex items-center justify-center">
                      <User className="size-5 text-primary/70" />
                    </div>
                    <div>
                      <div className="text-[11px] text-muted-foreground font-medium">
                        {tCourses("details.teacher")}
                      </div>
                      <div className="text-sm font-bold text-foreground">
                        {course.instructor.full_name}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Tabbed Content Container */}
            <div className="bg-card rounded-2xl sm:rounded-3xl border border-border/80 shadow-xs overflow-hidden max-lg:order-3 max-lg:overflow-visible max-lg:rounded-none max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none">
              <Tabs defaultValue="description" className="w-full">
                {/* Tabs List */}
                <div className="p-4 lg:p-5 border-b border-border/80 bg-muted/20 max-lg:border-0 max-lg:bg-transparent max-lg:p-0 max-lg:pb-3">
                  <TabsList className="w-full justify-start overflow-x-auto p-1 bg-muted/80 gap-1 h-auto scrollbar-none max-lg:gap-2 max-lg:bg-transparent max-lg:p-0">
                    <TabsTrigger
                      value="description"
                      className="gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-lg shrink-0 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground max-lg:h-9 max-lg:flex-none max-lg:rounded-full max-lg:border max-lg:border-border max-lg:bg-card max-lg:py-0 max-lg:aria-selected:border-primary max-lg:aria-selected:bg-primary"
                    >
                      <FileText className="size-4" />
                      <span>{t("tabs.description")}</span>
                    </TabsTrigger>
                    <TabsTrigger
                      value="sections"
                      className="gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-lg shrink-0 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground max-lg:h-9 max-lg:flex-none max-lg:rounded-full max-lg:border max-lg:border-border max-lg:bg-card max-lg:py-0 max-lg:aria-selected:border-primary max-lg:aria-selected:bg-primary"
                    >
                      <BookOpen className="size-4" />
                      <span>{t("tabs.sections")}</span>
                    </TabsTrigger>
                  </TabsList>
                </div>

                <div className="p-5 lg:p-8 max-lg:p-0">
                  {/* TAB 1: MARKDOWN DESCRIPTION */}
                  <TabsContent
                    value="description"
                    className="space-y-4 mt-0 focus-visible:outline-hidden"
                  >
                    <div className="prose prose-sm sm:prose-base max-w-none max-lg:rounded-3xl max-lg:border max-lg:border-border/60 max-lg:bg-card max-lg:p-4 max-lg:shadow-sm max-lg:[&_p:first-child]:mt-0 max-lg:[&_p:last-child]:mb-0">
                      {description ? (
                        <MarkdownViewer content={description} isRtl={isRtl} />
                      ) : (
                        <p className="text-sm text-muted-foreground italic py-6 text-center border border-dashed rounded-xl">
                          {t("descriptionTab.noDescription")}
                        </p>
                      )}
                    </div>
                  </TabsContent>

                  {/* TAB 2: SECTIONS & CONTENT PREVIEW NOTICE */}
                  <TabsContent
                    value="sections"
                    className="space-y-4 mt-0 focus-visible:outline-hidden"
                  >
                    {/* Header Summary */}
                    <div className="p-4 lg:p-5 rounded-xl bg-muted/40 border border-border/70 flex items-center justify-between flex-wrap gap-3 max-lg:rounded-2xl max-lg:p-3.5">
                      <div className="font-semibold text-foreground text-sm flex items-center gap-3 flex-wrap">
                        <span>
                          {tCourses("details.totalSections", { count: course.sections_count })}
                        </span>
                        <span>•</span>
                        <span>
                          {tCourses("details.totalLessons", { count: course.lessons_count })}
                        </span>
                        {Boolean(course.duration_in_minutes && course.duration_in_minutes > 0) && (
                          <>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1.5 text-primary">
                              <Clock className="size-3.5" />
                              <span>
                                {formatDurationDetail(course.duration_in_minutes, locale)}
                              </span>
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {t("sectionsTab.previewNotice")}
                      </p>
                    </div>

                    {/* Accordion List */}
                    {course.sections && course.sections.length > 0 ? (
                      <Accordion
                        type="multiple"
                        defaultValue={course.sections.map((s) => `section-${s.id}`)}
                        className="space-y-3"
                      >
                        {course.sections.map((section, idx) => {
                          const sectionTitle =
                            resolveText(section.title) ||
                            (isRtl ? `القسم ${idx + 1}` : `Section ${idx + 1}`);
                          return (
                            <AccordionItem
                              key={section.id}
                              value={`section-${section.id}`}
                              className="border border-border/80 rounded-xl overflow-hidden bg-card/60 shadow-xs px-3 sm:px-4 max-lg:rounded-3xl max-lg:border-border/60 max-lg:bg-card max-lg:shadow-sm"
                            >
                              <AccordionTrigger className="py-3 hover:no-underline">
                                <div className="flex items-center gap-2.5 text-start font-bold text-sm sm:text-base">
                                  <BookOpen className="size-4 text-primary shrink-0" />
                                  <span>{sectionTitle}</span>
                                  <span className="text-xs font-normal text-muted-foreground">
                                    (
                                    {tCourses("card.lessons", {
                                      count: section.lessons?.length || 0,
                                    })}
                                    )
                                  </span>
                                </div>
                              </AccordionTrigger>
                              <AccordionContent className="pt-1 pb-3 space-y-2 border-t border-border/40">
                                {section.lessons && section.lessons.length > 0 ? (
                                  section.lessons.map((lesson) => {
                                    const lessonTitle = resolveText(lesson.title);
                                    const isFreeLesson = Boolean(lesson.is_free);

                                    return (
                                      <div
                                        key={lesson.id}
                                        className={`flex items-center justify-between p-2.5 sm:p-3 rounded-lg border transition-colors ${
                                          isFreeLesson
                                            ? "bg-emerald-500/5 border-emerald-500/30 hover:bg-emerald-500/10 cursor-pointer"
                                            : "bg-muted/20 border-border/40 opacity-80"
                                        }`}
                                        onClick={() => {
                                          if (isFreeLesson) {
                                            handleOpenFreePreview(lesson.id, lessonTitle);
                                          }
                                        }}
                                      >
                                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                          {isFreeLesson ? (
                                            <PlayCircle className="size-4 text-emerald-600 shrink-0" />
                                          ) : (
                                            <Lock className="size-4 text-muted-foreground shrink-0" />
                                          )}
                                          <span
                                            dir="auto"
                                            className="text-xs sm:text-sm font-medium text-foreground truncate"
                                          >
                                            {lessonTitle}
                                          </span>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                          {Boolean(lesson.duration_in_minutes) && (
                                            <span className="text-[11px] text-muted-foreground font-medium hidden sm:inline-flex items-center gap-1">
                                              <Clock className="size-3" />
                                              {lesson.duration_in_minutes} {isRtl ? "دقيقة" : "min"}
                                            </span>
                                          )}

                                          {isFreeLesson ? (
                                            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold gap-1 py-0.5">
                                              <Sparkles className="size-3" />
                                              <span>{t("sectionsTab.freePreview")}</span>
                                            </Badge>
                                          ) : (
                                            <span className="text-[11px] text-muted-foreground font-medium">
                                              {t("sectionsTab.lockedLesson")}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <p className="text-xs text-muted-foreground italic py-2 text-center">
                                    {tCourses("details.noLessons")}
                                  </p>
                                )}
                              </AccordionContent>
                            </AccordionItem>
                          );
                        })}
                      </Accordion>
                    ) : (
                      <div className="p-6 text-center text-sm text-muted-foreground border border-dashed rounded-xl space-y-2">
                        <p>{tCourses("details.noSections")}</p>
                      </div>
                    )}
                  </TabsContent>
                </div>
              </Tabs>
            </div>
          </div>

          {/* ────────────────────────────────────────────────────────────────────────
              COLUMN 2: PURCHASE & COURSE CONTENTS SIDEBAR (5 Cols on LG)
          ──────────────────────────────────────────────────────────────────────── */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-6 max-lg:hidden xl:col-span-1">
            <div className="rounded-2xl sm:rounded-3xl bg-card border border-border/80 shadow-md overflow-hidden p-5 sm:p-6 space-y-6">
              {/* 1. Video Preview or Cover Image */}
              <ImagePreview
                images={
                  !course.intro_video_url && showCover
                    ? { src: course.cover_image!, alt: title || "Course cover" }
                    : []
                }
              >
                <div className="relative aspect-video w-full rounded-xl sm:rounded-2xl overflow-hidden bg-muted border border-border/60 shadow-xs flex items-center justify-center">
                  {course.intro_video_url ? (
                    <CustomVideoPlayer
                      url={course.intro_video_url}
                      title={title || "Course Intro Video"}
                      poster={course.cover_image || undefined}
                    />
                  ) : showCover ? (
                    <>
                      <Image
                        src={course.cover_image!}
                        alt={title || "Course cover"}
                        fill
                        priority
                        unoptimized={!canOptimizeImage(course.cover_image)}
                        onError={() => setImageError(true)}
                        className="object-cover"
                        sizes="(max-width: 1024px) 100vw, 42vw"
                      />
                      <div className="absolute inset-0 bg-linear-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
                    </>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary text-2xl font-bold">
                      <BookOpen className="size-12 opacity-60" />
                    </div>
                  )}
                </div>
              </ImagePreview>

              {/* 2. Cost & Active Offers */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="space-y-0.5">
                    {hasDiscount ? (
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        <span className="text-2xl sm:text-3xl font-extrabold text-foreground">
                          {formatPrice(finalPrice)}
                        </span>
                        <span className="text-sm font-semibold text-muted-foreground line-through decoration-destructive/70 decoration-2">
                          {formatPrice(originalPrice)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-2xl sm:text-3xl font-extrabold text-foreground">
                        {formatPrice(finalPrice)}
                      </span>
                    )}
                  </div>

                  {/* Offer badge at the other end */}
                  {hasDiscount && discountPercentage > 0 && (
                    <Badge className="bg-destructive text-destructive-foreground font-bold text-xs px-2.5 py-1 gap-1 shadow-xs animate-pulse">
                      <Tag className="size-3" />
                      <span>{discountPercentage}%</span>
                    </Badge>
                  )}
                </div>
              </div>

              {/* 3. CTA Button: Full Width "Enroll in Course", "Complete Payment", or "Under Review" */}
              {course.has_pending_order ? (
                <Button
                  type="button"
                  size="lg"
                  disabled
                  className="w-full font-bold text-base py-6 rounded-xl shadow-md gap-2 bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 cursor-not-allowed opacity-90"
                >
                  <Clock className="size-5 shrink-0 animate-pulse text-amber-500" />
                  <span>
                    {locale === "ar" ? "طلب الاشتراك قيد المراجعة" : "Enrollment Under Review"}
                  </span>
                </Button>
              ) : course.has_unpaid_order ? (
                <Button
                  type="button"
                  size="lg"
                  onClick={() => onEnroll(course.id)}
                  disabled={isEnrolling}
                  className="w-full font-bold text-base py-6 rounded-xl shadow-md cursor-pointer gap-2 bg-amber-600 hover:bg-amber-700 text-white"
                >
                  <Sparkles className="size-4.5 fill-current" />
                  <span>{isEnrolling ? t("enrolling") : t("completePayment")}</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="lg"
                  onClick={() => onEnroll(course.id)}
                  disabled={isEnrolling}
                  className="w-full font-bold text-base py-6 rounded-xl shadow-md cursor-pointer gap-2"
                >
                  <Sparkles className="size-4.5 fill-current" />
                  <span>{isEnrolling ? t("enrolling") : t("enrollInCourse")}</span>
                </Button>
              )}

              {/* Activation Code Prompt */}
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setRedeemDialogOpen(true)}
                  className="inline-flex items-center gap-2 text-sm sm:text-base font-semibold text-muted-foreground hover:text-primary transition-colors cursor-pointer py-1 px-3 rounded-lg hover:bg-muted/50 lg:max-xl:flex-wrap lg:max-xl:justify-center lg:max-xl:gap-x-1.5 lg:max-xl:gap-y-0.5 lg:max-xl:text-sm"
                >
                  <KeyRound className="size-4 sm:size-5 text-primary" />
                  <span>{tRedeem("haveCodePrompt")}</span>
                  <span className="text-primary underline font-bold lg:max-xl:whitespace-nowrap">
                    {tRedeem("redeemHere")}
                  </span>
                </button>
              </div>

              {/* 4. "Course Contents" Feature List */}
              <div className="space-y-3 pt-3 border-t border-border/60">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t("courseContents")}
                </h3>

                <ul className="space-y-3 text-xs sm:text-sm text-foreground">
                  {/* Number of Lessons */}
                  {course.lessons_count > 0 && (
                    <li className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                        <BookOpen className="size-4" />
                      </div>
                      <span className="font-medium">
                        {tCourses("card.lessons", { count: course.lessons_count })}
                      </span>
                    </li>
                  )}

                  {/* Total Duration */}
                  {typeof course.duration_in_minutes === "number" &&
                    course.duration_in_minutes > 0 && (
                      <li className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 shrink-0">
                          <Clock className="size-4" />
                        </div>
                        <span className="font-medium">
                          {formatDurationDetail(course.duration_in_minutes, locale)}
                        </span>
                      </li>
                    )}

                  {/* Number of Sections */}
                  {course.sections_count > 0 && (
                    <li className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-purple-500/10 text-purple-600 shrink-0">
                        <BookOpen className="size-4" />
                      </div>
                      <span className="font-medium">
                        {tCourses("details.totalSections", { count: course.sections_count })}
                      </span>
                    </li>
                  )}

                  {/* Duration of permitted access */}
                  <li className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 shrink-0">
                      <Calendar className="size-4" />
                    </div>
                    <span className="font-medium">
                      {course.has_limited_access && course.access_duration_days
                        ? t("accessDuration", { days: course.access_duration_days })
                        : t("unlimitedAccess")}
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {mobileBar}
      <StudentRedeemCodeDialog open={redeemDialogOpen} onOpenChange={setRedeemDialogOpen} />

      {/* Free Preview Video & Content Modal */}
      <Dialog
        open={previewLessonId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewLessonId(null);
            setPreviewLessonDetail(null);
          }
        }}
      >
        <DialogContent className="md:min-w-3xl max-w-5xl w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto">
          <DialogHeader className="pb-3 border-b border-border/80">
            <div className="flex items-center gap-2">
              <Badge className="bg-emerald-600 text-white text-xs gap-1">
                <Sparkles className="size-3" />
                <span>{t("sectionsTab.freePreview")}</span>
              </Badge>
              <DialogTitle className="text-base sm:text-lg font-bold">
                {previewLessonTitle}
              </DialogTitle>
            </div>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {isPreviewLoading ? (
              <div className="aspect-video w-full rounded-xl bg-muted/60 flex items-center justify-center animate-pulse">
                <span className="text-xs text-muted-foreground">
                  {isRtl ? "جاري تحميل الدرس..." : "Loading preview..."}
                </span>
              </div>
            ) : previewLessonDetail?.video_url ? (
              <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black shadow-md border border-border/60">
                <CustomVideoPlayer
                  url={previewLessonDetail.video_url}
                  poster={previewLessonDetail.cover_image || course.cover_image || undefined}
                />
              </div>
            ) : previewLessonDetail ? (
              <div className="p-8 text-center bg-muted/20 border border-dashed rounded-xl">
                <p className="text-sm text-muted-foreground">
                  {isRtl
                    ? "هذا درس قراءة بدون فيديو."
                    : "This is a reading lesson without a video."}
                </p>
              </div>
            ) : null}

            {previewLessonDetail?.description && (
              <div className="p-4 rounded-xl bg-muted/30 border border-border/60 space-y-2">
                <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wide">
                  {isRtl ? "وصف الدرس" : "Lesson Overview"}
                </h4>
                <div className="prose prose-sm max-w-none text-foreground text-xs sm:text-sm">
                  <MarkdownViewer
                    content={resolveText(previewLessonDetail.description)}
                    isRtl={isRtl}
                  />
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}
