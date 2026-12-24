"use client";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/routing";
import { formatDuration } from "@/lib/utils";
import type { AvailableCourse } from "@/types/api-contracts";
import {
  ArrowLeft,
  Atom,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock,
  Dna,
  FlaskConical,
  Languages,
  Tag,
  User,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import * as React from "react";
import { toPlainText } from "@/lib/rich-content";
import { cn } from "@/lib/utils";
import { canOptimizeImage } from "@/lib/image-optimization";
import { joinIsolated } from "@/lib/bidi";

export function renderSubjectIcon(subjectName: string, className = "size-3.5"): React.ReactNode {
  if (subjectName.includes("فيزياء")) return <Atom className={className} />;
  if (subjectName.includes("كيمياء")) return <FlaskConical className={className} />;
  if (subjectName.includes("أحياء") || subjectName.includes("علوم"))
    return <Dna className={className} />;
  if (
    subjectName.includes("رياضيات") ||
    subjectName.includes("تفاضل") ||
    subjectName.includes("جبر")
  )
    return <Calculator className={className} />;
  if (
    subjectName.includes("إنجليزي") ||
    subjectName.includes("فرنسي") ||
    subjectName.includes("لغات")
  )
    return <Languages className={className} />;
  return <BookOpen className={className} />;
}

/** Whole days until the discount really ends; null without a date, once over, or far away. */
function discountDaysLeft(endsAt?: string | null): number | null {
  if (!endsAt) return null;
  const days = Math.ceil((new Date(endsAt).getTime() - Date.now()) / 86_400_000);
  return days > 0 && days <= 14 ? days : null;
}

interface StudentAvailableCourseCardProps {
  course: AvailableCourse;
  enrollHref?: string;
  isEnrolled?: boolean;
  hasPendingOrder?: boolean;
  /** Phones/tablets get a compact row (cover beside the text) instead of the tall card. */
  compactOnMobile?: boolean;
  /** Tablets only (640–1023px) get the compact row; phones keep the tall card. */
  compactOnTablet?: boolean;
}

export function StudentAvailableCourseCard({
  course,
  enrollHref,
  isEnrolled = false,
  hasPendingOrder = false,
  compactOnMobile = false,
  compactOnTablet = false,
}: StudentAvailableCourseCardProps) {
  const locale = useLocale();
  const enrolled = isEnrolled || Boolean(course.is_enrolled);
  const tCourses = useTranslations("courses");
  const tCommon = useTranslations("common");
  const tStudent = useTranslations("studentDashboard.latestCourses");
  const [imageError, setImageError] = React.useState(false);
  const [avatarError, setAvatarError] = React.useState(false);

  // Resolve bilingual field by active locale
  const resolveText = (field: Record<string, string> | string | null | undefined): string => {
    if (!field) return "";
    if (typeof field === "string") return field;
    return field[locale] || field.ar || field.en || Object.values(field)[0] || "";
  };

  const title = resolveText(course.title);
  const description = resolveText(course.description);
  const stageName = resolveText(course.educational_stage?.name);
  const subjectName = resolveText(course.subject?.name);

  // Category / Feature Type
  const categoryLabel =
    course.category_label || (course.category ? resolveText(course.category) : "");

  // Pricing calculations
  const isFree = course.is_free || course.final_price === 0;
  const hasActiveDiscount =
    course.has_discount && course.is_discount_active && course.discount_percentage > 0;
  const currency = course.currency_code || "EGP";

  const showImage = Boolean(course.cover_image) && !imageError;
  const targetHref = enrollHref || `/student-dashboard/courses/${course.id}`;

  // Teacher initials
  const instructorName = course.instructor?.full_name || "";
  const nameParts = instructorName.trim().split(/\s+/).filter(Boolean);
  const initials =
    nameParts.length >= 2
      ? `${nameParts[0].charAt(0)}${nameParts[1].charAt(0)}`
      : instructorName.slice(0, 2);

  const isPendingOrder = hasPendingOrder || Boolean(course.has_pending_order);
  const saved = hasActiveDiscount ? course.base_price - course.final_price : 0;
  const daysLeft = saved > 0 ? discountDaysLeft(course.discount_ends_at) : null;
  // The server may send the amounts as text ("80.00").
  const price = (value: number) => Number(value).toLocaleString("en-US");
  const currencyLabel = currency === "EGP" ? tCommon("egp") : currency;

  const compactCard =
    compactOnMobile || compactOnTablet ? (
      <Link
        href={targetHref}
        className={cn(
          "flex gap-3 rounded-3xl border border-border/60 bg-card p-3 shadow-sm transition-colors active:bg-muted/40 lg:hidden",
          !compactOnMobile && "max-sm:hidden",
        )}
      >
        <div className="relative w-24 shrink-0 self-stretch overflow-hidden rounded-2xl bg-muted">
          {showImage ? (
            <Image
              src={course.cover_image!}
              alt={title || "Course cover"}
              fill
              unoptimized={!canOptimizeImage(course.cover_image)}
              onError={() => setImageError(true)}
              className="object-cover"
              sizes="96px"
            />
          ) : (
            <div className="flex h-full min-h-24 w-full items-center justify-center bg-primary/10 text-primary">
              {renderSubjectIcon(subjectName || title, "size-7")}
            </div>
          )}
          {hasActiveDiscount && (
            <span
              dir="ltr"
              className="absolute top-1.5 start-1.5 rounded-md bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums"
            >
              -{course.discount_percentage}%
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col py-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {subjectName && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                {subjectName}
              </span>
            )}
            {stageName && (
              <span className="truncate rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {stageName}
              </span>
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
              course.lessons_count > 0
                ? tCourses("card.lessonsShort", { count: course.lessons_count })
                : null,
            ])}
          </p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-2">
            {enrolled ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5" />
                {tStudent("enrolled")}
              </span>
            ) : isFree ? (
              <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                {tCourses("card.free")}
              </span>
            ) : (
              <span className="flex items-baseline gap-1 tabular-nums">
                <span className="text-base font-extrabold text-foreground">
                  {price(course.final_price)}
                </span>
                <span className="text-[10px] font-bold text-muted-foreground">{currencyLabel}</span>
                {hasActiveDiscount && (
                  <span className="ms-0.5 text-[11px] text-muted-foreground line-through">
                    {price(course.base_price)}
                  </span>
                )}
              </span>
            )}
            <span
              className={cn(
                "shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold",
                enrolled
                  ? "bg-primary/10 text-primary"
                  : isPendingOrder
                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                    : "bg-primary text-primary-foreground shadow-sm shadow-primary/25",
              )}
            >
              {enrolled
                ? tStudent("openCourse")
                : isPendingOrder
                  ? tStudent("underReview")
                  : course.has_unpaid_order
                    ? tStudent("completePayment")
                    : tStudent("enrollNow")}
            </span>
          </div>
        </div>
      </Link>
    ) : null;

  return (
    <>
      {compactCard}
      <article
        className={cn(
          "group relative flex flex-col justify-between rounded-2xl bg-card border border-border/70 shadow-xs hover:shadow-lg hover:border-primary/40 transition-all duration-300 hover:-translate-y-1 overflow-hidden text-start h-full max-lg:rounded-3xl max-lg:shadow-sm max-lg:hover:translate-y-0",
          compactOnMobile && "max-lg:hidden",
          compactOnTablet && "sm:max-lg:hidden",
        )}
      >
        {/* ────────────────────────────────────────────────────────────────────────
          Top Half: Cover Image & Floating Badges (Landing style)
      ──────────────────────────────────────────────────────────────────────── */}
        <div className="group flex flex-col bg-card rounded-xl border border-border/60 overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 max-lg:rounded-none max-lg:border-0 max-lg:shadow-none">
          <div className="relative aspect-video w-full overflow-hidden bg-muted flex items-center justify-center">
            {showImage ? (
              <Image
                src={course.cover_image!}
                alt={title || "Course cover"}
                fill
                unoptimized={!canOptimizeImage(course.cover_image)}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                onError={() => setImageError(true)}
                className="object-cover transition-transform duration-500 ease-out group-hover:scale-105 opacity-90 group-hover:opacity-95"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground/50 w-full h-full">
                <BookOpen className="size-10" />
              </div>
            )}

            <div className="absolute inset-0 bg-linear-to-t from-black/50 via-transparent to-black/20" />

            {/* Badges Overlay (Subject + Category/Discount on start, Subject icon on end) */}
            <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2 z-10">
              <div className="flex items-center gap-1.5 flex-wrap">
                {subjectName && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/95 dark:bg-slate-900/90 backdrop-blur-md text-slate-900 dark:text-white text-[11px] font-bold shadow-xs">
                    {subjectName}
                  </span>
                )}
                {stageName && !subjectName && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/95 dark:bg-slate-900/90 backdrop-blur-md text-slate-900 dark:text-white text-[11px] font-bold shadow-xs">
                    {stageName}
                  </span>
                )}
                {categoryLabel && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-400/90 dark:bg-amber-500/90 backdrop-blur-md text-[#4A3900] text-[11px] font-extrabold shadow-xs">
                    {categoryLabel}
                  </span>
                )}
                {hasActiveDiscount && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/90 text-white text-[10px] font-bold shadow-xs backdrop-blur-xs">
                    <Tag className="size-3 shrink-0" />
                    <span>{course.discount_percentage}%</span>
                  </span>
                )}
              </div>

              <div className="size-7 rounded-lg bg-black/40 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shrink-0 shadow-xs group-hover:scale-105 transition-transform duration-300">
                {renderSubjectIcon(subjectName || title)}
              </div>
            </div>

            {/* Duration or Lessons Pill (Bottom-start) */}
            {(Boolean(course.duration_in_minutes && course.duration_in_minutes > 0) ||
              course.lessons_count > 0) && (
              <div className="absolute bottom-2.5 inset-s-2.5 z-10">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white text-[11px] font-medium shadow-xs">
                  {course.duration_in_minutes && course.duration_in_minutes > 0 ? (
                    <>
                      <Clock className="size-3 text-amber-400" />
                      <span>{formatDuration(course.duration_in_minutes, locale)}</span>
                    </>
                  ) : (
                    <>
                      <BookOpen className="size-3 text-amber-400" />
                      <span>{tCourses("card.lessonsShort", { count: course.lessons_count })}</span>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Title & Stage / Description */}
          <div className="p-4 pb-3">
            <Link href={targetHref}>
              <h3
                dir="auto"
                className="text-base sm:text-lg font-bold text-foreground group-hover:text-primary transition-colors duration-200 line-clamp-2 leading-snug mb-1.5 cursor-pointer"
              >
                {title}
              </h3>
            </Link>
            {stageName && subjectName && (
              <p className="text-xs text-primary/80 font-medium mb-1">{stageName}</p>
            )}
            {description && (
              <p
                dir="auto"
                className="text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed font-normal"
              >
                {toPlainText(description)}
              </p>
            )}
          </div>
        </div>

        {/* ────────────────────────────────────────────────────────────────────────
          Card Footer: Teacher Avatar & Price + Action CTA Button
      ──────────────────────────────────────────────────────────────────────── */}
        <div className="p-4 pt-0 mt-auto">
          <div className="pt-3 border-t border-border/50 flex items-center justify-between gap-3">
            {/* Teacher Avatar & Name */}
            {course.instructor?.full_name ? (
              <Link
                href={`/student-dashboard/teachers/${course.instructor.id}`}
                className="flex items-center gap-2.5 min-w-0 group/teacher"
              >
                <div className="relative size-8 rounded-full overflow-hidden bg-primary/10 border border-border/60 shrink-0 flex items-center justify-center">
                  {course.instructor.avatar && !avatarError ? (
                    <Image
                      src={course.instructor.avatar}
                      alt={course.instructor.full_name}
                      fill
                      unoptimized={!canOptimizeImage(course.instructor.avatar)}
                      sizes="32px"
                      onError={() => setAvatarError(true)}
                      className="object-cover group-hover/teacher:scale-105 transition-transform duration-300"
                    />
                  ) : initials ? (
                    <span className="text-xs font-bold text-primary">{initials}</span>
                  ) : (
                    <User className="size-4 text-primary/70" />
                  )}
                </div>
                <div className="min-w-0 text-start">
                  <p
                    dir="auto"
                    className="text-xs font-bold text-foreground truncate group-hover/teacher:text-primary transition-colors"
                  >
                    {course.instructor.full_name}
                  </p>
                  <p className="text-[10px] text-muted-foreground truncate">
                    {subjectName || tCourses("card.teacher")}
                  </p>
                </div>
              </Link>
            ) : (
              <div className="text-xs text-muted-foreground">{subjectName}</div>
            )}

            {/* Price Tag */}
            <div className="text-end shrink-0">
              {isFree ? (
                <span className="inline-block text-sm font-black text-emerald-600 dark:text-emerald-400">
                  {tCourses("card.free")}
                </span>
              ) : (
                <div className="flex items-baseline gap-1.5 tabular-nums">
                  {hasActiveDiscount && (
                    <span className="text-sm text-muted-foreground line-through">
                      {price(course.base_price)}
                    </span>
                  )}
                  <span className="text-xl font-extrabold text-foreground">
                    {price(course.final_price)}
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">{currencyLabel}</span>
                </div>
              )}
              {/* Without an end date to tell, what the discount saves fits under the price. */}
              {saved > 0 && !daysLeft && !enrolled && (
                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  {tStudent("save", { amount: `${price(saved)} ${currencyLabel}` })}
                </p>
              )}
            </div>
          </div>

          {/* What the discount saves and its real end date, when that is near */}
          {saved > 0 && daysLeft && !enrolled && (
            <p className="mt-3 flex flex-wrap items-center justify-between gap-x-3 rounded-lg bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400">
              <span>{tStudent("save", { amount: `${price(saved)} ${currencyLabel}` })}</span>
              <span className="font-semibold">{tStudent("endsIn", { count: daysLeft })}</span>
            </p>
          )}

          {/* Action CTA Button */}
          <Button
            asChild
            variant={
              enrolled
                ? "outline"
                : hasPendingOrder || course.has_pending_order
                  ? "secondary"
                  : "default"
            }
            className={`mt-3.5 w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 cursor-pointer ${
              enrolled
                ? "border-primary text-primary hover:bg-primary/10"
                : hasPendingOrder || course.has_pending_order
                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/20"
                  : "bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs group-hover:shadow-md"
            }`}
          >
            <Link href={targetHref}>
              {enrolled ? (
                <span>{tStudent("goToCourse")}</span>
              ) : hasPendingOrder || course.has_pending_order ? (
                <span className="flex items-center justify-center gap-1.5">
                  <Clock className="size-4 shrink-0 animate-pulse text-amber-500" />
                  <span>{tStudent("underReview")}</span>
                </span>
              ) : course.has_unpaid_order ? (
                <span>{tStudent("completePayment")}</span>
              ) : (
                <>
                  <span>{tStudent("enrollNow")}</span>
                  <ArrowLeft className="size-3.5 rtl:rotate-0 ltr:rotate-180 group-hover:-translate-x-1 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </Link>
          </Button>
        </div>
      </article>
    </>
  );
}
