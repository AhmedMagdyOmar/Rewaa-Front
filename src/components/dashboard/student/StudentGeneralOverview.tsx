"use client";

import { DashboardCard } from "@/components/dashboard/overview/dashboard-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyCourses } from "@/hooks/use-my-courses";
import { useStudentExams, useStudentGeneralExams } from "@/hooks/use-student-exams";
import { useStudentWebsiteWallet } from "@/hooks/use-student-wallet";
import { cn } from "@/lib/utils";
import {
  BookOpen,
  FileCheck2,
  HelpCircle,
  type LucideIcon,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

/** Circular progress ring for the mobile performance card. */
function PerformanceRing({ value }: { value: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <svg viewBox="0 0 84 84" className="size-21 shrink-0 -rotate-90" aria-hidden="true">
      <circle
        cx="42"
        cy="42"
        r={radius}
        fill="none"
        stroke="rgb(255 255 255 / 0.18)"
        strokeWidth="8"
      />
      <circle
        cx="42"
        cy="42"
        r={radius}
        fill="none"
        stroke="white"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - clamped / 100)}
        className="transition-[stroke-dashoffset] duration-700 ease-out"
      />
    </svg>
  );
}

function StatTile({
  icon: Icon,
  tone,
  label,
  value,
  suffix,
  isLoading,
  className,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: ReactNode;
  suffix?: string;
  isLoading?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-full flex-col gap-2.5 rounded-2xl border border-border/60 bg-card p-3 shadow-xs sm:flex-row sm:items-center sm:gap-3.5 sm:p-4",
        className,
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-xl sm:size-11",
          tone,
        )}
      >
        <Icon className="size-4 sm:size-5" />
      </span>
      <div className="mt-auto min-w-0 space-y-1 sm:mt-0">
        {isLoading ? (
          <Skeleton className="h-6 w-10" />
        ) : (
          <p className="flex flex-wrap items-baseline gap-x-1 gap-y-0.5 text-xl font-black leading-none text-foreground sm:text-2xl">
            <span className="max-w-full truncate">{value}</span>
            {suffix && (
              <span className="text-[0.625rem] font-semibold text-emerald-600">{suffix}</span>
            )}
          </p>
        )}
        <p className="line-clamp-2 text-[0.6875rem] leading-snug text-muted-foreground sm:text-xs">
          {label}
        </p>
      </div>
    </div>
  );
}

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
  const locale = useLocale();
  const isAr = locale === "ar";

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
  const currency = walletData?.currency_code || (isAr ? t("currency") : "EGP");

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

      {/* Phones + tablets: app-style summary — performance hero + compact stat tiles */}
      <div className="space-y-3 sm:space-y-4 lg:hidden">
        <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-primary to-primary-variant p-5 text-white shadow-[0_14px_34px_-14px_rgb(0_127_255/0.65)] sm:p-7">
          <div
            className="pointer-events-none absolute -top-12 -end-10 size-40 rounded-full bg-white/10"
            aria-hidden="true"
          />
          <div className="relative flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium text-white/80">{t("generalPerformance")}</p>
              {isLoadingExams ? (
                <Skeleton className="h-10 w-20 bg-white/20" />
              ) : (
                <p className="text-4xl font-black leading-none tracking-tight sm:text-5xl">
                  {performancePercentage}%
                </p>
              )}
            </div>
            <div className="relative shrink-0">
              <PerformanceRing value={isLoadingExams ? 0 : performancePercentage} />
              <TrendingUp
                className="absolute inset-0 m-auto size-7 text-white"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-3 divide-x divide-white/15 rounded-2xl bg-white/10 py-3 text-center sm:mt-6 sm:py-4">
            <div className="px-1">
              <p className="text-lg font-bold leading-tight">
                {isLoadingExams ? "–" : totalQuestions.toLocaleString("en-US")}
              </p>
              <p className="mt-0.5 text-[0.6875rem] text-white/75">{t("questionsSolved")}</p>
            </div>
            <div className="px-1">
              <p className="flex items-center justify-center gap-1 text-lg font-bold leading-tight">
                <span className="size-1.5 rounded-full bg-emerald-300" aria-hidden="true" />
                {isLoadingExams ? "–" : displayedCorrect}
              </p>
              <p className="mt-0.5 text-[0.6875rem] text-white/75">{t("correctAnswers")}</p>
            </div>
            <div className="px-1">
              <p className="flex items-center justify-center gap-1 text-lg font-bold leading-tight">
                <span className="size-1.5 rounded-full bg-rose-300" aria-hidden="true" />
                {isLoadingExams ? "–" : displayedWrong}
              </p>
              <p className="mt-0.5 text-[0.6875rem] text-white/75">{t("wrongAnswers")}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <StatTile
            icon={BookOpen}
            tone="bg-primary/10 text-primary"
            label={t("coursesEnrolled")}
            isLoading={isLoadingCourses}
            value={displayedCoursesCount}
          />
          <StatTile
            icon={FileCheck2}
            tone="bg-purple-500/10 text-purple-600"
            label={t("examsSolved")}
            isLoading={isLoadingExams}
            value={displayedExamsSolved}
          />
          <Link
            href="/student-dashboard/wallet"
            className="block active:scale-[0.97] transition-transform"
          >
            <StatTile
              icon={Wallet}
              tone="bg-emerald-500/15 text-emerald-600"
              label={t("walletBalance")}
              isLoading={isLoadingWallet}
              value={displayedWalletBalance.toLocaleString("en-US")}
              suffix={currency}
              className="border-emerald-500/25 bg-linear-to-br from-emerald-500/10 via-card to-card"
            />
          </Link>
        </div>
      </div>

      {/* 5 Stats Cards Grid (tablet / desktop) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 max-lg:hidden">
        {/* Card 1: General Performance / المستوى العام */}
        <DashboardCard className="p-5 flex flex-col justify-between gap-3 bg-card hover:border-amber-500/40 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {t("generalPerformance")}
            </span>
            <div className="size-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
              <TrendingUp className="size-4.5" />
            </div>
          </div>
          <div className="space-y-0.5">
            {isLoadingExams ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-black text-foreground">
                  {performancePercentage}%
                </span>
              </div>
            )}
          </div>
        </DashboardCard>

        {/* Card 2: Number of Courses Enrolled In */}
        <DashboardCard className="p-5 flex flex-col justify-between gap-3 bg-card hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {t("coursesEnrolled")}
            </span>
            <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <BookOpen className="size-4.5" />
            </div>
          </div>
          <div className="space-y-0.5">
            {isLoadingCourses ? (
              <Skeleton className="h-8 w-12" />
            ) : (
              <span className="text-2xl sm:text-3xl font-black text-foreground">
                {displayedCoursesCount}
              </span>
            )}
          </div>
        </DashboardCard>

        {/* Card 3: Wallet Balance */}
        <Link href="/student-dashboard/wallet" className="block">
          <DashboardCard className="p-5 h-full flex flex-col justify-between gap-3 bg-linear-to-br from-emerald-500/10 via-card to-card border-emerald-500/20 hover:border-emerald-500/50 hover:shadow-md transition-all cursor-pointer">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {t("walletBalance")}
              </span>
              <div className="size-9 rounded-xl bg-emerald-500/20 text-emerald-600 flex items-center justify-center shrink-0">
                <Wallet className="size-4.5" />
              </div>
            </div>
            <div className="space-y-0.5">
              {isLoadingWallet ? (
                <Skeleton className="h-8 w-24" />
              ) : (
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-3xl font-black text-foreground">
                    {displayedWalletBalance.toLocaleString("en-US")}
                  </span>
                  <span className="text-xs font-semibold text-emerald-600">{currency}</span>
                </div>
              )}
            </div>
          </DashboardCard>
        </Link>

        {/* Card 4: Number of Exams Solved */}
        <DashboardCard className="p-5 flex flex-col justify-between gap-3 bg-card hover:border-purple-500/40 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">{t("examsSolved")}</span>
            <div className="size-9 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center shrink-0">
              <FileCheck2 className="size-4.5" />
            </div>
          </div>
          <div className="space-y-0.5">
            {isLoadingExams ? (
              <Skeleton className="h-8 w-12" />
            ) : (
              <span className="text-2xl sm:text-3xl font-black text-foreground">
                {displayedExamsSolved}
              </span>
            )}
          </div>
        </DashboardCard>

        {/* Card 5: Number of Questions Solved (Correct & Wrong Breakdown) */}
        <DashboardCard className="p-5 flex flex-col justify-between gap-3 bg-card sm:col-span-2 lg:col-span-1 hover:border-primary/40 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {t("questionsSolved")}
            </span>
            <div className="size-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
              <HelpCircle className="size-4.5" />
            </div>
          </div>

          <div className="space-y-2">
            {isLoadingExams ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <>
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl sm:text-3xl font-black text-foreground">
                    {totalQuestions.toLocaleString("en-US")}
                  </span>
                  <span className="text-xs font-mono text-muted-foreground">{correctPct}%</span>
                </div>

                {/* Dual Segment Progress Bar */}
                <div className="h-2.5 w-full rounded-full bg-rose-500/20 overflow-hidden flex">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${correctPct}%` }}
                  />
                  <div
                    className="h-full bg-rose-500 transition-all duration-500"
                    style={{ width: `${wrongPct}%` }}
                  />
                </div>

                {/* Breakdown labels */}
                <div className="flex items-center justify-between text-[11px] pt-0.5 font-medium">
                  <span className="flex items-center gap-1 text-emerald-600">
                    <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
                    <span>
                      {displayedCorrect} {t("correctAnswers")}
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-rose-600">
                    <span className="size-1.5 rounded-full bg-rose-500 shrink-0" />
                    <span>
                      {displayedWrong} {t("wrongAnswers")}
                    </span>
                  </span>
                </div>
              </>
            )}
          </div>
        </DashboardCard>
      </div>
    </section>
  );
}
