"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/routing";
import type { BackendStudentExam } from "@/types/api-contracts";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileQuestion,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { DashboardCard } from "../overview/dashboard-card";

interface StudentExamIntroViewProps {
  exam: BackendStudentExam;
  onStartExam: () => void;
  isStarting?: boolean;
}

export function StudentExamIntroView({
  exam,
  onStartExam,
  isStarting = false,
}: StudentExamIntroViewProps) {
  const locale = useLocale();
  const t = useTranslations("studentDashboard.examTakingPage.intro");
  const tGlobal = useTranslations("studentDashboard.examResultPage");
  const tExams = useTranslations("exams");

  const getLocalizedString = (field?: Record<string, string> | null) => {
    if (!field) return "";
    return field[locale] || field.ar || field.en || Object.values(field)[0] || "";
  };

  const titleStr = getLocalizedString(exam.title);
  const stageStr = getLocalizedString(exam.educational_stage?.name);
  const subjectStr = getLocalizedString(exam.subject?.name);
  const courseTitleStr = getLocalizedString(exam.course?.title);
  const teacherName = exam.instructor?.full_name;

  const formatCategory = (cat?: string | null, catLabel?: string | null) => {
    if (catLabel) return catLabel;
    if (!cat) return "";
    const key = cat as Parameters<typeof tExams.has>[0];
    return tExams.has(`category.${key}` as Parameters<typeof tExams.has>[0])
      ? tExams(`category.${key}` as Parameters<typeof tExams>[0])
      : cat;
  };

  const maxAttempts = exam.max_attempts || 1;
  const attemptsUsed = exam.attempts_used ?? 0;
  const currentAttempt =
    exam.action === "resume" ? attemptsUsed || 1 : Math.min(maxAttempts, attemptsUsed + 1);
  const remainingAttempts = exam.remaining_attempts ?? Math.max(0, maxAttempts - attemptsUsed);
  const isFinalAttempt = currentAttempt === maxAttempts && maxAttempts > 1 && remainingAttempts > 0;
  const isAttemptsExhausted =
    remainingAttempts === 0 ||
    exam.start_block_reason === "maximum_attempts_reached" ||
    (attemptsUsed >= maxAttempts && exam.action !== "resume");
  const canStart = exam.can_start !== false && !isAttemptsExhausted;
  const maxAttemptsText = t("maxAttemptsAllowedText", { count: maxAttempts });

  const metaStr = [courseTitleStr || subjectStr, teacherName].filter(Boolean).join(" · ");
  const guidelines = [
    { icon: Timer, text: t("guidelineTimer") },
    { icon: RotateCcw, text: t("guidelineSkipping") },
    { icon: Clock, text: t("guidelineAutoSubmit") },
    { icon: CheckCircle2, text: t("guidelineSubmission") },
  ];

  // ── Phones/tablets: blue hero like the home page's level card, guideline rows and a start
  //    button that stays in reach above the tab bar. Desktop keeps its two-column layout. ──
  const mobileView = (
    <div className="space-y-4 lg:hidden">
      <div className="flex items-center gap-3">
        <Button asChild variant="outline" size="icon" className="h-9 w-9 rounded-full shrink-0">
          <Link href="/student-dashboard/exams">
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </Link>
        </Button>
        <h1 className="text-lg font-bold text-foreground">{t("detailsTitle")}</h1>
      </div>

      <div className="rounded-3xl bg-linear-to-br from-primary via-primary to-primary-variant p-5 text-white shadow-lg shadow-primary/25">
        <div className="flex items-center gap-2 text-xs text-white/80">
          {metaStr && (
            <span dir="auto" className="min-w-0 truncate">
              {metaStr}
            </span>
          )}
          <span className="ms-auto shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 font-semibold text-white">
            {formatCategory(exam.classification, exam.classification_label)}
          </span>
        </div>
        <h2 dir="auto" className="mt-2 text-xl leading-snug font-extrabold">
          {titleStr}
        </h2>
        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          {[
            { value: exam.questions_count, label: t("facts.questions") },
            { value: exam.duration_minutes, label: t("facts.minutes") },
            { value: `${exam.passing_percentage}%`, label: t("facts.passing") },
            {
              value: isAttemptsExhausted
                ? `${maxAttempts}/${maxAttempts}`
                : `${currentAttempt}/${maxAttempts}`,
              label: t("facts.attempt"),
            },
          ].map((fact) => (
            <div key={fact.label} className="rounded-2xl bg-white/12 px-1 py-2.5">
              <div dir="ltr" className="text-lg leading-tight font-extrabold tabular-nums">
                {fact.value}
              </div>
              <div className="text-[11px] text-white/80">{fact.label}</div>
            </div>
          ))}
        </div>
      </div>

      {isFinalAttempt && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-700 dark:text-amber-300">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{t("finalAttemptWarning")}</span>
        </div>
      )}
      {isAttemptsExhausted && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{t("maxAttemptsReachedNotice", { maxAttemptsText })}</span>
        </div>
      )}

      <div className="rounded-3xl border border-border/60 bg-card p-2 shadow-sm">
        <h3 className="px-3 pt-2 pb-1 text-sm font-bold text-foreground">{t("guidelinesTitle")}</h3>
        {guidelines.map(({ icon: Icon, text }) => (
          <div key={text} className="flex items-start gap-3 rounded-2xl px-3 py-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-4" />
            </span>
            <p className="pt-1.5 text-[13px] leading-relaxed text-foreground/90">{text}</p>
          </div>
        ))}
      </div>

      <div className="sticky bottom-[calc(var(--mobile-bottom-nav-height,0px)+env(safe-area-inset-bottom,0px)+0.75rem)] z-20">
        {isAttemptsExhausted ? (
          exam.adopted_result ? (
            <Button
              asChild
              variant="outline"
              className="h-13 w-full gap-2 rounded-2xl bg-card text-base font-bold shadow-lg"
            >
              <Link href={`/student-dashboard/exams/${exam.id}`}>
                <FileCheck2 className="size-4" />
                {t("viewResultButton")}
              </Link>
            </Button>
          ) : null
        ) : (
          <Button
            onClick={onStartExam}
            disabled={!canStart || isStarting}
            className="h-13 w-full gap-2 rounded-2xl text-base font-bold shadow-lg shadow-primary/30"
          >
            {isStarting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Play className="size-4 fill-current rtl:rotate-180" />
            )}
            {exam.action === "resume" ? tExams("actions.resume") : t("startExamButton")}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 pb-12 w-full max-w-5xl mx-auto max-lg:pb-4">
      {mobileView}
      <div className="space-y-6 max-lg:hidden">
        {/* ── 1. Top Header with Standard Round Back Button ──────────────────── */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 max-sm:items-start">
            <Button asChild variant="outline" size="icon" className="h-9 w-9 rounded-full shrink-0">
              <Link href="/student-dashboard/exams">
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              </Link>
            </Button>

            <div className="space-y-0.5 max-sm:min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl max-sm:text-xl max-sm:leading-snug">
                  {titleStr}
                </h1>
                <Badge variant="secondary" className="text-xs font-semibold">
                  {formatCategory(exam.classification, exam.classification_label)}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                <span>{[subjectStr, stageStr].filter(Boolean).join(" • ")}</span>
                {teacherName && (
                  <>
                    <span>•</span>
                    <span className="font-medium text-foreground">{teacherName}</span>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* ── 2. Hero Card ──────────────────────────────────────────────────── */}
        <div className="rounded-2xl border border-primary/20 bg-linear-to-br from-primary/10 via-card to-background p-6 sm:p-8 shadow-xs space-y-4 max-sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary">
                  <Sparkles className="size-3.5" />
                  <span>{t("title")}</span>
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-500/15 border border-purple-500/30 text-purple-700">
                  <RotateCcw className="size-3.5" />
                  <span>
                    {isAttemptsExhausted
                      ? tGlobal("sidebar.retakeUnavailable") || t("triesCount", { count: 0 })
                      : t("currentAttempt", { current: currentAttempt, max: maxAttempts })}
                  </span>
                </div>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-foreground">{t("title")}</h2>
              <p className="text-xs sm:text-sm text-muted-foreground">{t("subtitle")}</p>
            </div>

            {isAttemptsExhausted ? (
              exam.adopted_result ? (
                <Button
                  asChild
                  size="lg"
                  className="rounded-xl font-bold gap-2 text-sm sm:text-base h-12 px-6 bg-secondary hover:bg-secondary/80 text-foreground border border-border shadow-sm self-start sm:self-auto cursor-pointer max-sm:w-full"
                >
                  <Link href={`/student-dashboard/exams/${exam.id}`}>
                    <FileCheck2 className="size-4" />
                    <span>{t("viewResultButton")}</span>
                  </Link>
                </Button>
              ) : (
                <Button
                  disabled
                  size="lg"
                  className="rounded-xl font-bold gap-2 text-sm sm:text-base h-12 px-6 bg-muted text-muted-foreground self-start sm:self-auto cursor-not-allowed opacity-75 max-sm:w-full"
                >
                  <AlertCircle className="size-4" />
                  <span>{tGlobal("sidebar.retakeUnavailable")}</span>
                </Button>
              )
            ) : (
              <Button
                onClick={onStartExam}
                disabled={!canStart || isStarting}
                size="lg"
                className="rounded-xl font-bold gap-2 text-sm sm:text-base h-12 px-6 bg-primary hover:bg-primary/90 text-white shadow-md self-start sm:self-auto cursor-pointer disabled:opacity-50 max-sm:w-full"
              >
                {isStarting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Play className="size-4 fill-current rtl:rotate-180" />
                )}
                <span>
                  {exam.action === "resume"
                    ? tExams("actions.resume") || t("startExamButton")
                    : t("startExamButton")}
                </span>
              </Button>
            )}
          </div>

          {/* Banner for exhausted attempts */}
          {isAttemptsExhausted && (
            <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive flex items-start gap-3">
              <AlertCircle className="size-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-bold">
                  {t("maxAttemptsReachedNotice", { maxAttemptsText })}
                </p>
                <p className="text-xs opacity-90">
                  {t("triesAllowed")}: {maxAttemptsText}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ── 3. Grid: Details & Guidelines ─────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start max-sm:gap-5">
          {/* Left: Important Guidelines (7 Cols) */}
          <div className="md:col-span-7 space-y-4">
            <DashboardCard className="p-6 space-y-4 max-sm:p-4">
              <h3 className="text-base font-bold text-foreground border-b border-border/60 pb-3 flex items-center gap-2">
                <AlertCircle className="size-4 text-amber-600" />
                <span>{t("guidelinesTitle")}</span>
              </h3>

              <div className="space-y-3.5 text-xs text-foreground/90 max-sm:space-y-2.5">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/40 border border-border/40">
                  <Timer className="size-4 text-blue-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{t("guidelineTimer")}</p>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/40 border border-border/40">
                  <RotateCcw className="size-4 text-purple-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{t("guidelineSkipping")}</p>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/40 border border-border/40">
                  <Clock className="size-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{t("guidelineAutoSubmit")}</p>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/40 border border-border/40">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{t("guidelineSubmission")}</p>
                </div>
              </div>
            </DashboardCard>
          </div>

          {/* Right: Key Exam Metrics (5 Cols) */}
          <div className="md:col-span-5 space-y-4">
            <DashboardCard className="p-6 space-y-4 max-sm:p-4">
              <h3 className="text-base font-bold text-foreground border-b border-border/60 pb-3 flex items-center gap-2">
                <FileCheck2 className="size-4 text-primary" />
                <span>{t("detailsTitle")}</span>
              </h3>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <FileQuestion className="size-3.5 text-primary" />
                    {t("totalQuestions")}
                  </span>
                  <span className="font-bold text-foreground">
                    {t("questionsCount", { count: exam.questions_count })}
                  </span>
                </div>

                <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Clock className="size-3.5 text-blue-600" />
                    {t("duration")}
                  </span>
                  <span className="font-bold text-foreground">
                    {t("durationMinutes", { count: exam.duration_minutes })}
                  </span>
                </div>

                <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Award className="size-3.5 text-amber-600" />
                    {t("passingScore")}
                  </span>
                  <span className="font-bold text-amber-600">
                    {t("passingPercentage", { percent: exam.passing_percentage })}
                  </span>
                </div>

                <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <RotateCcw className="size-3.5 text-purple-600" />
                    {t("currentAttemptLabel")}
                  </span>
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="font-bold text-purple-700">
                      {t("currentAttempt", { current: currentAttempt, max: maxAttempts })}
                    </span>
                    {maxAttempts > 1 && (
                      <span className="text-[11px] text-muted-foreground">
                        {t("remainingAttemptsCount", { count: remainingAttempts })}
                      </span>
                    )}
                  </div>
                </div>

                {courseTitleStr && (
                  <div className="flex justify-between items-center py-1.5 border-b border-border/40">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <BookOpen className="size-3.5 text-primary" />
                      {tGlobal("sidebar.sourceCourse")}
                    </span>
                    <span
                      dir="auto"
                      className="font-semibold text-foreground truncate max-w-40 max-sm:max-w-[55%]"
                    >
                      {courseTitleStr}
                    </span>
                  </div>
                )}
              </div>

              {isFinalAttempt && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 flex items-center gap-2">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{t("finalAttemptWarning")}</span>
                </div>
              )}

              <div className="pt-2">
                {isAttemptsExhausted ? (
                  exam.adopted_result ? (
                    <Button
                      asChild
                      className="w-full rounded-xl font-bold gap-2 bg-secondary hover:bg-secondary/80 text-foreground border border-border shadow-xs cursor-pointer max-lg:h-11"
                    >
                      <Link href={`/student-dashboard/exams/${exam.id}`}>
                        <FileCheck2 className="size-3.5" />
                        <span>{t("viewResultButton")}</span>
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      disabled
                      className="w-full rounded-xl font-bold gap-2 bg-muted text-muted-foreground opacity-75 cursor-not-allowed shadow-none max-lg:h-11"
                    >
                      <AlertCircle className="size-3.5" />
                      <span>{tGlobal("sidebar.retakeUnavailable")}</span>
                    </Button>
                  )
                ) : (
                  <Button
                    onClick={onStartExam}
                    disabled={!canStart || isStarting}
                    className="w-full rounded-xl font-bold gap-2 bg-primary hover:bg-primary/90 text-white shadow-xs cursor-pointer disabled:opacity-50 max-lg:h-11"
                  >
                    {isStarting ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Play className="size-3.5 fill-current rtl:rotate-180" />
                    )}
                    <span>
                      {exam.action === "resume"
                        ? tExams("actions.resume") || t("startExamButton")
                        : t("startExamButton")}
                    </span>
                  </Button>
                )}
              </div>
            </DashboardCard>
          </div>
        </div>
      </div>
    </div>
  );
}
