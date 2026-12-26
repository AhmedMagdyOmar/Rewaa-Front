/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import {
  ArrowLeft,
  ArrowUpDown,
  Award,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Pencil,
  Percent,
  RefreshCw,
  Search,
  Sliders,
  TrendingDown,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import * as React from "react";
import {
  Bar,
  CartesianGrid,
  LabelList,
  BarChart as RechartsBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { PhoneLink } from "@/components/ui/phone-link";
import { Skeleton } from "@/components/ui/skeleton";
import { ContentPagination } from "../../common/content-pagination";
import { DashboardCard } from "../../overview/dashboard-card";

import { useProviderExam, useProviderExamStatistics } from "@/hooks/use-exams";
import { useDebouncedSearch } from "@/hooks/use-debounce";
import { mapBackendExamToFrontend, scoreDistribution } from "@/lib/adapters/exam-adapters";
import type { ExamStatisticsParams } from "@/types/api-contracts";
import type { QuestionDifficulty } from "@/types/exam";
import type { ScoreDistributionBand } from "@/types/exam-stats";

interface ExamStatsClientProps {
  examId: string;
}

const difficulties = ["easy", "medium", "hard"] as const;

export function ExamStatsClient({ examId }: ExamStatsClientProps) {
  const format = useFormatter();
  const locale = useLocale();
  const isAr = locale === "ar";

  const t = useTranslations("exams");
  const tStats = useTranslations("exams.stats");
  const tKpi = useTranslations("exams.stats.kpi");
  const tCharts = useTranslations("exams.stats.charts");
  const tDiff = useTranslations("exams.stats.difficulty");
  const tTable = useTranslations("exams.stats.studentResults");
  const tDetails = useTranslations("exams.details");

  const {
    data: backendExam,
    isLoading: isExamLoading,
    refetch: refetchExam,
  } = useProviderExam(examId);

  const [filters, setFilters] = React.useState<ExamStatisticsParams>({
    result: "all",
    sort: "highest",
    page: 1,
    per_page: 8,
  });
  const updateFilters = (
    changes: Partial<Pick<ExamStatisticsParams, "search" | "result" | "sort">>,
  ) => setFilters((prev) => ({ ...prev, ...changes, page: 1 }));
  const search = useDebouncedSearch({
    value: filters.search ?? "",
    onChange: (search) => updateFilters({ search: search.trim() || undefined }),
  });
  const {
    data: stats,
    isLoading: isStatsLoading,
    isFetching: isRefreshing,
    isPlaceholderData,
    isRefetchError,
    dataUpdatedAt: lastUpdatedTime,
    refetch: refetchStats,
  } = useProviderExamStatistics(examId, filters);

  const isLoading = isExamLoading || isStatsLoading;
  const exam = React.useMemo(
    () => backendExam && mapBackendExamToFrontend(backendExam, locale),
    [backendExam, locale],
  );
  const [timeAgoText, setTimeAgoText] = React.useState("");
  const [isMounted, setIsMounted] = React.useState(false);

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  const loadData = () => Promise.all([refetchExam(), refetchStats()]);
  const isFilterActive = search.value.trim() !== "" || filters.result !== "all";
  const handleResetFilters = () => {
    search.onClear();
    updateFilters({ result: "all" });
  };

  // Compute time ago text dynamically
  React.useEffect(() => {
    if (!lastUpdatedTime) return;
    const updateAgo = () => {
      const now = new Date();
      const diffMs = now.getTime() - lastUpdatedTime;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);

      if (diffMins < 1) {
        setTimeAgoText(tStats("justNow"));
      } else if (diffMins < 60) {
        setTimeAgoText(tStats("minutesAgo", { count: diffMins }));
      } else {
        setTimeAgoText(tStats("hoursAgo", { count: diffHours }));
      }
    };

    updateAgo();
    const interval = setInterval(updateAgo, 30000); // every 30s
    return () => clearInterval(interval);
  }, [lastUpdatedTime, tStats]);

  if (isLoading) {
    return (
      <div className="space-y-6 pb-12">
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-64 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 max-sm:gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="lg:col-span-2 h-80 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (!exam || !stats) {
    return (
      <div className="p-12 text-center space-y-4">
        <h2 className="text-xl font-bold text-foreground">{tStats("loadError")}</h2>
        <Button onClick={loadData}>{tStats("refresh")}</Button>
        <Button asChild variant="outline">
          <Link href={`/${locale}/dashboard/exams`}>
            <ArrowLeft className="h-4 w-4 me-2 rtl:rotate-180" />
            {tDetails("backToExams")}
          </Link>
        </Button>
      </div>
    );
  }

  const { summary, pagination, results } = stats;
  const { result: resultFilter, sort: sortBy } = filters;
  const {
    current_page: currentPage,
    last_page: totalPages,
    total: totalItems,
    per_page: itemsPerPage,
  } = pagination;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const hasGrades = summary.graded_students_count > 0;
  const percentage = (value: number | null) =>
    value === null
      ? "—"
      : format.number(value / 100, { style: "percent", maximumFractionDigits: 2 });
  const sortOptions: { value: ExamStatisticsParams["sort"]; label: string }[] = [
    { value: "highest", label: tTable("sortScoreDesc") },
    { value: "lowest", label: tTable("sortScoreAsc") },
    { value: "latest", label: tTable("sortNewest") },
  ];
  const currentSortLabel = sortOptions.find((o) => o.value === sortBy)?.label;

  // Difficulty color styles
  const difficultyConfig: Record<
    QuestionDifficulty,
    { label: string; dotColor: string; textColor: string; bgColor: string }
  > = {
    easy: {
      label: tDiff("easy"),
      dotColor: "bg-emerald-500",
      textColor: "text-emerald-600",
      bgColor: "bg-emerald-500/10 border-emerald-500/20",
    },
    medium: {
      label: tDiff("medium"),
      dotColor: "bg-amber-500",
      textColor: "text-amber-600",
      bgColor: "bg-amber-500/10 border-amber-500/20",
    },
    hard: {
      label: tDiff("hard"),
      dotColor: "bg-rose-500",
      textColor: "text-rose-600",
      bgColor: "bg-rose-500/10 border-rose-500/20",
    },
  };

  return (
    <div className="space-y-6 pb-12 max-sm:space-y-5 max-sm:pb-4">
      {/* ── 1. HEADER ROW ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        {/* Left: Back button + Title & Subtitle */}
        <div className="flex items-center gap-3 xl:min-w-0">
          <Button asChild variant="outline" size="icon" className="h-9 w-9 rounded-full shrink-0">
            <Link href={`/${locale}/dashboard/exams`}>
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </Button>

          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl max-sm:text-xl max-sm:leading-snug">
                {exam.title}
              </h1>
            </div>
            <p className="text-xs text-muted-foreground font-medium">{tStats("subtitle")}</p>
          </div>
        </div>

        {/* Right: Last Updated Info + Refresh Button + Edit Exam Button */}
        <div className="flex items-center gap-4 flex-wrap self-start xl:self-auto xl:flex-nowrap xl:shrink-0 max-sm:grid max-sm:grid-cols-2 max-sm:gap-2 max-sm:self-stretch sm:max-xl:ps-12">
          <div className="flex items-center gap-2 text-xs text-muted-foreground max-sm:col-span-2">
            <span>{tStats("lastUpdatedAt")}</span>
            <span className="font-semibold text-foreground">{timeAgoText}</span>
            {isRefetchError && (
              <span role="alert" className="text-destructive">
                {tStats("loadError")}
              </span>
            )}
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7 rounded-full text-foreground/80 hover:text-primary hover:bg-muted cursor-pointer transition-colors shadow-2xs"
              onClick={loadData}
              disabled={isRefreshing}
              title={tStats("refresh")}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-primary" : ""}`}
              />
              <span className="sr-only">{tStats("refresh")}</span>
            </Button>
          </div>

          <Button
            asChild
            size="sm"
            variant="default"
            className="gap-1.5 font-bold shadow-2xs bg-primary hover:bg-primary/90 max-sm:h-10 max-sm:min-w-0"
          >
            <Link href={`/${locale}/dashboard/exams/${exam.id}/submissions`}>
              <Award className="h-3.5 w-3.5" />
              <span>{tStats("grading")}</span>
            </Link>
          </Button>

          <Button
            asChild
            size="sm"
            variant="outline"
            className="gap-1.5 font-semibold shadow-2xs max-sm:h-10 max-sm:min-w-0"
          >
            <Link href={`/${locale}/dashboard/exams/${exam.id}/edit`}>
              <Pencil className="h-3.5 w-3.5" />
              <span>{tDetails("editExam")}</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* ── 2. 5 KEY STAT CARDS ────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-6 xl:grid-cols-5 gap-4 max-sm:gap-3">
        {/* Stat 1: Total Students */}
        <DashboardCard className="p-4 gap-2 relative overflow-hidden bg-card border-border/80 sm:max-xl:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {tKpi("numberOfStudents")}
            </span>
            <span className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight text-foreground">
            {format.number(summary.students_count)}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground">
            {tKpi("gradedStudents", { count: summary.graded_students_count })}
          </div>
        </DashboardCard>

        {/* Stat 2: Average Percentage */}
        <DashboardCard className="p-4 gap-2 relative overflow-hidden bg-card border-border/80 sm:max-xl:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {tKpi("averagePercentage")}
            </span>
            <span className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600">
              <Percent className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight text-foreground">
            {percentage(hasGrades ? summary.average_percentage : null)}
          </div>
        </DashboardCard>

        {/* Stat 3: Pass Rate */}
        <DashboardCard className="p-4 gap-2 relative overflow-hidden bg-card border-border/80 sm:max-xl:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">{tKpi("passRate")}</span>
            <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight text-emerald-600">
            {percentage(hasGrades ? summary.pass_rate : null)}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground truncate">
            {hasGrades && tKpi("passedStudentsCount", { count: summary.passed_count })}
          </div>
        </DashboardCard>

        {/* Stat 4: Highest Percentage */}
        <DashboardCard className="p-4 gap-2 relative overflow-hidden bg-card border-border/80 sm:max-xl:col-span-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {tKpi("highestPercentage")}
            </span>
            <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600">
              <Award className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight text-amber-600">
            {percentage(hasGrades ? summary.highest_percentage : null)}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground truncate">
            {hasGrades && tKpi("highestScorersCount", { count: summary.highest_count })}
          </div>
        </DashboardCard>

        {/* Stat 5: Lowest Percentage */}
        <DashboardCard className="p-4 gap-2 relative overflow-hidden bg-card border-border/80 max-sm:col-span-2 sm:max-xl:col-span-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {tKpi("lowestPercentage")}
            </span>
            <span className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </span>
          </div>
          <div className="text-2xl font-bold tracking-tight text-rose-600">
            {percentage(hasGrades ? summary.lowest_percentage : null)}
          </div>
          <div className="text-[11px] font-medium text-muted-foreground truncate">
            {hasGrades && tKpi("lowestScorersCount", { count: summary.lowest_count })}
          </div>
        </DashboardCard>
      </div>

      {/* ── 3. 2-COLUMN SECTION (2/3 & 1/3) ────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-10 gap-6 max-sm:gap-4">
        {/* Left Column (2/3 width = 8 cols): Horizontal Bar Chart */}
        <DashboardCard className="xl:col-span-6 p-6 space-y-4 max-sm:p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-primary/10 text-primary">
                <BarChart3 className="size-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-foreground">{tCharts("examStatistics")}</h2>
                <p className="text-xs text-muted-foreground">{tCharts("distributionSubtitle")}</p>
              </div>
            </div>
          </div>

          {/* Recharts Horizontal Bar Chart */}
          <div className="h-64 w-full min-w-0 pt-2" dir="ltr">
            {isMounted ? (
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 480, height: 240 }}
              >
                <RechartsBarChart
                  data={scoreDistribution(stats.distribution)}
                  layout="vertical"
                  margin={{
                    top: 5,
                    right: isAr ? 20 : 40,
                    left: isAr ? 40 : 20,
                    bottom: 5,
                  }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    className="stroke-border/50"
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    reversed={isAr}
                    tickLine={false}
                    axisLine={false}
                    className="text-xs fill-muted-foreground"
                  />
                  <YAxis
                    type="category"
                    dataKey="range"
                    orientation={isAr ? "right" : "left"}
                    tickLine={false}
                    axisLine={false}
                    width={90}
                    className="text-xs font-semibold fill-foreground"
                  />
                  <Tooltip
                    cursor={{ fill: "var(--color-border)", opacity: 0.15 }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload as ScoreDistributionBand;
                        return (
                          <div
                            className="rounded-lg border border-border bg-popover p-3 shadow-md text-xs space-y-1"
                            dir={isAr ? "rtl" : "ltr"}
                          >
                            <div className="font-bold text-popover-foreground">{data.range}</div>
                            <div className="flex items-center justify-between gap-4 text-muted-foreground">
                              <span>{tCharts("studentsCount")}:</span>
                              <span className="font-bold text-foreground">{data.count}</span>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar
                    dataKey="count"
                    fill="var(--color-primary)"
                    radius={isAr ? [6, 0, 0, 6] : [0, 6, 6, 0]}
                    barSize={22}
                  >
                    <LabelList
                      dataKey="count"
                      position={isAr ? "left" : "right"}
                      className="fill-foreground text-xs font-bold"
                      formatter={(val: unknown) => `${val ?? ""}`}
                    />
                  </Bar>
                </RechartsBarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <Skeleton className="h-full w-full rounded-xl" />
              </div>
            )}
          </div>
        </DashboardCard>

        {/* Right Column (1/3 width = 4 cols): Analysis by difficulty */}
        <DashboardCard className="xl:col-span-4 p-6 space-y-4 max-sm:p-4">
          <div className="flex items-center gap-2 border-b border-border/60 pb-3">
            <span className="p-1.5 rounded-lg bg-primary/10 text-primary">
              <Sliders className="size-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-foreground">{tDiff("title")}</h2>
              <p className="text-xs text-muted-foreground">{tDiff("subtitle")}</p>
            </div>
          </div>

          <div className="flex flex-col gap-3 justify-center py-2 flex-1 md:max-xl:grid md:max-xl:grid-cols-3">
            {difficulties.map((difficulty) => {
              const item = stats.difficulty[difficulty];
              const config = difficultyConfig[difficulty];
              return (
                <div
                  key={difficulty}
                  className={`p-4 rounded-xl border flex flex-col gap-2 transition-colors bg-neutral-50`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`size-2.5 rounded-full ${config.dotColor}`} />
                      <span className="text-sm font-bold text-foreground">{config.label}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-xs font-semibold text-muted-foreground">
                        {tDiff("questionsCount", { count: item.questions_count })}
                      </span>
                      <span className={`text-base font-bold ${config.textColor}`}>
                        {percentage(item.answered_count ? item.success_rate : null)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </DashboardCard>
      </div>

      {/* ── 4. DETAILED STUDENT RESULTS COMPONENT ──────────────────────────────── */}
      <div className="space-y-4">
        {/* Header & Filter Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <UserCheck className="size-5 text-primary" />
              <span>{tTable("title")}</span>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">{tTable("subtitle")}</p>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card p-4 rounded-xl border border-border/60 shadow-2xs">
          {/* Search Box & Status Tabs */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 flex-1">
            {/* Search Input */}
            <div className="relative flex-1 min-w-56 max-sm:min-w-0">
              <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder={tTable("searchPlaceholder")}
                value={search.value}
                onChange={search.onChange}
                maxLength={255}
                className="ps-9 bg-background"
              />
            </div>

            {/* Status Tabs */}
            <div className="flex items-center p-1 bg-muted rounded-lg border border-border/40 text-xs font-medium self-start sm:self-auto sm:*:whitespace-nowrap max-sm:self-stretch max-sm:*:flex-1 max-sm:*:px-1.5">
              <button
                onClick={() => updateFilters({ result: "all" })}
                className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                  resultFilter === "all"
                    ? "bg-primary text-white shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tTable("allResults")} ({format.number(summary.graded_students_count)})
              </button>
              <button
                onClick={() => updateFilters({ result: "passed" })}
                className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                  resultFilter === "passed"
                    ? "bg-primary text-white shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tTable("passedOnly")} ({format.number(summary.passed_count)})
              </button>
              <button
                onClick={() => updateFilters({ result: "failed" })}
                className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                  resultFilter === "failed"
                    ? "bg-primary text-white shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tTable("failedOnly")} ({format.number(summary.failed_count)})
              </button>
            </div>
          </div>

          {/* Sort & Reset Actions */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {isFilterActive && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="text-muted-foreground hover:text-foreground text-xs h-9 px-2.5"
              >
                {tTable("resetFilters")}
              </Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 text-xs h-9">
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  <span>{currentSortLabel}</span>
                  <ChevronDown className="h-3 w-3 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align={isAr ? "start" : "end"} className="w-48">
                {sortOptions.map((opt) => (
                  <DropdownMenuItem
                    key={opt.value}
                    onClick={() => updateFilters({ sort: opt.value })}
                    className={sortBy === opt.value ? "font-bold text-primary" : ""}
                  >
                    {opt.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Results Table */}
        <div className="rounded-xl border border-border/60 bg-card overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm lg:max-xl:[&_td]:px-2.5 lg:max-xl:[&_th]:px-2.5 lg:max-xl:[&_th]:whitespace-normal">
              <thead>
                <tr className="border-b border-border/60 bg-muted/40 text-xs font-semibold text-muted-foreground">
                  <th className="px-4 py-3 text-start whitespace-nowrap">
                    {tTable("columns.studentName")}
                  </th>
                  <th className="px-4 py-3 text-start whitespace-nowrap">
                    {tTable("columns.phoneNumber")}
                  </th>
                  <th className="px-4 py-3 text-start whitespace-nowrap">
                    {tTable("columns.percentage")}
                  </th>
                  <th className="px-4 py-3 text-start whitespace-nowrap">
                    {tTable("columns.triesCount")}
                  </th>
                  <th className="px-4 py-3 text-start whitespace-nowrap">
                    {tTable("columns.scoreRatio")}
                  </th>
                  <th className="px-4 py-3 text-start whitespace-nowrap">
                    {tTable("columns.result")}
                  </th>
                </tr>
              </thead>

              <tbody aria-busy={isPlaceholderData}>
                {isPlaceholderData ? (
                  <tr>
                    <td colSpan={6} className="p-4">
                      <Skeleton className="h-32 w-full" />
                    </td>
                  </tr>
                ) : results.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <div className="flex flex-col items-center justify-center py-12 text-center">
                        <Users className="h-10 w-10 text-muted-foreground/40 mb-2" />
                        <h3 className="text-sm font-semibold text-foreground">
                          {tTable("emptyTitle")}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                          {tTable("emptyDescription")}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  results.map((result, idx) => {
                    const { student } = result;
                    const phone = student.phone
                      ? [student.phone_code, student.phone].filter(Boolean).join(" ")
                      : null;
                    const rowBg = idx % 2 === 0 ? "" : "bg-muted/20";
                    return (
                      <tr
                        key={result.attempt_id}
                        className={`border-b border-border/40 hover:bg-accent/40 transition-colors ${rowBg}`}
                      >
                        {/* 1. Student Full Name with 32x32 Avatar */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="relative size-8 rounded-full overflow-hidden border border-border/60 bg-muted shrink-0">
                              {student.avatar_url ? (
                                <Image
                                  src={student.avatar_url}
                                  alt=""
                                  fill
                                  sizes="32px"
                                  unoptimized
                                  className="object-cover"
                                />
                              ) : (
                                <span className="grid size-full place-items-center text-xs">
                                  {student.full_name.slice(0, 1)}
                                </span>
                              )}
                            </div>
                            <span className="font-semibold text-foreground text-xs">
                              {student.full_name}
                            </span>
                          </div>
                        </td>

                        {/* 2. Phone Number */}
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground font-mono max-xl:font-sans">
                          {phone ? (
                            <PhoneLink phone={phone} className="hover:text-emerald-600">
                              {phone}
                            </PhoneLink>
                          ) : (
                            "—"
                          )}
                        </td>

                        {/* 3. Exam percentage */}
                        <td className="px-4 py-3 whitespace-nowrap text-xs font-semibold text-foreground/90">
                          {percentage(result.percentage)}
                        </td>

                        {/* 4. Number of Tries */}
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-muted text-xs font-medium">
                            {tTable("tries", { count: result.attempts_count })}
                          </span>
                        </td>

                        {/* 5. Total Student Degree / Total Exam (e.g. 25/30) */}
                        <td className="px-4 py-3 whitespace-nowrap text-xs">
                          <div className="flex items-center gap-1.5 font-bold text-foreground">
                            <bdi dir="ltr">
                              {format.number(result.score)} / {format.number(result.max_score)}
                            </bdi>
                          </div>
                        </td>

                        {/* 6. Result: Passed / Failed */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Badge
                            variant="outline"
                            className={`text-xs font-semibold ${
                              result.is_passed
                                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                                : "bg-rose-500/10 text-rose-600 border-rose-500/30"
                            }`}
                          >
                            {result.is_passed ? (
                              <CheckCircle2 className="size-3 me-1 text-emerald-600" />
                            ) : (
                              <XCircle className="size-3 me-1 text-rose-600" />
                            )}
                            <span>
                              {result.is_passed ? tTable("resultPassed") : tTable("resultFailed")}
                            </span>
                          </Badge>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer / Pagination */}
          <div className="px-4 py-3 border-t border-border/60 bg-muted/20">
            {!isPlaceholderData && (
              <ContentPagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                startIndex={startIndex}
                itemsPerPage={itemsPerPage}
                showingText={t("pagination.showing", {
                  start: Math.min(startIndex + 1, totalItems),
                  end: Math.min(startIndex + itemsPerPage, totalItems),
                  total: totalItems,
                })}
                onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
