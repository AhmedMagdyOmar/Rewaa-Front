"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useMyCourses } from "@/hooks/use-my-courses";
import { useStudentExams, useStudentGeneralExams } from "@/hooks/use-student-exams";
import { useStudentWebsiteWallet } from "@/hooks/use-student-wallet";
import { cn } from "@/lib/utils";
import { BookOpen, ChevronRight, FileCheck2, TrendingUp, Wallet } from "lucide-react";
import { Link } from "@/i18n/routing";
import type * as React from "react";
import { useTranslations } from "next-intl";

interface StudentGeneralOverviewProps {
  generalPerformance?: number;
  coursesCount?: number;
  walletBalance?: number;
  examsSolved?: number;
  correctQuestions?: number;
  wrongQuestions?: number;
}

export function StudentGeneralOverview({
  generalPerformance: propGeneralPerformance,
  coursesCount: propCoursesCount,
  walletBalance: propWalletBalance,
  examsSolved: propExamsSolved,
  correctQuestions: propCorrectQuestions,
  wrongQuestions: propWrongQuestions,
}: StudentGeneralOverviewProps) {
  const t = useTranslations("studentDashboard.overview");
  const tCommon = useTranslations("common");

  // 1. Fetch Enrolled Courses from live API
  const { data: myCoursesData, isLoading: isLoadingCourses } = useMyCourses();
  const liveCoursesCount = myCoursesData?.pagination?.total ?? myCoursesData?.courses?.length ?? 0;
  const displayedCoursesCount =
    propCoursesCount !== undefined ? propCoursesCount : liveCoursesCount;

  // 2. Fetch Wallet Balance from live API
  const { data: walletData, isLoading: isLoadingWallet } = useStudentWebsiteWallet();
  const liveWalletBalance = walletData?.balance !== undefined ? Number(walletData.balance) : 0;
  const displayedWalletBalance =
    propWalletBalance !== undefined ? propWalletBalance : liveWalletBalance;
  const currencyCode = walletData?.currency_code || "EGP";
  const currency =
    currencyCode === "EGP"
      ? tCommon("egp")
      : currencyCode === "SAR"
        ? tCommon("sar")
        : currencyCode;

  // 3. Fetch Completed Exams from live API (both course-specific and general platform exams)
  const { data: courseExamsData, isLoading: isLoadingCourseExams } = useStudentExams({
    tab: "completed",
    per_page: 50,
  });

  const { data: generalExamsData, isLoading: isLoadingGeneralExams } = useStudentGeneralExams({
    tab: "completed",
    per_page: 50,
  });

  const isLoadingExams = isLoadingCourseExams || isLoadingGeneralExams;

  const completedCourseExams = courseExamsData?.exams ?? [];
  const completedGeneralExams = generalExamsData?.exams ?? [];
  const completedExams = [...completedCourseExams, ...completedGeneralExams];

  const courseExamsCount = courseExamsData?.tab_counts?.completed ?? completedCourseExams.length;
  const generalExamsCount = generalExamsData?.tab_counts?.completed ?? completedGeneralExams.length;
  const liveExamsCount = courseExamsCount + generalExamsCount;

  const displayedExamsSolved = propExamsSolved !== undefined ? propExamsSolved : liveExamsCount;

  // 4. Calculate Aggregate Questions Performance across completed exams
  let aggregateTotalQuestions = 0;
  let aggregateCorrectAnswers = 0;
  let aggregateScoreSum = 0;
  let examsWithScores = 0;

  completedExams.forEach((exam) => {
    if (exam.adopted_result) {
      examsWithScores += 1;
      aggregateScoreSum += Number(exam.adopted_result.percentage || 0);
    }
    // Estimate questions count from questions_count field
    const qCount = Number(exam.questions_count || 0);
    if (qCount > 0) {
      aggregateTotalQuestions += qCount;
      const passPct = Number(exam.adopted_result?.percentage || 0);
      aggregateCorrectAnswers += Math.round((passPct / 100) * qCount);
    }
  });

  const liveCorrectQuestions = aggregateCorrectAnswers;
  const liveWrongQuestions = Math.max(0, aggregateTotalQuestions - aggregateCorrectAnswers);

  const displayedCorrect =
    propCorrectQuestions !== undefined ? propCorrectQuestions : liveCorrectQuestions;
  const displayedWrong = propWrongQuestions !== undefined ? propWrongQuestions : liveWrongQuestions;

  const totalQuestions = displayedCorrect + displayedWrong;
  const correctPct = totalQuestions > 0 ? Math.round((displayedCorrect / totalQuestions) * 100) : 0;
  const wrongPct = totalQuestions > 0 ? 100 - correctPct : 0;

  const averagePerformancePct =
    examsWithScores > 0 ? Math.round(aggregateScoreSum / examsWithScores) : 0;

  const performancePercentage =
    propGeneralPerformance !== undefined
      ? propGeneralPerformance
      : averagePerformancePct > 0
        ? averagePerformancePct
        : correctPct;

  return (
    <section className="space-y-4">
      {/* Header */}
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          {t("title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {/* From tablets (md) up: level card beside a column of tiles. */}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* General level: blue gradient card with the answered-questions breakdown */}
        <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-primary via-primary to-primary-variant p-5 text-white shadow-lg shadow-primary/25 sm:p-6">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-16 -end-12 size-48 rounded-full bg-white/10 blur-sm"
          />
          <div className="relative flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-white/85">{t("generalPerformance")}</p>
              {isLoadingExams ? (
                <Skeleton className="h-14 w-28 bg-white/20" />
              ) : (
                <p className="text-5xl font-black leading-tight tracking-tight sm:text-6xl">
                  {performancePercentage}%
                </p>
              )}
            </div>
            <div
              aria-hidden
              className="flex size-20 shrink-0 items-center justify-center rounded-full border-[6px] border-white/20 bg-white/5 sm:size-24"
            >
              <TrendingUp className="size-8 text-white sm:size-9" />
            </div>
          </div>

          {/* Counters */}
          <div className="relative mt-5 grid grid-cols-3 divide-x divide-white/15 rounded-2xl bg-white/10 py-3 rtl:divide-x-reverse">
            <div className="flex flex-col items-center gap-1 px-2">
              <span className="text-2xl font-bold leading-none">
                {isLoadingExams ? "–" : totalQuestions.toLocaleString("en-US")}
              </span>
              <span className="text-xs text-white/75">{t("questionsAnswered")}</span>
            </div>
            <div className="flex flex-col items-center gap-1 border-s border-white/15 px-2">
              <span className="flex items-center gap-1.5 text-2xl font-bold leading-none">
                {isLoadingExams ? "–" : displayedCorrect.toLocaleString("en-US")}
                <span className="size-2 rounded-full bg-emerald-400" />
              </span>
              <span className="text-xs text-white/75">{t("correctAnswers")}</span>
            </div>
            <div className="flex flex-col items-center gap-1 border-s border-white/15 px-2">
              <span className="flex items-center gap-1.5 text-2xl font-bold leading-none">
                {isLoadingExams ? "–" : displayedWrong.toLocaleString("en-US")}
                <span className="size-2 rounded-full bg-rose-400" />
              </span>
              <span className="text-xs text-white/75">{t("wrongAnswers")}</span>
            </div>
          </div>

          {/* Answered-questions progress bar (correct / wrong) */}
          {!isLoadingExams && (
            <div className="relative mt-4 space-y-1.5">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full bg-emerald-400 transition-all duration-500"
                  style={{ width: `${correctPct}%` }}
                />
                <div
                  className="h-full bg-rose-400 transition-all duration-500"
                  style={{ width: `${wrongPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-medium text-white/80">
                <span>
                  {correctPct}% {t("correctAnswers")}
                </span>
                <span>
                  {wrongPct}% {t("wrongAnswers")}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Compact tiles */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-1">
          <StatTile
            label={t("coursesEnrolled")}
            icon={<BookOpen className="size-5" />}
            chipClass="bg-primary/10 text-primary"
            loading={isLoadingCourses}
            value={displayedCoursesCount.toLocaleString("en-US")}
          />
          <StatTile
            label={t("examsSolved")}
            icon={<FileCheck2 className="size-5" />}
            chipClass="bg-purple-500/10 text-purple-600"
            loading={isLoadingExams}
            value={displayedExamsSolved.toLocaleString("en-US")}
          />
          <StatTile
            href="/student-dashboard/wallet"
            label={t("walletBalance")}
            icon={<Wallet className="size-5" />}
            chipClass="bg-emerald-500/15 text-emerald-600"
            // Phones: a row to itself, so a long balance always fits.
            tileClass="max-sm:col-span-2 max-sm:flex-row max-sm:items-center border-emerald-500/20 bg-linear-to-br from-emerald-500/10 via-card to-card"
            loading={isLoadingWallet}
            value={displayedWalletBalance.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
            unit={currency}
          />
        </div>
      </div>
    </section>
  );
}

interface StatTileProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  chipClass: string;
  loading: boolean;
  unit?: string;
  href?: string;
  tileClass?: string;
}

function StatTile({
  label,
  value,
  icon,
  chipClass,
  loading,
  unit,
  href,
  tileClass,
}: StatTileProps) {
  const cls = cn(
    "flex min-w-0 flex-col items-start gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-sm transition-colors sm:p-4 md:flex-row md:items-center md:gap-4",
    href && "hover:border-emerald-500/50",
    tileClass,
  );
  const body = (
    <>
      <div
        className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", chipClass)}
      >
        {icon}
      </div>
      <div className="min-w-0 space-y-0.5 md:flex-1">
        {loading ? (
          <Skeleton className="h-7 w-12" />
        ) : (
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-2xl font-black leading-tight text-foreground">
            {value}
            {unit && <span className="text-xs font-semibold text-emerald-600">{unit}</span>}
          </p>
        )}
        <p className="text-[11px] leading-snug text-muted-foreground sm:text-xs">{label}</p>
      </div>
      {href && (
        <ChevronRight className="ms-auto size-5 shrink-0 text-muted-foreground sm:max-md:hidden rtl:rotate-180" />
      )}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
