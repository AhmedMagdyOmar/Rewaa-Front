/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { ContentPagination } from "@/components/dashboard/common/content-pagination";
import { Badge } from "@/components/ui/badge";
import { BottomSheet, SheetChipGroup, SheetRadioList } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyCourses } from "@/hooks/use-my-courses";
import {
  useStudentExamOptions,
  useStudentExams,
  useStudentGeneralExams,
} from "@/hooks/use-student-exams";
import { Link } from "@/i18n/routing";
import type { BackendStudentExam } from "@/types/api-contracts";
import {
  ArrowRight,
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileQuestion,
  Layers,
  Lock,
  RotateCcw,
  Search,
  Timer,
  User,
  X,
  XCircle,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { ChipScroller, MobileSearchFilterBar } from "./MobileFilterBar";
import { joinIsolated } from "@/lib/bidi";

export type StudentExamScope = "general" | "course";
export type StudentExamTab = "required" | "completed";
export type StudentExamSortOption =
  | "latest"
  | "oldest"
  | "title_asc"
  | "title_desc"
  | "duration_desc"
  | "duration_asc"
  | "score_desc"
  | "score_asc";

function formatDate(iso?: string | null, locale?: string) {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export function StudentExamsClient() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const t = useTranslations("studentDashboard.examsPage");
  const tGeneral = useTranslations("studentDashboard.generalExamsPage");
  const tExams = useTranslations("exams");

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // URL state synchronization: Default scope is "general"
  const rawScope = searchParams.get("scope");
  const activeScope: StudentExamScope = rawScope === "course" ? "course" : "general";
  const searchQuery = searchParams.get("search") || "";
  const activeTab = (searchParams.get("tab") as StudentExamTab) || "required";
  const sortBy = (searchParams.get("sort") as StudentExamSortOption) || "latest";
  const selectedSubjectId = searchParams.get("subject_id") || "";
  const selectedCourseId = searchParams.get("course_id") || "";
  const selectedInstructorId = searchParams.get("instructor_id") || "";
  const currentPage = parseInt(searchParams.get("page") || "1", 10) || 1;
  const itemsPerPage = 10;

  const updateUrlParams = React.useCallback(
    (updates: Record<string, string | number | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (
          value === null ||
          value === "" ||
          (key === "scope" && value === "general") ||
          (key === "tab" && value === "required") ||
          (key === "sort" && value === "latest") ||
          (key === "page" && value === 1)
        ) {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      });
      const queryString = params.toString();
      router.push(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
    },
    [searchParams, pathname, router],
  );

  // Debounced search state
  const [searchTerm, setSearchTerm] = React.useState(searchQuery);
  React.useEffect(() => {
    setSearchTerm(searchQuery);
  }, [searchQuery]);

  React.useEffect(() => {
    const handler = setTimeout(() => {
      if (searchTerm !== searchQuery) {
        updateUrlParams({ search: searchTerm.trim() ? searchTerm : null, page: 1 });
      }
    }, 400);
    return () => clearTimeout(handler);
  }, [searchTerm, searchQuery, updateUrlParams]);

  // Fetch exam options (e.g. subjects, instructors) for the student
  const { data: examOptionsData } = useStudentExamOptions();

  // Fetch enrolled courses for the student (used for course filter and extracting enrolled subjects)
  const { data: myCoursesData } = useMyCourses({ per_page: 100 });
  const myCourses = React.useMemo(() => myCoursesData?.courses || [], [myCoursesData]);

  // Build subject options from dedicated endpoint with fallback to enrolled courses
  const subjectOptions = React.useMemo(() => {
    const map = new Map<number, string>();

    // 1. Add subjects returned from student exam options endpoint
    if (examOptionsData?.subjects) {
      examOptionsData.subjects.forEach((s) => {
        const subName =
          s.name?.[locale] || s.name?.ar || s.name?.en || Object.values(s.name || {})[0] || "";
        if (subName) {
          map.set(s.id, subName);
        }
      });
    }

    // 2. Also ensure subjects from enrolled courses are present
    myCourses.forEach((c) => {
      if (c.subject?.id && !map.has(c.subject.id)) {
        const subName =
          c.subject.name?.[locale] ||
          c.subject.name?.ar ||
          c.subject.name?.en ||
          Object.values(c.subject.name || {})[0] ||
          "";
        if (subName) {
          map.set(c.subject.id, subName);
        }
      }
    });

    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [examOptionsData, myCourses, locale]);

  // Build and filter instructor options based on selected subject
  const teacherOptions = React.useMemo(() => {
    const rawInstructors = examOptionsData?.instructors || [];
    if (!selectedSubjectId) {
      return rawInstructors;
    }
    const subIdNum = Number(selectedSubjectId);
    return rawInstructors.filter((inst) => {
      if (!inst.subject_ids || inst.subject_ids.length === 0) {
        return true;
      }
      return inst.subject_ids.includes(subIdNum);
    });
  }, [examOptionsData?.instructors, selectedSubjectId]);

  // Filter courses by selected subject if one is picked
  const availableCourses = React.useMemo(() => {
    if (!selectedSubjectId) return myCourses;
    const subIdNum = Number(selectedSubjectId);
    return myCourses.filter((c) => c.subject?.id === subIdNum);
  }, [myCourses, selectedSubjectId]);

  // Common filter payload
  const filterPayload = React.useMemo(
    () => ({
      search: searchQuery.trim() || undefined,
      tab: activeTab,
      sort: sortBy,
      subject_id: selectedSubjectId ? Number(selectedSubjectId) : undefined,
      course_id:
        activeScope === "course" && selectedCourseId ? Number(selectedCourseId) : undefined,
      instructor_id: selectedInstructorId ? Number(selectedInstructorId) : undefined,
      page: currentPage,
      per_page: itemsPerPage,
    }),
    [
      searchQuery,
      activeTab,
      sortBy,
      selectedSubjectId,
      selectedCourseId,
      selectedInstructorId,
      activeScope,
      currentPage,
      itemsPerPage,
    ],
  );

  // Fetch exams based on activeScope
  const isGeneralScope = activeScope === "general";
  const generalExamsQuery = useStudentGeneralExams(filterPayload);
  const courseExamsQuery = useStudentExams(filterPayload);

  const activeQuery = isGeneralScope ? generalExamsQuery : courseExamsQuery;
  const { data, isLoading } = activeQuery;

  const exams = data?.exams || [];
  const tabCounts = data?.tab_counts || { required: 0, completed: 0 };
  const pagination = data?.pagination || {
    current_page: 1,
    last_page: 1,
    per_page: itemsPerPage,
    total: 0,
  };

  const totalPages = pagination.last_page || 1;
  const totalItems = pagination.total || 0;
  const startIndex = (pagination.current_page - 1) * pagination.per_page;

  // Format helpers
  const formatCategory = (cat?: string | null, catLabel?: string | null) => {
    if (catLabel) return catLabel;
    if (!cat) return "";
    const key = cat as Parameters<typeof tExams.has>[0];
    return tExams.has(`category.${key}` as Parameters<typeof tExams.has>[0])
      ? tExams(`category.${key}` as Parameters<typeof tExams>[0])
      : cat;
  };

  const getLocalizedString = (field?: Record<string, string> | null) => {
    if (!field) return "";
    return field[locale] || field.ar || field.en || Object.values(field)[0] || "";
  };

  // Handlers
  const handleScopeChange = (scope: StudentExamScope) => {
    // When switching scope, keep subject if applicable, but clear course_id if going to general
    updateUrlParams({
      scope: scope === "general" ? null : scope,
      course_id: null,
      page: 1,
    });
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
  };

  const handleTabChange = (tab: StudentExamTab) => updateUrlParams({ tab, page: 1 });
  const handleSortChange = (sort: StudentExamSortOption) => updateUrlParams({ sort, page: 1 });
  const handlePageChange = (page: number) => updateUrlParams({ page });

  const handleSubjectChange = (val: string) => {
    const subjectId = val === "all" ? null : val;
    // Check if currently selected course belongs to the new subject
    let nextCourseId: string | null = selectedCourseId || null;
    if (subjectId && selectedCourseId) {
      const courseStillValid = myCourses.some(
        (c) =>
          String(c.course_id ?? c.id ?? c.enrollment_id) === selectedCourseId &&
          String(c.subject?.id) === subjectId,
      );
      if (!courseStillValid) {
        nextCourseId = null;
      }
    }

    // Check if currently selected teacher teaches the new subject
    let nextInstructorId: string | null = selectedInstructorId || null;
    if (subjectId && selectedInstructorId) {
      const subIdNum = Number(subjectId);
      const teacherStillValid = examOptionsData?.instructors?.some(
        (t) =>
          String(t.id) === selectedInstructorId &&
          (!t.subject_ids || t.subject_ids.length === 0 || t.subject_ids.includes(subIdNum)),
      );
      if (!teacherStillValid) {
        nextInstructorId = null;
      }
    }

    updateUrlParams({
      subject_id: subjectId,
      course_id: nextCourseId,
      instructor_id: nextInstructorId,
      page: 1,
    });
  };

  const handleTeacherChange = (val: string) => {
    const instructorId = val === "all" ? null : val;
    updateUrlParams({ instructor_id: instructorId, page: 1 });
  };

  const handleCourseChange = (val: string) => {
    const courseId = val === "all" ? null : val;
    updateUrlParams({ course_id: courseId, page: 1 });
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    updateUrlParams({
      search: null,
      sort: null,
      subject_id: null,
      course_id: null,
      instructor_id: null,
      page: 1,
    });
  };

  const isRequiredTab = activeTab === "required";

  // Sort dropdown options
  const sortOptions: { value: StudentExamSortOption; label: string }[] = isRequiredTab
    ? [
        { value: "latest", label: t("sort.newest") },
        { value: "oldest", label: t("sort.oldest") },
        { value: "title_asc", label: t("sort.titleAsc") },
        { value: "title_desc", label: t("sort.titleDesc") },
        { value: "duration_desc", label: t("sort.durationDesc") },
        { value: "duration_asc", label: t("sort.durationAsc") },
      ]
    : [
        { value: "latest", label: t("sort.newest") },
        { value: "oldest", label: t("sort.oldest") },
        { value: "score_desc", label: t("sort.scoreDesc") },
        { value: "score_asc", label: t("sort.scoreAsc") },
        { value: "title_asc", label: t("sort.titleAsc") },
        { value: "title_desc", label: t("sort.titleDesc") },
        { value: "duration_desc", label: t("sort.durationDesc") },
        { value: "duration_asc", label: t("sort.durationAsc") },
      ];

  const currentSortObj = sortOptions.find((o) => o.value === sortBy) || sortOptions[0];
  const isFilterActive =
    searchQuery.trim() !== "" ||
    sortBy !== "latest" ||
    Boolean(selectedSubjectId) ||
    Boolean(selectedCourseId) ||
    Boolean(selectedInstructorId);

  const showingText = t("pagination.showing", {
    start: totalItems > 0 ? startIndex + 1 : 0,
    end: Math.min(startIndex + pagination.per_page, totalItems),
    total: totalItems,
  });

  // ── Phones/tablets: filter sheet + exam cards (desktop keeps the bar and the tables) ──
  const [isFilterSheetOpen, setIsFilterSheetOpen] = React.useState(false);
  const activeSheetFilters =
    Number(Boolean(selectedSubjectId)) +
    Number(Boolean(selectedCourseId)) +
    Number(Boolean(selectedInstructorId)) +
    Number(sortBy !== "latest");
  const isFiltered = Boolean(searchQuery.trim() || selectedSubjectId || selectedCourseId);
  const emptyTitle = isFiltered
    ? t("empty.filteredTitle")
    : isRequiredTab
      ? isGeneralScope
        ? tGeneral("empty.title")
        : t("empty.requiredTitle")
      : isGeneralScope
        ? tGeneral("empty.completedTitle")
        : t("empty.completedTitle");
  const emptyDescription = isFiltered
    ? t("empty.filteredDescription")
    : isRequiredTab
      ? isGeneralScope
        ? tGeneral("empty.description")
        : t("empty.requiredDescription")
      : isGeneralScope
        ? tGeneral("empty.completedDescription")
        : t("empty.completedDescription");
  const courseChipOptions = availableCourses.flatMap((c) => {
    const courseId = c.course_id ?? c.id ?? c.enrollment_id;
    if (!courseId) return [];
    return [{ value: String(courseId), label: getLocalizedString(c.title) || String(courseId) }];
  });

  const renderMobileCard = (exam: BackendStudentExam) => {
    const titleStr = getLocalizedString(exam.title);
    const subjectStr = getLocalizedString(exam.subject?.name);
    const stageStr = getLocalizedString(exam.educational_stage?.name);
    const accessCourse = exam.access?.course ?? null;
    const courseTitleStr =
      getLocalizedString(exam.course?.title) || getLocalizedString(accessCourse?.title);
    const meta = joinIsolated([
      subjectStr,
      isGeneralScope ? stageStr : courseTitleStr || stageStr,
      exam.instructor?.full_name,
    ]);
    const maxAttempts = exam.max_attempts || 1;

    if (!isRequiredTab) {
      const adopted = exam.adopted_result;
      const percentage = adopted?.percentage ?? 0;
      const passed = adopted?.is_passed ?? exam.result_status === "passed";
      const isPendingReview = exam.result_status === "pending_review";
      const tone = isPendingReview ? "amber" : passed ? "emerald" : "rose";
      const toneText = {
        amber: "text-amber-600 dark:text-amber-400",
        emerald: "text-emerald-600 dark:text-emerald-400",
        rose: "text-rose-600 dark:text-rose-400",
      }[tone];
      const toneBg = {
        amber: "bg-amber-500/10",
        emerald: "bg-emerald-500/10",
        rose: "bg-rose-500/10",
      }[tone];
      const StatusIcon = isPendingReview ? Clock : passed ? CheckCircle2 : XCircle;
      return (
        <article
          key={exam.id}
          className="rounded-3xl border border-border/60 bg-card p-4 shadow-sm min-[560px]:flex min-[560px]:flex-col"
        >
          <Link href={`/student-dashboard/exams/${exam.id}`} className="flex items-start gap-3">
            <span
              className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${toneBg} ${toneText}`}
            >
              <StatusIcon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 dir="auto" className="line-clamp-2 text-[15px] leading-snug font-bold">
                {titleStr}
              </h3>
              {meta && <p className="mt-0.5 truncate text-xs text-muted-foreground">{meta}</p>}
            </div>
            {!isPendingReview && (
              <div className="shrink-0 text-end">
                <div className={`text-xl leading-none font-extrabold tabular-nums ${toneText}`}>
                  {percentage}%
                </div>
                {adopted && (
                  <div className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                    {adopted.score ?? 0}/{adopted.max_score ?? 0}
                  </div>
                )}
              </div>
            )}
          </Link>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${toneBg} ${toneText}`}
            >
              {isPendingReview
                ? t("table.statusPendingReview")
                : passed
                  ? t("table.statusPassed")
                  : t("table.statusFailed")}
            </span>
            <span className="inline-flex items-center gap-1">
              <RotateCcw className="size-3.5" />
              {t("table.attemptProgress", { used: exam.attempts_used || 1, max: maxAttempts })}
            </span>
            {adopted?.completed_at && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" />
                {formatDate(adopted.completed_at, locale)}
              </span>
            )}
          </div>
          <div className="mt-3.5 flex gap-2 min-[560px]:mt-auto min-[560px]:flex-wrap min-[560px]:pt-3.5">
            {exam.action === "retry" && (
              <Button
                asChild
                className="h-11 flex-1 gap-1.5 rounded-2xl text-sm font-bold min-[560px]:min-w-fit"
              >
                <Link href={`/student-dashboard/exams/${exam.id}?show=retake`}>
                  <RotateCcw className="size-4" />
                  {t("table.actions.retakeExam")}
                </Link>
              </Button>
            )}
            <Button
              asChild
              variant="outline"
              className="h-11 flex-1 gap-1.5 rounded-2xl text-sm font-semibold min-[560px]:min-w-fit"
            >
              <Link href={`/student-dashboard/exams/${exam.id}?show=answers`}>
                <FileCheck2 className="size-4" />
                {t("table.actions.viewResult")}
              </Link>
            </Button>
          </div>
        </article>
      );
    }

    const accessState = isGeneralScope ? "available" : exam.access?.state;
    const isLocked = accessState === "locked";
    const isNotEnrolled = accessState === "not_enrolled";
    const isMuted = isLocked || isNotEnrolled;
    const courseId = exam.course?.id ?? accessCourse?.id;
    const playerHref = courseId
      ? exam.access?.lesson_id
        ? `/student-dashboard/courses/${courseId}?lesson=${exam.access.lesson_id}`
        : `/student-dashboard/courses/${courseId}`
      : null;
    const courseHref = courseId ? `/student-dashboard/courses/${courseId}` : null;
    const isLinkedExam = exam.scope === "lesson" || exam.scope === "section";
    const isResume = exam.action === "resume";
    const lockReasonKey = exam.access?.lock_reason;
    const used = Math.min(exam.attempts_used || 0, maxAttempts);
    const category = formatCategory(exam.classification, exam.classification_label);

    return (
      <article
        key={exam.id}
        className={`rounded-3xl border bg-card p-4 shadow-sm min-[560px]:flex min-[560px]:flex-col ${
          isResume ? "border-amber-500/50" : "border-border/60"
        }`}
      >
        <Link
          href={`/student-dashboard/exams/${exam.id}`}
          className={`flex items-start gap-3 ${isMuted ? "opacity-70" : ""}`}
        >
          <span
            className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${
              isMuted
                ? "bg-muted text-muted-foreground"
                : isResume
                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : "bg-primary/10 text-primary"
            }`}
          >
            {isLocked ? <Lock className="size-5" /> : <FileQuestion className="size-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <h3 dir="auto" className="line-clamp-2 text-[15px] leading-snug font-bold">
              {titleStr}
            </h3>
            {meta && <p className="mt-0.5 truncate text-xs text-muted-foreground">{meta}</p>}
            {/* Narrow two-column cards (560–767px): the category moves under the title so the
                title keeps the width */}
            {category && (
              <span className="mt-1.5 hidden w-fit rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-foreground/70 min-[560px]:max-md:block">
                {category}
              </span>
            )}
          </div>
          {category && (
            <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-foreground/70 min-[560px]:max-md:hidden">
              {category}
            </span>
          )}
        </Link>

        <div
          className={`mt-3.5 grid grid-cols-3 divide-x divide-border/60 rounded-2xl bg-muted/50 py-2.5 text-center ${isMuted ? "opacity-70" : ""}`}
        >
          <div>
            <div className="text-base font-extrabold tabular-nums">{exam.questions_count}</div>
            <div className="text-[11px] text-muted-foreground">{t("mobile.statQuestions")}</div>
          </div>
          <div>
            <div className="text-base font-extrabold tabular-nums">{exam.duration_minutes}</div>
            <div className="text-[11px] text-muted-foreground">{t("mobile.statMinutes")}</div>
          </div>
          <div>
            <div className="text-base font-extrabold text-amber-600 tabular-nums dark:text-amber-400">
              {exam.passing_percentage}%
            </div>
            <div className="text-[11px] text-muted-foreground">{t("mobile.statPassing")}</div>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <RotateCcw className="size-3.5 shrink-0" />
          <span>
            {used > 0
              ? t("table.attemptProgress", { used, max: maxAttempts })
              : t("table.maxAttemptsCount", { count: maxAttempts })}
          </span>
          {used > 0 && maxAttempts <= 6 && (
            <span className="ms-auto flex gap-1" aria-hidden>
              {Array.from({ length: maxAttempts }).map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 w-4 rounded-full ${i < used ? "bg-primary" : "bg-muted-foreground/25"}`}
                />
              ))}
            </span>
          )}
        </div>

        {isLocked && (
          <p className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {lockReasonKey
                ? t(`table.actions.lockReason.${lockReasonKey}`)
                : t("table.actions.locked")}
            </span>
          </p>
        )}

        <div className="mt-3.5 min-[560px]:mt-auto min-[560px]:pt-3.5">
          {isNotEnrolled ? (
            courseHref ? (
              <Button asChild className="h-11 w-full gap-1.5 rounded-2xl text-sm font-bold">
                <Link href={courseHref}>
                  {t("table.actions.enrollInCourse")}
                  <ArrowRight className="size-4 rtl:rotate-180" />
                </Link>
              </Button>
            ) : null
          ) : isLocked ? (
            playerHref ? (
              <Button
                asChild
                variant="outline"
                className="h-11 w-full rounded-2xl text-sm font-semibold"
              >
                <Link href={playerHref}>{t("table.actions.goToCourse")}</Link>
              </Button>
            ) : null
          ) : (
            <Button
              asChild
              className={`h-11 w-full gap-1.5 rounded-2xl text-sm font-bold shadow-sm ${
                isResume ? "bg-amber-500 text-white hover:bg-amber-500/90" : "shadow-primary/25"
              }`}
            >
              <Link
                href={
                  isLinkedExam && playerHref ? playerHref : `/student-dashboard/exams/${exam.id}`
                }
              >
                {isLinkedExam && playerHref
                  ? t("table.actions.openLessonExam")
                  : isResume
                    ? tExams("actions.resume")
                    : exam.action === "retry"
                      ? t("table.actions.retakeExam")
                      : t("table.actions.takeExam")}
                <ArrowRight className="size-4 rtl:rotate-180" />
              </Link>
            </Button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6 w-full max-sm:space-y-5">
      {/* ── Top Header with 2 Primary Scope Tabs ───────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:max-md:flex-col sm:max-md:items-stretch">
        <div className="sm:max-lg:min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl max-sm:text-xl sm:max-lg:text-2xl sm:max-lg:whitespace-nowrap">
              {t("title")}
            </h1>
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary sm:max-lg:shrink-0 sm:max-lg:whitespace-nowrap">
              {isRequiredTab
                ? t("totalRequired", { count: tabCounts.required })
                : t("totalCompleted", { count: tabCounts.completed })}
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-1 max-lg:hidden">
            {isGeneralScope ? tGeneral("subtitle") : t("subtitle")}
          </p>
        </div>

        {/* Primary Scope Tabs: General Exams (Default) vs Course Exams */}
        <div className="inline-flex p-1 bg-muted/80 rounded-xl border border-border/60 shadow-xs shrink-0 self-start max-sm:flex max-sm:w-full sm:self-auto sm:max-md:flex sm:max-md:w-full">
          <button
            type="button"
            onClick={() => handleScopeChange("general")}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-2 max-sm:flex-1 max-sm:justify-center sm:max-md:flex-1 sm:max-md:justify-center md:max-lg:whitespace-nowrap ${
              isGeneralScope
                ? "bg-primary text-white shadow-xs font-bold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FileQuestion
              className={`size-4 shrink-0 ${isGeneralScope ? "text-white" : "text-primary"}`}
            />
            <span>{t("scopeTabs.general")}</span>
          </button>
          <button
            type="button"
            onClick={() => handleScopeChange("course")}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-2 max-sm:flex-1 max-sm:justify-center sm:max-md:flex-1 sm:max-md:justify-center md:max-lg:whitespace-nowrap ${
              !isGeneralScope
                ? "bg-primary text-white shadow-xs font-bold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BookOpen
              className={`size-4 shrink-0 ${!isGeneralScope ? "text-white" : "text-primary"}`}
            />
            <span>{t("scopeTabs.course")}</span>
          </button>
        </div>
      </div>

      {/* ── Phones/tablets: search + filter sheet, status chips ─────────────── */}
      <div className="space-y-3 md:flex md:items-center md:gap-3 md:space-y-0 xl:hidden">
        <div className="md:min-w-0 md:flex-1">
          <MobileSearchFilterBar
            value={searchTerm}
            onChange={setSearchTerm}
            onClear={() => {
              setSearchTerm("");
              updateUrlParams({ search: null, page: 1 });
            }}
            placeholder={t("searchPlaceholder")}
            clearLabel={t("clearFilters")}
            filterLabel={t("mobile.filterButton")}
            activeCount={activeSheetFilters}
            onOpenFilters={() => setIsFilterSheetOpen(true)}
          />
        </div>
        <ChipScroller
          className="md:mx-0 md:shrink-0 md:overflow-visible md:px-0 md:pb-0"
          options={[
            {
              value: "required",
              label: isGeneralScope ? t("tabs.available") : t("tabs.required"),
              count: tabCounts.required,
            },
            { value: "completed", label: t("tabs.completed"), count: tabCounts.completed },
          ]}
          value={activeTab}
          onChange={(tab) => handleTabChange(tab as StudentExamTab)}
        />
        <BottomSheet
          open={isFilterSheetOpen}
          onOpenChange={setIsFilterSheetOpen}
          title={t("mobile.sheetTitle")}
          closeLabel={t("mobile.close")}
          className="xl:hidden"
          headerAction={
            isFilterActive ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="cursor-pointer text-sm font-semibold text-primary"
              >
                {t("clearFilters")}
              </button>
            ) : undefined
          }
          footer={
            <Button
              type="button"
              onClick={() => setIsFilterSheetOpen(false)}
              className="h-12 w-full rounded-2xl text-base font-bold shadow-md shadow-primary/25"
            >
              {isLoading
                ? t("mobile.showResultsPlain")
                : t("mobile.showResults", { count: totalItems })}
            </Button>
          }
        >
          <div className="space-y-6 pb-4">
            {subjectOptions.length > 0 && (
              <SheetChipGroup
                label={t("filters.subject")}
                options={[
                  { value: "all", label: t("mobile.all") },
                  ...subjectOptions.map((s) => ({ value: String(s.id), label: s.name })),
                ]}
                value={selectedSubjectId || "all"}
                onChange={handleSubjectChange}
              />
            )}
            {!isGeneralScope && courseChipOptions.length > 0 && (
              <SheetChipGroup
                label={t("filters.course")}
                options={[{ value: "all", label: t("mobile.all") }, ...courseChipOptions]}
                value={selectedCourseId || "all"}
                onChange={handleCourseChange}
              />
            )}
            {teacherOptions.length > 0 && (
              <SheetChipGroup
                label={t("filters.teacher")}
                options={[
                  { value: "all", label: t("mobile.all") },
                  ...teacherOptions.map((tc) => ({ value: String(tc.id), label: tc.name })),
                ]}
                value={selectedInstructorId || "all"}
                onChange={handleTeacherChange}
              />
            )}
            <SheetRadioList
              label={t("mobile.sortLabel")}
              options={sortOptions}
              value={sortBy}
              onChange={handleSortChange}
            />
          </div>
        </BottomSheet>
      </div>

      {/* ── Filter Bar & Sub-Tabs (desktop) ─────────────────────────────────── */}
      <div className="space-y-3 bg-card p-4 rounded-xl border border-border/60 shadow-xs max-xl:hidden">
        {/* Search Box & Dropdown Filters */}
        <div className="flex items-center gap-2.5">
          {/* Search Box */}
          <div className="relative flex-1 min-w-50">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder={t("searchPlaceholder")}
              value={searchTerm}
              onChange={handleSearchChange}
              className="ps-9 bg-background"
            />
          </div>

          {/* Subject Filter Dropdown */}
          <div className="w-44 shrink-0 2xl:w-52">
            <Select value={selectedSubjectId || "all"} onValueChange={handleSubjectChange}>
              <SelectTrigger className="h-9 text-xs sm:text-sm bg-background border-border/80">
                <div className="flex items-center gap-1.5 truncate">
                  <Layers className="size-3.5 text-muted-foreground shrink-0" />
                  <SelectValue placeholder={t("filters.allSubjects")} />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("filters.allSubjects")}</SelectItem>
                {subjectOptions.map((subj) => (
                  <SelectItem key={subj.id} value={String(subj.id)}>
                    {subj.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Course Filter Dropdown (Active for Course Exams Scope) */}
          {!isGeneralScope && (
            <div className="w-48 shrink-0 2xl:w-60">
              <Select value={selectedCourseId || "all"} onValueChange={handleCourseChange}>
                <SelectTrigger className="h-9 text-xs sm:text-sm bg-background border-border/80">
                  <div className="flex items-center gap-1.5 truncate">
                    <BookOpen className="size-3.5 text-muted-foreground shrink-0" />
                    <SelectValue placeholder={t("filters.allCourses")} />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("filters.allCourses")}</SelectItem>
                  {availableCourses.map((c, idx) => {
                    const courseId = c.course_id ?? c.id ?? c.enrollment_id;
                    if (!courseId) return null;
                    const cTitle =
                      c.title?.[locale] ||
                      c.title?.ar ||
                      c.title?.en ||
                      Object.values(c.title || {})[0] ||
                      String(courseId);
                    return (
                      <SelectItem key={`course-filter-${courseId}-${idx}`} value={String(courseId)}>
                        {cTitle}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Teacher Filter Dropdown */}
          <div className="w-44 shrink-0 2xl:w-52">
            <Select value={selectedInstructorId || "all"} onValueChange={handleTeacherChange}>
              <SelectTrigger className="h-9 text-xs sm:text-sm bg-background border-border/80">
                <div className="flex items-center gap-1.5 truncate">
                  <User className="size-3.5 text-muted-foreground shrink-0" />
                  <SelectValue placeholder={t("filters.allTeachers")} />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("filters.allTeachers")}</SelectItem>
                {teacherOptions.map((teacher) => (
                  <SelectItem key={teacher.id} value={String(teacher.id)}>
                    {teacher.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Status Tabs (Required vs Completed), Reset & Sort */}
        <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3">
          <div className="flex items-center p-1 bg-muted rounded-lg border border-border/40 text-xs font-medium shrink-0">
            <button
              type="button"
              onClick={() => handleTabChange("required")}
              className={`px-3 py-1.5 rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === "required"
                  ? "bg-primary text-white shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <FileQuestion className="size-3.5 shrink-0" />
              <span>{isGeneralScope ? t("tabs.available") : t("tabs.required")}</span>
              <span className="opacity-80">({tabCounts.required})</span>
            </button>
            <button
              type="button"
              onClick={() => handleTabChange("completed")}
              className={`px-3 py-1.5 rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
                activeTab === "completed"
                  ? "bg-primary text-white shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CheckCircle2 className="size-3.5 shrink-0" />
              <span>{t("tabs.completed")}</span>
              <span className="opacity-80">({tabCounts.completed})</span>
            </button>
          </div>

          {/* Sort & Reset Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {isFilterActive && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="text-muted-foreground hover:text-foreground hover:bg-muted text-xs h-9 px-2.5"
              >
                <X className="h-3.5 w-3.5 me-1.5" />
                {t("clearFilters")}
              </Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 h-9 text-xs sm:text-sm">
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  <span>{currentSortObj?.label || sortBy}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align={isAr ? "start" : "end"} className="w-52">
                {sortOptions.map((opt) => (
                  <DropdownMenuItem
                    key={opt.value}
                    onClick={() => handleSortChange(opt.value)}
                    className={sortBy === opt.value ? "font-semibold bg-accent/60" : ""}
                  >
                    {opt.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* ── Table Container ─────────────────────────────────────────────────── */}
      <div className="rounded-xl border border-border/60 bg-card overflow-hidden shadow-xs max-lg:overflow-visible max-lg:rounded-none max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none lg:max-xl:overflow-visible lg:max-xl:rounded-none lg:max-xl:border-0 lg:max-xl:bg-transparent lg:max-xl:shadow-none">
        {/* Phones/tablets: one card per exam with its state-based action */}
        <div className="space-y-3 min-[560px]:grid min-[560px]:grid-cols-2 min-[560px]:gap-3 min-[560px]:space-y-0 md:gap-4 xl:hidden">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-52 w-full rounded-3xl" />
            ))
          ) : exams.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border/70 px-4 py-14 text-center min-[560px]:col-span-2">
              {isRequiredTab ? (
                <FileQuestion className="mb-3 size-12 text-muted-foreground/40" />
              ) : (
                <CheckCircle2 className="mb-3 size-12 text-muted-foreground/40" />
              )}
              <h3 className="text-base font-semibold text-foreground">{emptyTitle}</h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">{emptyDescription}</p>
            </div>
          ) : (
            exams.map(renderMobileCard)
          )}
        </div>

        <div className="overflow-x-auto max-xl:hidden">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-4 py-2 border-b border-border/40"
                >
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-8 w-24 rounded-lg" />
                </div>
              ))}
            </div>
          ) : isRequiredTab ? (
            /* ─────────────────────────────────────────────────────────────────
               REQUIRED / AVAILABLE EXAMS TABLE
               ───────────────────────────────────────────────────────────────── */
            <table className="w-full text-sm [&_:is(th,td)]:px-3 xl:max-[1366px]:[&_:is(th,td)]:px-2.5 [&_:is(th,td):first-child]:ps-4 [&_:is(th,td):last-child]:pe-4 [&_th]:whitespace-normal">
              <thead>
                <tr className="border-b border-border/60 bg-muted/40">
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.title")}
                  </th>
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.subjectGrade")}
                  </th>
                  {!isGeneralScope && (
                    <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                      {t("table.columns.sourceCourse")}
                    </th>
                  )}
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.category")}
                  </th>
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.questionsDuration")}
                  </th>
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.allowedAttempts")}
                  </th>
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.passingGrade")}
                  </th>
                  <th className="px-4 py-3.5 text-end text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {exams.length === 0 ? (
                  <tr>
                    <td colSpan={isGeneralScope ? 7 : 8}>
                      <div className="flex flex-col items-center justify-center py-16 text-center px-4">
                        <FileQuestion className="size-12 text-muted-foreground/40 mb-3" />
                        <h3 className="text-base font-semibold text-foreground">
                          {searchQuery.trim() || selectedSubjectId || selectedCourseId
                            ? t("empty.filteredTitle")
                            : isGeneralScope
                              ? tGeneral("empty.title")
                              : t("empty.requiredTitle")}
                        </h3>
                        <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                          {searchQuery.trim() || selectedSubjectId || selectedCourseId
                            ? t("empty.filteredDescription")
                            : isGeneralScope
                              ? tGeneral("empty.description")
                              : t("empty.requiredDescription")}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  exams.map((exam: BackendStudentExam, idx: number) => {
                    const rowBg = idx % 2 === 0 ? "" : "bg-muted/20";
                    const titleStr = getLocalizedString(exam.title);
                    const subjectStr = getLocalizedString(exam.subject?.name);
                    const stageStr = getLocalizedString(exam.educational_stage?.name);
                    const courseTitleStr = getLocalizedString(exam.course?.title);
                    const instructorName = exam.instructor?.full_name;
                    const accessState = isGeneralScope ? "available" : exam.access?.state;
                    const isLocked = accessState === "locked";
                    const isNotEnrolled = accessState === "not_enrolled";
                    const isMuted = isLocked || isNotEnrolled;
                    const accessCourse = exam.access?.course ?? null;
                    const courseId = exam.course?.id ?? accessCourse?.id;
                    const sourceCourseTitle =
                      courseTitleStr || getLocalizedString(accessCourse?.title);
                    const playerHref = courseId
                      ? exam.access?.lesson_id
                        ? `/student-dashboard/courses/${courseId}?lesson=${exam.access.lesson_id}`
                        : `/student-dashboard/courses/${courseId}`
                      : null;
                    const courseHref = courseId ? `/student-dashboard/courses/${courseId}` : null;
                    const isLinkedExam = exam.scope === "lesson" || exam.scope === "section";
                    const mutedCls = isMuted ? "opacity-70" : "";
                    const lockReasonKey = exam.access?.lock_reason;

                    return (
                      <tr
                        key={exam.id}
                        className={`border-b border-border/40 transition-colors ${
                          isMuted ? "bg-muted/30" : "hover:bg-accent/40"
                        } ${rowBg}`}
                      >
                        {/* Title & Teacher */}
                        <td className="px-4 py-3.5 min-w-40 max-w-80 min-[1366px]:min-w-48 2xl:min-w-56">
                          <div className="space-y-0.5">
                            <p
                              dir="auto"
                              className={`text-sm font-bold text-foreground ${isMuted ? "" : "hover:text-primary"} transition-colors leading-snug line-clamp-2`}
                            >
                              {titleStr}
                            </p>
                            {instructorName && (
                              <p className="text-xs text-muted-foreground">{instructorName}</p>
                            )}
                            {isNotEnrolled && (
                              <Badge variant="outline" className="mt-1 text-xs font-semibold">
                                {t("table.actions.notEnrolled")}
                              </Badge>
                            )}
                            {isLocked && (
                              <p className="mt-1 flex items-start gap-1.5 text-xs font-semibold text-amber-700 whitespace-normal">
                                <Lock className="size-3.5 shrink-0 mt-0.5" />
                                <span>
                                  {lockReasonKey
                                    ? t(`table.actions.lockReason.${lockReasonKey}`)
                                    : t("table.actions.locked")}
                                </span>
                              </p>
                            )}
                          </div>
                        </td>

                        {/* Subject & Grade */}
                        <td className={`px-4 py-3.5 min-w-24 ${mutedCls}`}>
                          <div className="flex flex-col">
                            <span className="text-xs font-semibold text-foreground">
                              {subjectStr || "-"}
                            </span>
                            <span className="text-xs text-muted-foreground">{stageStr || "-"}</span>
                          </div>
                        </td>

                        {/* Source Course (if course scope) */}
                        {!isGeneralScope && (
                          <td
                            className={`px-4 py-3.5 w-36 min-w-36 max-w-36 min-[1366px]:w-44 min-[1366px]:min-w-44 min-[1366px]:max-w-44 2xl:w-52 2xl:min-w-52 2xl:max-w-52 ${mutedCls}`}
                          >
                            {courseHref && (exam.scope === "course" || isLinkedExam) ? (
                              <Link
                                href={courseHref}
                                className="flex items-start gap-1.5 text-xs font-semibold text-primary hover:underline underline-offset-2 group"
                              >
                                <BookOpen className="size-3.5 shrink-0 mt-0.5" />
                                <span dir="auto" className="min-w-0 leading-snug line-clamp-2">
                                  {sourceCourseTitle || courseId}
                                </span>
                              </Link>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                        )}

                        {/* Category */}
                        <td className={`px-4 py-3.5 whitespace-nowrap ${mutedCls}`}>
                          <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground/80">
                            {formatCategory(exam.classification, exam.classification_label)}
                          </span>
                        </td>

                        {/* Questions & Duration */}
                        <td className={`px-4 py-3.5 whitespace-nowrap ${mutedCls}`}>
                          <div className="flex flex-col gap-0.5 text-xs">
                            <span className="flex items-center gap-1.5 font-medium text-foreground">
                              <FileQuestion className="size-3.5 shrink-0 text-muted-foreground" />
                              {t("table.questionsCount", { count: exam.questions_count })}
                            </span>
                            <span className="flex items-center gap-1.5 text-muted-foreground">
                              <Timer className="size-3.5 shrink-0" />
                              {t("table.durationMinutes", { count: exam.duration_minutes })}
                            </span>
                          </div>
                        </td>

                        {/* Allowed Attempts */}
                        <td className={`px-4 py-3.5 whitespace-nowrap ${mutedCls}`}>
                          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                            <RotateCcw className="size-3.5 text-muted-foreground shrink-0" />
                            <span>
                              {t("table.maxAttemptsCount", { count: exam.max_attempts || 1 })}
                            </span>
                          </div>
                        </td>

                        {/* Passing Grade */}
                        <td className={`px-4 py-3.5 whitespace-nowrap ${mutedCls}`}>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-amber-600">
                              {t("table.passingPercent", { percent: exam.passing_percentage })}
                            </span>
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3.5 text-end whitespace-nowrap">
                          {isNotEnrolled ? (
                            courseHref ? (
                              <Button
                                asChild
                                size="sm"
                                className="rounded-lg text-xs font-bold gap-1.5 shadow-xs"
                              >
                                <Link href={courseHref}>
                                  <span>{t("table.actions.enrollInCourse")}</span>
                                  <ArrowRight className="size-3.5 rtl:rotate-180" />
                                </Link>
                              </Button>
                            ) : null
                          ) : isLocked ? (
                            <div className="flex flex-col items-end gap-1.5 max-lg:w-full max-lg:flex-row max-lg:items-center max-lg:gap-2">
                              <Button
                                size="sm"
                                disabled
                                className="rounded-lg text-xs font-bold gap-1.5 max-lg:h-11 max-lg:flex-1 max-lg:rounded-[0.875rem] max-lg:text-sm"
                              >
                                <Lock className="size-3.5" />
                                <span>{t("table.actions.locked")}</span>
                              </Button>
                              {playerHref && (
                                <Link
                                  href={playerHref}
                                  className="text-xs font-semibold text-primary hover:underline underline-offset-2 max-lg:inline-flex max-lg:h-11 max-lg:flex-1 max-lg:items-center max-lg:justify-center max-lg:rounded-[0.875rem] max-lg:border max-lg:border-primary/30 max-lg:bg-primary/5 max-lg:text-sm max-lg:hover:no-underline"
                                >
                                  {t("table.actions.goToCourse")}
                                </Link>
                              )}
                            </div>
                          ) : (
                            <Button
                              asChild
                              size="sm"
                              className="rounded-lg text-xs font-bold gap-1.5 bg-primary hover:bg-primary/90 text-white shadow-xs"
                            >
                              <Link
                                href={
                                  isLinkedExam && playerHref
                                    ? playerHref
                                    : `/student-dashboard/exams/${exam.id}`
                                }
                              >
                                <span>
                                  {isLinkedExam && playerHref
                                    ? t("table.actions.openLessonExam")
                                    : exam.action === "resume"
                                      ? tExams("actions.resume") || t("table.actions.takeExam")
                                      : exam.action === "retry"
                                        ? t("table.actions.retakeExam") ||
                                          t("table.actions.takeExam")
                                        : t("table.actions.takeExam")}
                                </span>
                                <ArrowRight className="size-3.5 rtl:rotate-180" />
                              </Link>
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            /* ─────────────────────────────────────────────────────────────────
               COMPLETED EXAMS TABLE
               ───────────────────────────────────────────────────────────────── */
            <table className="w-full text-sm [&_:is(th,td)]:px-3 xl:max-[1366px]:[&_:is(th,td)]:px-2.5 [&_:is(th,td):first-child]:ps-4 [&_:is(th,td):last-child]:pe-4 [&_th]:whitespace-normal">
              <thead>
                <tr className="border-b border-border/60 bg-muted/40">
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.title")}
                  </th>
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.subjectGrade")}
                  </th>
                  {!isGeneralScope && (
                    <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                      {t("table.columns.sourceCourse")}
                    </th>
                  )}
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.allowedAttempts")}
                  </th>
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.score")}
                  </th>
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.status")}
                  </th>
                  <th className="px-4 py-3.5 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap xl:max-2xl:hidden">
                    {t("table.columns.completedDate")}
                  </th>
                  <th className="px-4 py-3.5 text-end text-xs font-semibold text-muted-foreground whitespace-nowrap">
                    {t("table.columns.actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {exams.length === 0 ? (
                  <tr>
                    <td colSpan={isGeneralScope ? 7 : 8}>
                      <div className="flex flex-col items-center justify-center py-16 text-center px-4">
                        <CheckCircle2 className="size-12 text-muted-foreground/40 mb-3" />
                        <h3 className="text-base font-semibold text-foreground">
                          {searchQuery.trim() || selectedSubjectId || selectedCourseId
                            ? t("empty.filteredTitle")
                            : isGeneralScope
                              ? tGeneral("empty.completedTitle")
                              : t("empty.completedTitle")}
                        </h3>
                        <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                          {searchQuery.trim() || selectedSubjectId || selectedCourseId
                            ? t("empty.filteredDescription")
                            : isGeneralScope
                              ? tGeneral("empty.completedDescription")
                              : t("empty.completedDescription")}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  exams.map((exam: BackendStudentExam, idx: number) => {
                    const rowBg = idx % 2 === 0 ? "" : "bg-muted/20";
                    const titleStr = getLocalizedString(exam.title);
                    const subjectStr = getLocalizedString(exam.subject?.name);
                    const stageStr = getLocalizedString(exam.educational_stage?.name);
                    const courseTitleStr = getLocalizedString(exam.course?.title);
                    const instructorName = exam.instructor?.full_name;

                    const adoptedResult = exam.adopted_result;
                    const score = adoptedResult?.score ?? 0;
                    const maxScore = adoptedResult?.max_score ?? 0;
                    const percentage = adoptedResult?.percentage ?? 0;
                    const passed = adoptedResult?.is_passed ?? exam.result_status === "passed";
                    const isPendingReview = exam.result_status === "pending_review";
                    const completedAt = adoptedResult?.completed_at;

                    return (
                      <tr
                        key={exam.id}
                        className={`border-b border-border/40 hover:bg-accent/40 transition-colors ${rowBg}`}
                      >
                        {/* Title & Teacher */}
                        <td className="px-4 py-3.5 min-w-40 max-w-80 min-[1366px]:min-w-48 2xl:min-w-56">
                          <div className="space-y-0.5">
                            <p
                              dir="auto"
                              className="text-sm font-bold text-foreground leading-snug line-clamp-2"
                            >
                              {titleStr}
                            </p>
                            {instructorName && (
                              <p className="text-xs text-muted-foreground">{instructorName}</p>
                            )}
                          </div>
                        </td>

                        {/* Subject & Grade */}
                        <td className="px-4 py-3.5 min-w-24">
                          <div className="flex flex-col">
                            <span className="text-xs font-semibold text-foreground">
                              {subjectStr || "-"}
                            </span>
                            <span className="text-xs text-muted-foreground">{stageStr || "-"}</span>
                          </div>
                        </td>

                        {/* Source Course (if course scope) */}
                        {!isGeneralScope && (
                          <td className="px-4 py-3.5 w-36 min-w-36 max-w-36 min-[1366px]:w-44 min-[1366px]:min-w-44 min-[1366px]:max-w-44 2xl:w-52 2xl:min-w-52 2xl:max-w-52">
                            {exam.scope === "course" && exam.course ? (
                              <Link
                                href={`/student-dashboard/courses/${exam.course.id}`}
                                className="flex items-start gap-1.5 text-xs font-semibold text-primary hover:underline underline-offset-2 group"
                              >
                                <BookOpen className="size-3.5 shrink-0 mt-0.5" />
                                <span dir="auto" className="min-w-0 leading-snug line-clamp-2">
                                  {courseTitleStr || exam.course.id}
                                </span>
                              </Link>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                        )}

                        {/* Attempts Used / Max */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                            <RotateCcw className="size-3.5 text-muted-foreground shrink-0" />
                            <span>
                              {t("table.attemptProgress", {
                                used: exam.attempts_used || 1,
                                max: exam.max_attempts || 1,
                              })}
                            </span>
                          </div>
                        </td>

                        {/* Score */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex flex-col gap-0.5">
                            {isPendingReview ? (
                              <span className="text-xs font-semibold text-amber-600">
                                {t("table.statusPendingReview")}
                              </span>
                            ) : (
                              <>
                                <span
                                  className={`text-sm font-bold ${
                                    passed ? "text-emerald-600" : "text-rose-600"
                                  }`}
                                >
                                  {t("table.scoreDisplay", {
                                    score,
                                    totalScore: maxScore,
                                    percent: percentage,
                                  })}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  {t("table.columns.passingGrade")}: {exam.passing_percentage}%
                                </span>
                              </>
                            )}
                          </div>
                        </td>

                        {/* Status Badge */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {isPendingReview ? (
                            <Badge className="bg-amber-500/15 border border-amber-500/30 text-amber-700 text-xs font-semibold gap-1">
                              <Clock className="size-3" />
                              <span>{tExams("status.pendingReview") || "قيد المراجعة"}</span>
                            </Badge>
                          ) : passed ? (
                            <Badge className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 text-xs font-semibold gap-1">
                              <CheckCircle2 className="size-3" />
                              <span>{t("table.statusPassed")}</span>
                            </Badge>
                          ) : (
                            <Badge className="bg-rose-500/15 border border-rose-500/30 text-rose-700 text-xs font-semibold gap-1">
                              <XCircle className="size-3" />
                              <span>{t("table.statusFailed")}</span>
                            </Badge>
                          )}
                          {/* Laptops: the date sits under the status (its own column from 1536px) */}
                          <div className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground 2xl:hidden">
                            <Clock className="size-3 text-muted-foreground/70" />
                            <span>{formatDate(completedAt, locale)}</span>
                          </div>
                        </td>

                        {/* Completed Date */}
                        <td className="px-4 py-3.5 whitespace-nowrap text-xs text-muted-foreground xl:max-2xl:hidden">
                          <div className="flex items-center gap-1.5">
                            <Clock className="size-3.5 text-muted-foreground/70" />
                            <span>{formatDate(completedAt, locale)}</span>
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3.5 text-end whitespace-nowrap">
                          <div className="ms-auto flex w-fit flex-col items-stretch gap-1.5">
                            {exam.action === "retry" && (
                              <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="rounded-lg text-xs font-semibold gap-1.5 h-8 max-lg:h-11 max-lg:flex-1 max-lg:rounded-[0.875rem] max-lg:text-sm"
                              >
                                <Link href={`/student-dashboard/exams/${exam.id}?show=retake`}>
                                  <RotateCcw className="size-3.5" />
                                  <span>{t("table.actions.retakeExam")}</span>
                                </Link>
                              </Button>
                            )}
                            <Button
                              asChild
                              variant={exam.action === "retry" ? "ghost" : "outline"}
                              size="sm"
                              className="rounded-lg text-xs font-semibold gap-1.5 h-8 max-lg:h-11 max-lg:flex-1 max-lg:rounded-[0.875rem] max-lg:text-sm"
                            >
                              <Link href={`/student-dashboard/exams/${exam.id}?show=answers`}>
                                <FileCheck2 className="size-3.5" />
                                <span>{t("table.actions.viewResult")}</span>
                              </Link>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* ── Table Footer & Pagination ─────────────────────────────────────── */}
        <div
          className={`px-4 py-3 border-t border-border/60 bg-muted/20 max-lg:mt-2 max-lg:border-0 max-lg:bg-transparent max-lg:px-0 lg:max-xl:mt-2 lg:max-xl:border-0 lg:max-xl:bg-transparent lg:max-xl:px-0 ${
            !isLoading && exams.length === 0 ? "xl:hidden" : ""
          }`}
        >
          <ContentPagination
            currentPage={pagination.current_page}
            totalPages={totalPages}
            totalItems={totalItems}
            startIndex={startIndex}
            itemsPerPage={pagination.per_page}
            showingText={showingText}
            onPageChange={handlePageChange}
          />
        </div>
      </div>
    </div>
  );
}
