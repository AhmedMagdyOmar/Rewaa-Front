"use client";

import { Button } from "@/components/ui/button";
import { MobileActionBar, useMobileActionScreen } from "@/components/ui/mobile-action-bar";
import { RichText } from "@/components/ui/rich-text";
import { Skeleton } from "@/components/ui/skeleton";
import { useCourseExamAttempts } from "@/hooks/use-student-exams";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import type { BackendStudentExam, BackendStudentExamAttempt } from "@/types/api-contracts";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Eye,
  Hourglass,
  Info,
  Layers,
  Loader2,
  Lock,
  Play,
  PlayCircle,
  RotateCcw,
  Timer,
  XCircle,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { joinIsolated } from "@/lib/bidi";

interface StudentExamDetailsMobileProps {
  exam: BackendStudentExam;
  onStartExam: () => void;
  isStarting?: boolean;
  /** Opens the answers: of one attempt when given its id, otherwise of the counted result. */
  onViewAnswers?: (attemptId?: number) => void;
}

const RING_RADIUS = 36;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** Western digits in both languages, as everywhere else in the app's numbers. */
function formatDay(iso?: string | null, locale?: string) {
  if (!iso) return "";
  const date = new Date(iso);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleDateString(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Exam details on phones and tablets (hidden from lg up): what the exam is, where it stands for
 * the student (not started, in progress, graded, under review, locked, not enrolled, out of
 * attempts), their attempts, what it is linked to, and one action pinned at the bottom.
 */
export function StudentExamDetailsMobile({
  exam,
  onStartExam,
  isStarting = false,
  onViewAnswers,
}: StudentExamDetailsMobileProps) {
  const locale = useLocale();
  const t = useTranslations("studentDashboard.examDetailsPage");
  const tIntro = useTranslations("studentDashboard.examTakingPage.intro");
  const tExams = useTranslations("exams");
  useMobileActionScreen();

  const text = (field?: Record<string, string> | null) =>
    field ? field[locale] || field.ar || field.en || Object.values(field)[0] || "" : "";

  const isGeneral = exam.scope === "general";
  const access = exam.access;
  const accessState = isGeneral ? "available" : (access?.state ?? "available");
  const isLocked = accessState === "locked";
  const isNotEnrolled = accessState === "not_enrolled";
  const courseId = exam.course?.id ?? access?.course?.id ?? null;
  const courseTitle = text(exam.course?.title) || text(access?.course?.title);
  const courseHref = courseId ? `/student-dashboard/courses/${courseId}` : null;
  const lessonHref =
    courseId && access?.lesson_id ? `${courseHref}?lesson=${access.lesson_id}` : courseHref;

  const maxAttempts = exam.max_attempts || 1;
  const attemptsUsed = exam.attempts_used ?? 0;
  const remaining = exam.remaining_attempts ?? Math.max(0, maxAttempts - attemptsUsed);
  const isResume = exam.action === "resume" || Boolean(exam.current_attempt_id);
  const isExhausted =
    !isResume && (remaining === 0 || exam.start_block_reason === "maximum_attempts_reached");
  const blockReason = exam.start_block_reason;
  const canStart =
    exam.can_start !== false && !isExhausted && !isLocked && !isNotEnrolled && !isResume;

  const adopted = exam.adopted_result;
  const isPending = exam.result_status === "pending_review";
  const hasResult =
    Boolean(adopted) ||
    isPending ||
    exam.result_status === "passed" ||
    exam.result_status === "failed";
  const passed = adopted?.is_passed ?? exam.result_status === "passed";

  type Tone = "primary" | "passed" | "failed" | "pending" | "muted";
  const tone: Tone =
    isLocked || isNotEnrolled
      ? "muted"
      : hasResult && !isResume
        ? isPending
          ? "pending"
          : passed
            ? "passed"
            : "failed"
        : "primary";

  const heroClass: Record<Tone, string> = {
    primary: "from-primary via-primary to-primary-variant shadow-primary/25 dark:to-primary/70",
    passed: "from-emerald-500 via-emerald-600 to-emerald-700 shadow-emerald-500/25",
    failed: "from-rose-500 via-rose-600 to-rose-700 shadow-rose-500/25",
    pending: "from-amber-500 via-amber-600 to-orange-700 shadow-amber-500/25",
    muted: "from-slate-600 via-slate-700 to-slate-800 shadow-slate-900/25",
  };

  const status = isLocked
    ? {
        label: t("status.locked"),
        icon: Lock,
        className: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
      }
    : isNotEnrolled
      ? { label: t("status.notEnrolled"), icon: Lock, className: "bg-muted text-muted-foreground" }
      : isResume
        ? {
            label: t("status.inProgress"),
            icon: Clock,
            className: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
          }
        : isPending
          ? {
              label: t("status.pending"),
              icon: Hourglass,
              className: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
            }
          : hasResult
            ? passed
              ? {
                  label: t("status.passed"),
                  icon: CheckCircle2,
                  className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                }
              : {
                  label: t("status.failed"),
                  icon: XCircle,
                  className: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
                }
            : {
                label: t("status.notStarted"),
                icon: Info,
                className: "bg-primary/10 text-primary",
              };
  const StatusIcon = status.icon;

  const category =
    exam.classification_label ||
    (exam.classification &&
    tExams.has(`category.${exam.classification}` as Parameters<typeof tExams.has>[0])
      ? tExams(`category.${exam.classification}` as Parameters<typeof tExams>[0])
      : "");
  const byLine = joinIsolated([exam.instructor?.full_name, text(exam.educational_stage?.name)]);
  const description = text(exam.description).trim();

  // Attempt history: the server lists attempts for course exams only.
  const showHistory = !isGeneral && Boolean(courseId) && attemptsUsed > 0 && !isNotEnrolled;
  const {
    data: attempts,
    isLoading: isAttemptsLoading,
    isError: isAttemptsError,
  } = useCourseExamAttempts(courseId, exam.id, showHistory);
  const finishedAttempts = React.useMemo(
    () =>
      (attempts ?? [])
        .filter((a) => a.status !== "in_progress")
        .sort((a, b) => b.attempt_number - a.attempt_number),
    [attempts],
  );

  // What blocks the exam, if anything, shown as one card above the details.
  const exhaustedCard = {
    title: t("lock.exhaustedTitle"),
    desc: t("lock.exhaustedDesc", {
      used: attemptsUsed,
      max: tIntro("maxAttemptsAllowedText", { count: maxAttempts }),
    }),
  };
  let lockCard: { title: string; desc: string } | null = null;
  if (isLocked) {
    lockCard = {
      title: t("lock.lockedTitle"),
      desc: t(`lock.reason.${access?.lock_reason ?? "default"}` as Parameters<typeof t>[0]),
    };
  } else if (isNotEnrolled) {
    lockCard = { title: t("lock.notEnrolledTitle"), desc: t("lock.notEnrolledDesc") };
  } else if (!isResume && !hasResult) {
    if (blockReason === "exam_ended") {
      lockCard = { title: t("lock.endedTitle"), desc: t("lock.endedDesc") };
    } else if (blockReason === "no_questions") {
      lockCard = { title: t("lock.noQuestionsTitle"), desc: t("lock.noQuestionsDesc") };
    } else if (isExhausted) {
      lockCard = exhaustedCard;
    }
  }

  const isFinalAttempt = canStart && maxAttempts > 1 && remaining === 1;
  const percentage = adopted ? Math.round(adopted.percentage) : null;
  // The hero shows the counted score (rather than the exam facts or the pending note).
  const showsScore = hasResult && !isPending && !isResume && adopted != null;

  const facts = [
    { value: exam.questions_count, label: t("facts.questions") },
    { value: exam.duration_minutes, label: t("facts.minutes") },
    { value: `${exam.passing_percentage}%`, label: t("facts.passing") },
    { value: maxAttempts, label: t("facts.attempts") },
  ];

  const linkedIcon =
    exam.scope === "lesson" ? PlayCircle : exam.scope === "section" ? Layers : BookOpen;
  const LinkedIcon = linkedIcon;
  const linkedSubtitle =
    exam.scope === "lesson"
      ? t("linked.lesson")
      : exam.scope === "section"
        ? t("linked.section")
        : t("linked.course");

  const guidelines = [
    { icon: Timer, text: tIntro("guidelineTimer") },
    { icon: RotateCcw, text: tIntro("guidelineSkipping") },
    { icon: Clock, text: tIntro("guidelineAutoSubmit") },
    { icon: CheckCircle2, text: tIntro("guidelineSubmission") },
  ];

  // ── The action pinned at the bottom ──
  const startButton = (label: string, icon: React.ReactNode) => (
    <Button
      onClick={onStartExam}
      disabled={isStarting}
      className="h-12 flex-1 gap-2 rounded-2xl text-[15px] font-bold shadow-md shadow-primary/25"
    >
      {isStarting ? <Loader2 className="size-4 animate-spin" /> : icon}
      {label}
    </Button>
  );
  const playIcon = <Play className="size-4 fill-current rtl:rotate-180" />;

  let action: React.ReactNode;
  if (isNotEnrolled && courseHref) {
    action = (
      <Button asChild className="h-12 flex-1 gap-2 rounded-2xl text-[15px] font-bold">
        <Link href={courseHref}>
          <BookOpen className="size-4" />
          {t("actions.enroll")}
        </Link>
      </Button>
    );
  } else if (isLocked && lessonHref) {
    action = (
      <Button asChild className="h-12 flex-1 gap-2 rounded-2xl text-[15px] font-bold">
        <Link href={lessonHref}>
          {playIcon}
          {access?.lesson_id ? t("actions.goToLesson") : t("actions.openCourse")}
        </Link>
      </Button>
    );
  } else if (isResume) {
    action = startButton(t("actions.resume"), playIcon);
  } else if (hasResult) {
    action = (
      <>
        {onViewAnswers && (
          <Button
            variant="outline"
            onClick={() => onViewAnswers()}
            className="h-12 flex-1 gap-2 rounded-2xl text-[15px] font-bold"
          >
            <Eye className="size-4" />
            {t("actions.viewAnswers")}
          </Button>
        )}
        {canStart && startButton(t("actions.retake"), <RotateCcw className="size-4" />)}
      </>
    );
  } else if (canStart) {
    action = (
      <>
        <div className="shrink-0 text-xs leading-snug text-muted-foreground">
          {t("remaining")}
          <span className="block text-lg font-extrabold text-foreground tabular-nums">
            {t("remainingValue", { remaining, max: maxAttempts })}
          </span>
        </div>
        {startButton(t("actions.start"), playIcon)}
      </>
    );
  } else {
    action = (
      <Button disabled className="h-12 flex-1 gap-2 rounded-2xl text-[15px] font-bold">
        <Lock className="size-4" />
        {t("actions.unavailable")}
      </Button>
    );
  }

  // Below the hero: the attempts and the link on one side, about and the guidelines on the
  // other (two columns on tablets, one stack on phones in the same order).
  const historyBlock = showHistory ? (
    <section key="history">
      <div className="mt-2 mb-2 flex items-baseline justify-between gap-2 px-1">
        <h3 className="text-[15px] font-bold">{t("history.title")}</h3>
        {onViewAnswers && finishedAttempts.length > 0 && (
          <span className="text-xs text-muted-foreground">{t("history.hint")}</span>
        )}
      </div>
      <div className="divide-y divide-border/60 overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm">
        {isAttemptsLoading ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        ) : isAttemptsError ? (
          <p className="p-4 text-sm text-muted-foreground">{t("history.error")}</p>
        ) : (
          finishedAttempts.map((attempt) => (
            <AttemptRow
              key={attempt.id}
              attempt={attempt}
              isAdopted={attempt.is_best_attempt === true || adopted?.attempt_id === attempt.id}
              locale={locale}
              onOpen={onViewAnswers ? () => onViewAnswers(attempt.id) : undefined}
            />
          ))
        )}
      </div>
    </section>
  ) : null;
  const linkedBlock =
    !isGeneral && courseTitle && lessonHref ? (
      <section key="linked">
        <h3 className="mt-2 mb-2 px-1 text-[15px] font-bold">{t("linked.title")}</h3>
        <Link
          href={lessonHref}
          className="flex items-center gap-3 rounded-3xl border border-border/60 bg-card p-3.5 shadow-sm active:bg-muted/50"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <LinkedIcon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span
              dir="auto"
              className="block truncate text-sm font-bold md:line-clamp-2 md:whitespace-normal"
            >
              {courseTitle}
            </span>
            <span className="block text-xs text-muted-foreground">{linkedSubtitle}</span>
          </span>
          <ChevronLeft className="size-5 shrink-0 text-muted-foreground ltr:rotate-180" />
        </Link>
      </section>
    ) : null;
  const aboutBlock = description ? (
    <section key="about" className="rounded-3xl border border-border/60 bg-card p-4 shadow-sm">
      <h3 className="mb-1.5 text-[15px] font-bold">{t("about")}</h3>
      <RichText
        content={description}
        className="max-w-full text-[13px] leading-relaxed text-muted-foreground"
      />
    </section>
  ) : null;
  const guideBlock =
    !hasResult && !isLocked && !isNotEnrolled ? (
      <section key="guide">
        <h3 className="mt-2 mb-2 px-1 text-[15px] font-bold">{t("beforeStart")}</h3>
        <div className="divide-y divide-border/60 rounded-3xl border border-border/60 bg-card px-4 shadow-sm">
          {guidelines.map(({ icon: Icon, text: line }) => (
            <div key={line} className="flex items-start gap-3 py-3">
              <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="text-[13px] leading-relaxed">{line}</p>
            </div>
          ))}
          {exam.ends_at && (
            <div className="flex items-start gap-3 py-3">
              <Calendar className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="text-[13px] leading-relaxed">
                {t("availableUntil", { date: formatDay(exam.ends_at, locale) })}
              </p>
            </div>
          )}
        </div>
      </section>
    ) : null;
  let sideA = [historyBlock, linkedBlock].filter(Boolean);
  let sideB = [aboutBlock, guideBlock].filter(Boolean);
  if (sideA.length === 0) {
    sideA = sideB.slice(0, 1);
    sideB = sideB.slice(1);
  } else if (sideB.length === 0 && sideA.length > 1) {
    sideB = sideA.slice(1);
    sideA = sideA.slice(0, 1);
  }
  // A section heading opening a column loses its top margin so both columns start level.
  const columnClass = "space-y-3 md:[&>section:first-child>:first-child]:mt-0";

  return (
    <div className="space-y-3 lg:hidden">
      {/* Title row */}
      <div className="flex items-center gap-3">
        <Button asChild variant="outline" size="icon" className="h-9 w-9 shrink-0 rounded-full">
          <Link href="/student-dashboard/exams">
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{t("title")}</h1>
        <span
          className={cn(
            "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold",
            status.className,
          )}
        >
          <StatusIcon className="size-3.5" />
          {status.label}
        </span>
      </div>

      {/* Hero */}
      <section
        className={cn(
          "relative overflow-hidden rounded-3xl bg-linear-to-br p-5 text-white shadow-lg md:p-6",
          heroClass[tone],
        )}
      >
        <div className="absolute -end-12 -top-16 size-44 rounded-full bg-white/10" />
        {/* Tablets: the title and the score sit side by side instead of far apart in a wide card */}
        <div className={cn("relative", showsScore && "md:flex md:items-center md:gap-8")}>
          <div className="md:min-w-0 md:flex-1">
            <div className="flex flex-wrap gap-1.5">
              {[category, text(exam.subject?.name)].filter(Boolean).map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg bg-white/20 px-2 py-0.5 text-[11px] font-bold md:text-xs"
                >
                  {tag}
                </span>
              ))}
            </div>
            <h2 dir="auto" className="mt-2 text-xl leading-snug font-extrabold md:text-2xl">
              {text(exam.title)}
            </h2>
            {byLine && <p className="mt-1 text-xs text-white/80 md:text-sm">{byLine}</p>}
          </div>

          {showsScore && adopted ? (
            <div className="mt-4 flex items-center justify-between gap-4 md:mt-0 md:shrink-0 md:justify-end md:gap-6 md:rounded-2xl md:bg-white/12 md:py-3 md:ps-5 md:pe-3">
              <div className="min-w-0">
                <p className="text-xs text-white/85">
                  {t("bestResult", { number: adopted.attempt_number })}
                </p>
                <p dir="ltr" className="w-fit text-5xl leading-tight font-extrabold tabular-nums">
                  {adopted.score}
                  <span className="text-xl text-white/75">/{adopted.max_score}</span>
                </p>
                <p className="text-xs text-white/85">
                  {t.rich("passingLine", {
                    percent: exam.passing_percentage,
                    n: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
                  })}
                </p>
              </div>
              <div className="relative size-22 shrink-0">
                <svg viewBox="0 0 86 86" className="size-full -rotate-90">
                  <circle
                    cx="43"
                    cy="43"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="rgb(255 255 255 / 0.25)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="43"
                    cy="43"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="#fff"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={RING_LENGTH}
                    strokeDashoffset={RING_LENGTH * (1 - Math.min(100, percentage ?? 0) / 100)}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-lg font-extrabold tabular-nums">
                  {percentage}%
                </span>
              </div>
            </div>
          ) : isPending && !isResume ? (
            <div className="mt-4 flex items-start gap-3 rounded-2xl bg-white/15 p-3 md:p-4">
              <Hourglass className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="text-sm font-bold">{t("pendingTitle")}</p>
                <p className="text-xs text-white/85">{t("pendingDesc")}</p>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-4 gap-2 text-center md:mt-5 md:gap-3">
              {facts.map((fact) => (
                <div key={fact.label} className="rounded-2xl bg-white/12 px-1 py-2.5 md:py-3">
                  <div
                    dir="ltr"
                    className="text-lg leading-tight font-extrabold tabular-nums md:text-xl"
                  >
                    {fact.value}
                  </div>
                  <div className="text-[11px] text-white/80 md:text-xs">{fact.label}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Quick facts once the exam has a result (the hero then shows the score) */}
      {hasResult && !isResume && (
        <div className="grid grid-cols-3 gap-2 md:gap-3">
          {[
            {
              value: `${Math.min(attemptsUsed, maxAttempts)} / ${maxAttempts}`,
              label: t("facts.attempts"),
            },
            { value: exam.questions_count, label: t("facts.questions") },
            {
              value: t("minutesShort", { count: exam.duration_minutes }),
              label: t("facts.duration"),
            },
          ].map((fact) => (
            <div
              key={fact.label}
              className="rounded-2xl border border-border/60 bg-card p-3 text-center shadow-sm md:p-3.5"
            >
              <p dir="ltr" className="text-base font-extrabold tabular-nums md:text-lg">
                {fact.value}
              </p>
              <p className="text-[11px] text-muted-foreground md:text-xs">{fact.label}</p>
            </div>
          ))}
        </div>
      )}

      {lockCard && (
        <div className="flex items-start gap-3 rounded-3xl bg-amber-500/10 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <Lock className="size-5" />
          </span>
          <div>
            <p className="text-[15px] font-bold">{lockCard.title}</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
              {lockCard.desc}
            </p>
          </div>
        </div>
      )}

      {isFinalAttempt && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-700 dark:text-amber-300">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{tIntro("finalAttemptWarning")}</span>
        </div>
      )}

      {sideB.length > 0 ? (
        <div className="space-y-3 md:grid md:grid-cols-2 md:items-start md:gap-4 md:space-y-0">
          <div className={columnClass}>{sideA}</div>
          <div className={columnClass}>{sideB}</div>
        </div>
      ) : (
        sideA
      )}

      <MobileActionBar>{action}</MobileActionBar>
    </div>
  );
}

function AttemptRow({
  attempt,
  isAdopted,
  locale,
  onOpen,
}: {
  attempt: BackendStudentExamAttempt;
  isAdopted: boolean;
  locale: string;
  onOpen?: () => void;
}) {
  const t = useTranslations("studentDashboard.examDetailsPage.history");
  const pending = attempt.status === "pending_review";
  const passed = attempt.is_passed === true;
  const minutes = attempt.elapsed_seconds != null ? Math.round(attempt.elapsed_seconds / 60) : null;
  const meta = [
    formatDay(attempt.submitted_at, locale),
    minutes != null ? t("minutes", { count: minutes }) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const toneClass = pending
    ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
    : passed
      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : "bg-rose-500/10 text-rose-700 dark:text-rose-300";

  const body = (
    <>
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl text-[15px] font-extrabold tabular-nums",
          toneClass,
        )}
      >
        {attempt.attempt_number}
      </span>
      <span className="min-w-0 flex-1 text-start">
        <span className="flex items-center gap-1.5">
          <span className="text-sm font-bold">
            {t("attempt", { number: attempt.attempt_number })}
          </span>
          {isAdopted && (
            <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              {t("adopted")}
            </span>
          )}
        </span>
        {meta && <span className="block text-xs text-muted-foreground">{meta}</span>}
      </span>
      <span className="shrink-0 text-end">
        {pending ? (
          <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
            {t("pending")}
          </span>
        ) : (
          <>
            <span
              className={cn(
                "block text-base font-extrabold tabular-nums",
                passed
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400",
              )}
            >
              {attempt.percentage != null ? `${Math.round(attempt.percentage)}%` : "—"}
            </span>
            {attempt.score != null && (
              <span dir="ltr" className="block text-[11px] text-muted-foreground tabular-nums">
                {attempt.score} / {attempt.max_score}
              </span>
            )}
          </>
        )}
      </span>
    </>
  );

  const rowClass = "flex w-full items-center gap-3 px-4 py-3";
  return onOpen ? (
    <button type="button" onClick={onOpen} className={cn(rowClass, "active:bg-muted/50")}>
      {body}
    </button>
  ) : (
    <div className={rowClass}>{body}</div>
  );
}
