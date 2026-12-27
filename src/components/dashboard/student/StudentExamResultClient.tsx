/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { Badge } from "@/components/ui/badge";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { toOptionIdArray } from "@/lib/question-types";
import { getOptionLetter } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { MarkdownViewer } from "@/components/ui/markdown-viewer";
import { Textarea } from "@/components/ui/textarea";
import {
  useStartExamAttempt,
  useStudentAttempt,
  useStudentExam,
  useStudentExamResult,
  useSubmitExamAttempt,
  useSubmitExamComplaint,
} from "@/hooks/use-student-exams";
import { queryKeys } from "@/lib/api/queryKeys";
import { studentExamsService } from "@/lib/api/student-exams-service";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@/i18n/routing";
import type { BackendStudentAttemptQuestion } from "@/types/api-contracts";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FileQuestion,
  ListFilter,
  Loader2,
  MessageSquareWarning,
  RotateCcw,
  Send,
  Sparkles,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { DashboardCard } from "../overview/dashboard-card";
import { StudentExamDetailsMobile } from "./StudentExamDetailsMobile";
import { StudentExamIntroView } from "./StudentExamIntroView";
import {
  matchesReviewFilter,
  reviewQuestionDomId,
  ReviewSidePanel,
  ReviewToolbar,
  scrollToFirstReviewQuestion,
  scrollToReviewQuestion,
  type ReviewFilter,
  type ReviewItem,
} from "./StudentExamReviewNav";
import { StudentExamTakingView } from "./StudentExamTakingView";

interface StudentExamResultClientProps {
  examId: string;
}

/** Nothing to read once the markup is taken away (an empty editor saves "<p></p>"). */
function isBlankContent(content: string) {
  return content.replace(/<[^>]*>|&nbsp;/g, "").trim() === "";
}

/** Left empty by the student: marked wrong, but worth telling apart from a wrong answer. */
function isUnansweredQuestion(q: BackendStudentAttemptQuestion) {
  const answer = q.submitted_answer;
  return (
    answer === null ||
    answer === undefined ||
    (typeof answer === "string" && !answer.trim()) ||
    (Array.isArray(answer) && answer.length === 0)
  );
}

export function StudentExamResultClient({ examId }: StudentExamResultClientProps) {
  const locale = useLocale();
  const isAr = locale === "ar";

  const t = useTranslations("studentDashboard.examResultPage");
  const tExams = useTranslations("exams");
  const tDetails = useTranslations("exams.details");
  const tDetailsPage = useTranslations("studentDashboard.examDetailsPage");

  // React Query Hooks
  const { data: exam, isLoading: isExamLoading, error: examError } = useStudentExam(examId);

  // Active attempt query (if student is currently in an active or just-completed attempt)
  const [activeAttemptId, setActiveAttemptId] = React.useState<number | null>(null);
  const { data: activeAttempt, isLoading: isAttemptLoading } = useStudentAttempt(
    activeAttemptId || undefined,
  );

  // Result query (best / latest completed result from backend)
  const isCompletedExam =
    exam?.result_status === "passed" ||
    exam?.result_status === "failed" ||
    exam?.result_status === "pending_review" ||
    exam?.action === "view_result" ||
    (exam?.attempts_used && exam.attempts_used > 0);

  const shouldFetchResult = Boolean(examId) && Boolean(isCompletedExam) && !activeAttemptId;

  const { data: resultAttempt, isLoading: isResultLoading } = useStudentExamResult(
    shouldFetchResult ? examId : undefined,
  );

  // Mutations
  const startAttemptMutation = useStartExamAttempt();
  const submitAttemptMutation = useSubmitExamAttempt();
  const submitComplaintMutation = useSubmitExamComplaint();

  // What the exams list asked for: "answers" (its view result button) or "retake".
  const searchParams = useSearchParams();
  const [requested] = React.useState(() => searchParams.get("show"));

  // Local UI State
  const [filterType, setFilterType] = React.useState<ReviewFilter>("all");
  const [activeMode, setActiveMode] = React.useState<"intro" | "taking" | "review" | null>(null);
  // Phones/tablets open a finished exam on its details (best result, attempts); the answers
  // come one tap later, or straight away after submitting or from the list's view result.
  const [mobileAnswers, setMobileAnswers] = React.useState(requested === "answers");
  // The list's retake button asks before a new attempt starts its timer.
  const [retakeAsk, setRetakeAsk] = React.useState(requested === "retake");

  // Asked once: a refresh or a way back opens the exam as usual.
  React.useEffect(() => {
    if (!requested) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("show");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [requested]);

  // Phones: sections and exam details open in a sheet instead of trailing the questions.
  const [infoSheet, setInfoSheet] = React.useState<"sections" | "details" | null>(null);

  // Complaint Dialog State
  const [complaintOpen, setComplaintOpen] = React.useState(false);
  const [complaintText, setComplaintText] = React.useState("");
  const [complaintSuccess, setComplaintSuccess] = React.useState(false);

  // Determine initial active mode once queries resolve
  React.useEffect(() => {
    if (!exam || activeMode !== null) return;

    if (exam.current_attempt_id) {
      setActiveAttemptId(exam.current_attempt_id);
      setActiveMode("taking");
    } else if (
      exam.result_status === "passed" ||
      exam.result_status === "failed" ||
      exam.result_status === "pending_review" ||
      exam.action === "view_result"
    ) {
      setActiveMode("review");
    } else {
      setActiveMode("intro");
    }
  }, [exam, activeMode]);

  // Current display attempt for Review Mode: prioritize whichever attempt contains questions
  const displayAttempt =
    (resultAttempt?.questions && resultAttempt.questions.length > 0 ? resultAttempt : null) ??
    (activeAttempt?.status !== "in_progress" ? activeAttempt : null) ??
    resultAttempt ??
    activeAttempt;

  // Phones/tablets: from the exam details to the answers (of one attempt, or the counted
  // result) and back.
  const openMobileAnswers = (attemptId?: number) => {
    setActiveAttemptId(attemptId ?? null);
    setMobileAnswers(true);
    window.scrollTo({ top: 0 });
  };
  const closeMobileAnswers = () => {
    setMobileAnswers(false);
    setActiveAttemptId(null);
    window.scrollTo({ top: 0 });
  };

  // Start exam handler
  const handleStartExam = async () => {
    if (!exam) return;
    try {
      const resp = await startAttemptMutation.mutateAsync({
        examId: exam.id,
        // General-scope exams must use the general endpoint even when a course is linked
        courseId: exam.scope === "general" ? undefined : exam.course?.id || undefined,
      });
      setActiveAttemptId(resp.id);
      setActiveMode("taking");
    } catch (err: unknown) {
      console.error("Failed to start exam attempt", err);
      const apiErr = err as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      const errorMessage =
        apiErr.response?.data?.message ||
        apiErr.message ||
        (locale === "ar"
          ? "ينبغي إنهاء مشاهدة الفيديو أولاً لتتمكن من دخول الامتحان"
          : "You must finish watching the video first to be able to enter the exam.");
      toast.error(errorMessage);
    }
  };

  const queryClient = useQueryClient();

  // Submit exam handler. Resolves true when the attempt is finished (the student moves to
  // review) and false when it failed and the attempt is still in progress (stay on the exam).
  const handleSubmitExam = async (
    answers: Array<{ question_id: number; answer?: unknown }>,
  ): Promise<boolean> => {
    const attemptIdToSubmit = activeAttemptId || exam?.current_attempt_id;
    if (!attemptIdToSubmit) return false;

    const invalidateRelated = () => {
      if (exam?.id) {
        queryClient.invalidateQueries({ queryKey: queryKeys.student.examDetail(exam.id) });
        queryClient.invalidateQueries({ queryKey: queryKeys.student.examResult(exam.id) });
      }
      if (exam?.course?.id) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.student.courseContent(exam.course.id),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.student.courseDetail(exam.course.id),
        });
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.student.exams() });
    };

    try {
      const resp = await submitAttemptMutation.mutateAsync({
        attemptId: attemptIdToSubmit,
        payload: { answers },
        courseId: exam?.course?.id || undefined,
        examId: exam?.id,
      });
      setActiveAttemptId(resp.id);
      setActiveMode("review");
      setMobileAnswers(true);

      // Invalidate course queries immediately so if the student navigates back to course, it is unlocked
      if (exam?.course?.id) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.student.courseContent(exam.course.id),
        });
        queryClient.invalidateQueries({
          queryKey: queryKeys.student.courseDetail(exam.course.id),
        });
      }
      return true;
    } catch (err: unknown) {
      console.error("Failed to submit exam attempt", err);

      // Ask the server what happened to the attempt. Only leave the exam when the server
      // confirms it is no longer in progress (submitted/expired/graded).
      try {
        const fresh = await studentExamsService.getAttempt(attemptIdToSubmit);
        if (fresh.status !== "in_progress") {
          queryClient.setQueryData(queryKeys.student.attemptDetail(attemptIdToSubmit), fresh);
          invalidateRelated();
          setActiveAttemptId(attemptIdToSubmit);
          setActiveMode("review");
          setMobileAnswers(true);
          toast.info(t("examEndedAutoSubmitted"));
          return true;
        }
      } catch (refetchErr) {
        console.error("Failed to refetch exam attempt after submit error", refetchErr);
      }

      // Still in progress (or unknown): stay on the exam with local answers intact
      const errorMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "";
      toast.error(errorMsg || t("submitFailed"));
      return false;
    }
  };

  // Retake exam handler
  const handleRetakeExam = async () => {
    if (!exam) return;
    handleStartExam();
  };

  // Complaint submission handler
  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam || !complaintText.trim()) return;

    try {
      await submitComplaintMutation.mutateAsync({
        examId: exam.id,
        body: complaintText.trim(),
      });
      setComplaintSuccess(true);
      setComplaintText("");
      setTimeout(() => {
        setComplaintOpen(false);
        setComplaintSuccess(false);
      }, 1500);
    } catch (err) {
      console.error("Failed to submit complaint", err);
      const apiErr = err as { response?: { data?: { message?: string } }; apiMessage?: string };
      toast.error(apiErr.response?.data?.message || apiErr.apiMessage || t("complaintError"));
    }
  };

  // Helper translations for localized strings
  const getLocalizedString = (field?: Record<string, string> | null) => {
    if (!field) return "";
    return field[locale] || field.ar || field.en || Object.values(field)[0] || "";
  };

  const formatCategory = (cat?: string | null, catLabel?: string | null) => {
    if (catLabel) return catLabel;
    if (!cat) return "";
    const key = cat as Parameters<typeof tExams.has>[0];
    return tExams.has(`category.${key}` as Parameters<typeof tExams.has>[0])
      ? tExams(`category.${key}` as Parameters<typeof tExams>[0])
      : cat;
  };

  // Loading state
  const isGlobalLoading =
    isExamLoading ||
    (activeMode === "taking" && isAttemptLoading) ||
    (activeMode === "review" && !displayAttempt && isResultLoading);

  if (isGlobalLoading) {
    return (
      <div className="space-y-6 w-full animate-pulse p-4">
        <div className="h-10 w-48 bg-muted rounded-xl" />
        <div className="h-44 w-full bg-muted rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 h-96 bg-muted rounded-2xl" />
          <div className="lg:col-span-4 h-96 bg-muted rounded-2xl" />
        </div>
      </div>
    );
  }

  if (examError || !exam) {
    return (
      <div className="p-12 text-center space-y-4">
        <FileQuestion className="size-12 text-muted-foreground/50 mx-auto" />
        <h2 className="text-xl font-bold text-foreground">{tExams("empty.title")}</h2>
        <p className="text-sm text-muted-foreground">{tExams("empty.description")}</p>
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/student-dashboard/exams?tab=completed">
            <ArrowLeft className="h-4 w-4 me-2 rtl:rotate-180" />
            {t("backToExams")}
          </Link>
        </Button>
      </div>
    );
  }

  // ── Mode 1: Pre-Exam Briefing / Intro Screen ──────────────────────────────
  if (
    activeMode === "intro" ||
    (exam.result_status === "not_started" && activeMode !== "taking" && activeMode !== "review")
  ) {
    return (
      <>
        <StudentExamDetailsMobile
          exam={exam}
          onStartExam={handleStartExam}
          isStarting={startAttemptMutation.isPending}
        />
        <div className="max-lg:hidden">
          <StudentExamIntroView
            exam={exam}
            onStartExam={handleStartExam}
            isStarting={startAttemptMutation.isPending}
          />
        </div>
      </>
    );
  }

  // ── Mode 2: Active Exam Taking Workspace ────────────────────────────────────
  if (activeMode === "taking" && activeAttempt) {
    return (
      <StudentExamTakingView
        attempt={activeAttempt}
        onSubmitExam={handleSubmitExam}
        isSubmitting={submitAttemptMutation.isPending}
      />
    );
  }

  // ── Mode 3: Completed Exam Results & Review ─────────────────────────────────
  const reviewQuestions = displayAttempt?.questions || [];
  const totalQuestionsCount =
    displayAttempt?.result_summary?.questions_count ??
    (displayAttempt?.questions && displayAttempt.questions.length > 0
      ? displayAttempt.questions.length
      : undefined) ??
    exam.questions_count ??
    0;

  const isPendingReview =
    displayAttempt?.status === "pending_review" ||
    (!displayAttempt && exam.result_status === "pending_review") ||
    (displayAttempt?.result_summary?.pending_review_count ?? 0) > 0;
  const isUnderReview = isPendingReview;
  const showCorrectAnswers = displayAttempt?.show_correct_answers ?? true;

  const actualCorrectCount = reviewQuestions.filter((q) => q.is_correct === true).length;
  const actualWrongCount = reviewQuestions.filter((q) => q.is_correct === false).length;

  const correctCount =
    isUnderReview || !showCorrectAnswers
      ? 0
      : reviewQuestions.length > 0
        ? actualCorrectCount
        : (displayAttempt?.result_summary?.correct_answers_count ?? 0);
  const wrongCount =
    isUnderReview || !showCorrectAnswers
      ? 0
      : reviewQuestions.length > 0
        ? actualWrongCount
        : (displayAttempt?.result_summary?.incorrect_answers_count ?? 0);
  const totalScore = displayAttempt?.max_score ?? exam.adopted_result?.max_score ?? 100;
  const earnedScore = displayAttempt?.score ?? exam.adopted_result?.score ?? null;
  const percentage = displayAttempt?.percentage ?? exam.adopted_result?.percentage ?? null;
  const passingPercentage = displayAttempt?.passing_percentage ?? exam.passing_percentage ?? 60;
  const isPassed = isUnderReview
    ? null
    : (displayAttempt?.is_passed ??
      exam.adopted_result?.is_passed ??
      (percentage !== null ? percentage >= passingPercentage : false));

  const completedDateStr = displayAttempt?.submitted_at
    ? new Date(displayAttempt.submitted_at).toLocaleDateString(isAr ? "ar-EG-u-nu-latn" : "en-GB", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : exam.adopted_result?.completed_at
      ? new Date(exam.adopted_result.completed_at).toLocaleDateString(
          isAr ? "ar-EG-u-nu-latn" : "en-GB",
          {
            year: "numeric",
            month: "short",
            day: "numeric",
          },
        )
      : "-";

  // Every question with its fixed number and outcome, for the cards, the toolbar and the map.
  const canFilter = !isPendingReview && showCorrectAnswers;
  const reviewItems: ReviewItem[] = reviewQuestions.map((q, index) => ({
    id: q.id,
    number: index + 1,
    state: isUnansweredQuestion(q)
      ? "unanswered"
      : isPendingReview
        ? "pending"
        : !showCorrectAnswers
          ? "neutral"
          : q.is_correct === true
            ? "correct"
            : q.is_correct === false
              ? "wrong"
              : "pending",
  }));
  const numberById = new Map(reviewItems.map((item) => [item.id, item.number]));
  const visibleItems = canFilter
    ? reviewItems.filter((item) => matchesReviewFilter(item.state, filterType))
    : reviewItems;
  const visibleIds = new Set(visibleItems.map((item) => item.id));
  const filteredQuestions = reviewQuestions.filter((q) => visibleIds.has(q.id));

  // A question the filter hides comes back before the page scrolls to it.
  const jumpToQuestion = (id: number) => {
    if (visibleIds.has(id)) {
      scrollToReviewQuestion(id);
      return;
    }
    flushSync(() => setFilterType("all"));
    scrollToReviewQuestion(id);
  };
  // Filtering from the middle of a long list would otherwise land somewhere arbitrary.
  const changeFilter = (next: ReviewFilter) => {
    flushSync(() => setFilterType(next));
    scrollToFirstReviewQuestion();
  };

  const maxAttempts = exam.max_attempts || 1;
  const attemptsUsed = exam.attempts_used ?? (displayAttempt?.attempt_number || 1);
  const remainingAttempts =
    exam.remaining_attempts ??
    displayAttempt?.remaining_attempts ??
    Math.max(0, maxAttempts - attemptsUsed);

  const canRetry = Boolean(
    remainingAttempts > 0 &&
    exam.can_start !== false &&
    exam.start_block_reason !== "maximum_attempts_reached" &&
    (displayAttempt?.can_retry ?? true),
  );

  const stats: { label: string; value: React.ReactNode; icon: LucideIcon; tone: string }[] = [
    ...(isUnderReview
      ? [
          {
            label: isAr ? "حالة التصحيح" : "Grading Status",
            value: t("statusPendingReview"),
            icon: Clock,
            tone: "bg-amber-500/10 text-amber-600",
          },
          {
            label: isAr ? "الأسئلة المسلمة" : "Submitted Questions",
            value: totalQuestionsCount,
            icon: FileQuestion,
            tone: "bg-primary/10 text-primary",
          },
        ]
      : !showCorrectAnswers
        ? [
            {
              label: isAr ? "إجمالي الأسئلة" : "Total Questions",
              value: totalQuestionsCount,
              icon: FileQuestion,
              tone: "bg-primary/10 text-primary",
            },
            {
              label: isAr ? "مراجعة الإجابات" : "Answers Review",
              value: isAr ? "غير مفعلة" : "Disabled",
              icon: CheckCircle2,
              tone: "bg-muted text-muted-foreground",
            },
          ]
        : [
            {
              label: t("kpi.questionsAccuracy"),
              value: correctCount,
              icon: CheckCircle2,
              tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
            },
            {
              label: t("kpi.questionsIncorrect"),
              value: wrongCount,
              icon: XCircle,
              tone: "bg-rose-500/10 text-rose-600",
            },
          ]),
    {
      label: t("kpi.timeSpent"),
      value: displayAttempt?.elapsed_seconds
        ? t("kpi.timeSpentFraction", {
            spent: Math.max(1, Math.round(displayAttempt.elapsed_seconds / 60)),
            total: exam.duration_minutes || 0,
          })
        : t("kpi.durationSuffix", { count: exam.duration_minutes }),
      icon: Clock,
      tone: "bg-blue-500/10 text-blue-600",
    },
    {
      label: t("kpi.passingGrade"),
      value: `${passingPercentage}%`,
      icon: Award,
      tone: "bg-amber-500/10 text-amber-600",
    },
  ];

  const metadataRows = (
    <div className="space-y-3 text-xs">
      {exam.instructor?.full_name && (
        <div className="flex justify-between items-center py-1 border-b border-border/40 max-lg:gap-3">
          <span className="text-muted-foreground">{t("sidebar.teacher")}</span>
          <span className="font-semibold text-foreground">{exam.instructor.full_name}</span>
        </div>
      )}

      <div className="flex justify-between items-center py-1 border-b border-border/40 max-lg:gap-3">
        <span className="text-muted-foreground">{t("sidebar.subjectAndGrade")}</span>
        <span className="font-semibold text-foreground">
          {[
            getLocalizedString(exam.subject?.name),
            getLocalizedString(exam.educational_stage?.name),
          ]
            .filter(Boolean)
            .join(" • ")}
        </span>
      </div>

      {exam.classification && (
        <div className="flex justify-between items-center py-1 border-b border-border/40 max-lg:gap-3">
          <span className="text-muted-foreground">{t("sidebar.category")}</span>
          <span className="font-semibold text-foreground">
            {formatCategory(exam.classification, exam.classification_label)}
          </span>
        </div>
      )}

      {exam.course ? (
        <div className="flex justify-between items-center py-1 border-b border-border/40 max-lg:gap-3">
          <span className="text-muted-foreground">{t("sidebar.sourceCourse")}</span>
          <Link
            href={`/student-dashboard/courses/${exam.course.id}`}
            className="font-semibold text-primary hover:underline flex items-center gap-1 line-clamp-1 max-lg:min-w-0 max-lg:text-end"
          >
            <ExternalLink className="size-3 max-lg:shrink-0" />
            <span dir="auto" className="max-lg:line-clamp-2">
              {getLocalizedString(exam.course.title)}
            </span>
          </Link>
        </div>
      ) : (
        <div className="flex justify-between items-center py-1 border-b border-border/40 max-lg:gap-3">
          <span className="text-muted-foreground">{t("sidebar.sourceCourse")}</span>
          <span className="font-semibold text-foreground">{t("sidebar.independent")}</span>
        </div>
      )}

      <div className="flex justify-between items-center py-1 border-b border-border/40 max-lg:gap-3">
        <span className="text-muted-foreground">{t("sidebar.duration")}</span>
        <span className="font-semibold text-foreground">
          {t("kpi.durationSuffix", { count: exam.duration_minutes })}
        </span>
      </div>

      <div className="flex justify-between items-center py-1 border-b border-border/40 max-lg:gap-3">
        <span className="text-muted-foreground">{t("sidebar.passingPercentage")}</span>
        <span className="font-bold text-amber-600">{passingPercentage}%</span>
      </div>

      <div className="flex justify-between items-center py-1">
        <span className="text-muted-foreground">{t("sidebar.triesAllowed")}</span>
        <span className="font-semibold text-foreground">{exam.max_attempts || 1}</span>
      </div>
    </div>
  );

  const sections = displayAttempt?.section_performance ?? [];
  const sectionPercents = sections.map((sec) => Math.round(sec.percentage));
  const bestPercent = Math.max(...sectionPercents);
  const worstPercent = Math.min(...sectionPercents);
  const sectionRows =
    sections.length > 0 ? (
      <ul className="space-y-2.5">
        {sections.map((sec, idx) => {
          const secPct = sectionPercents[idx];
          const passed = secPct >= passingPercentage;
          // Point out the strongest and the weakest, when there is a difference to speak of.
          const tag =
            bestPercent === worstPercent
              ? null
              : secPct === worstPercent && !passed
                ? {
                    label: t("sidebar.sectionWeakest"),
                    tone: "bg-rose-500/10 text-rose-600 dark:text-rose-300",
                  }
                : secPct === bestPercent && passed
                  ? {
                      label: t("sidebar.sectionStrongest"),
                      tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
                    }
                  : null;

          return (
            <li
              key={sec.exam_section_id || idx}
              className="rounded-xl border border-border/60 bg-muted/30 p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p dir="auto" className="line-clamp-2 text-sm leading-snug font-bold">
                    {getLocalizedString(sec.title) || `${isAr ? "القسم" : "Section"} ${idx + 1}`}
                  </p>
                  {tag && (
                    <span
                      className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${tag.tone}`}
                    >
                      {tag.label}
                    </span>
                  )}
                </div>
                <bdi
                  dir="ltr"
                  className={`shrink-0 text-lg leading-none font-extrabold tabular-nums ${
                    passed
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {secPct}%
                </bdi>
              </div>

              {/* The notch is the exam's pass mark. */}
              <div className="relative mt-3 h-1.5 rounded-full bg-foreground/10">
                <div
                  className={`h-full rounded-full ${passed ? "bg-emerald-500" : "bg-rose-500"}`}
                  style={{ width: `${Math.min(100, secPct)}%` }}
                />
                <span
                  aria-hidden
                  className="absolute -inset-y-0.5 w-0.5 rounded-full bg-foreground/50"
                  style={{ insetInlineStart: `${Math.min(99, passingPercentage)}%` }}
                />
              </div>

              <p className="mt-2.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  {t("sidebar.sectionCorrect", {
                    correct: sec.correct_answers_count,
                    total: sec.questions_count,
                  })}
                </span>
                <span>{t("sidebar.sectionScore", { score: sec.score, total: sec.max_score })}</span>
              </p>
            </li>
          );
        })}
      </ul>
    ) : null;

  const reviewView = (
    <div className="space-y-6 pb-12 w-full max-sm:space-y-5">
      {/* ── 1. Top Header Row with Back Button & Actions ─────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:max-xl:flex-col lg:max-xl:items-stretch">
        <div className="flex items-center gap-3 max-sm:items-start">
          <Button
            asChild
            variant="outline"
            size="icon"
            className="h-9 w-9 rounded-full shrink-0 max-lg:hidden"
          >
            <Link href="/student-dashboard/exams?tab=completed">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={closeMobileAnswers}
            aria-label={tDetailsPage("backToDetails")}
            className="h-9 w-9 rounded-full shrink-0 lg:hidden"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          </Button>

          <div className="space-y-1 max-sm:min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl max-sm:text-xl max-sm:leading-snug sm:max-lg:text-2xl sm:max-lg:leading-snug">
                {getLocalizedString(exam.title)}
              </h1>
              <Badge
                variant="outline"
                className={`text-xs font-bold gap-1 px-2.5 py-0.5 max-lg:hidden ${
                  isUnderReview
                    ? "bg-amber-500/10 text-amber-700 border-amber-500/30"
                    : isPassed
                      ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30"
                      : "bg-rose-500/10 text-rose-700 border-rose-500/30"
                }`}
              >
                {isUnderReview ? (
                  <Clock className="size-3.5 text-amber-600" />
                ) : isPassed ? (
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                ) : (
                  <XCircle className="size-3.5 text-rose-600" />
                )}
                <span>
                  {isUnderReview
                    ? t("statusPendingReview")
                    : isPassed
                      ? t("statusPassed")
                      : t("statusFailed")}
                </span>
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
              <span>
                {[
                  getLocalizedString(exam.subject?.name),
                  getLocalizedString(exam.educational_stage?.name),
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </span>
              {exam.instructor?.full_name && (
                <>
                  <span>•</span>
                  <span className="font-medium text-foreground">{exam.instructor.full_name}</span>
                </>
              )}
              <span>•</span>
              <span>{t("completedOn", { date: completedDateStr })}</span>
            </p>
          </div>
        </div>

        {/* Action Buttons: Course Link, Retake & Complaint */}
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto flex-wrap max-lg:hidden">
          {/* Complaint Dialog */}
          <Dialog open={complaintOpen} onOpenChange={setComplaintOpen}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="rounded-xl text-xs font-medium gap-1.5 h-9"
              >
                <MessageSquareWarning className="size-3.5 text-amber-600" />
                <span>{isAr ? "تقديم شكوى / اعتراض" : "Submit Complaint"}</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>
                  {isAr ? "تقديم اعتراض على الامتحان" : "Submit Exam Complaint"}
                </DialogTitle>
                <DialogDescription>
                  {isAr
                    ? "إذا كان لديك ملاحظة على صياغة سؤال أو نتيجة تصحيح، يرجى كتابتها بالتفصيل وسيتم مراجعتها من قبل المعلم والإدارة."
                    : "If you have notes or feedback regarding questions or grading, describe it below to be reviewed by the instructor."}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmitComplaint} className="space-y-4 pt-2">
                <Textarea
                  value={complaintText}
                  onChange={(e) => setComplaintText(e.target.value)}
                  placeholder={
                    isAr
                      ? "اكتب تفاصيل الاعتراض أو رقم السؤال..."
                      : "Describe your inquiry or question number..."
                  }
                  className="min-h-28 text-xs resize-none"
                  required
                />
                {complaintSuccess && (
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 bg-emerald-500/10 p-2.5 rounded-lg">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>
                      {isAr
                        ? "تم إرسال اعتراضك إلى المعلم لمراجعته."
                        : "Your complaint was sent to the teacher for review."}
                    </span>
                  </div>
                )}
                <DialogFooter className="gap-2 sm:gap-0 max-sm:[&>button]:h-11">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setComplaintOpen(false)}
                    disabled={submitComplaintMutation.isPending}
                  >
                    {isAr ? "إلغاء" : "Cancel"}
                  </Button>
                  <Button
                    type="submit"
                    disabled={!complaintText.trim() || submitComplaintMutation.isPending}
                    className="gap-1.5"
                  >
                    {submitComplaintMutation.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-3.5 rtl:rotate-180" />
                    )}
                    <span>{isAr ? "إرسال" : "Submit"}</span>
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {exam.course?.id && (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="rounded-xl text-xs font-semibold gap-1.5 h-9"
            >
              <Link
                href={`/student-dashboard/courses/${exam.course.id}`}
                onClick={() => {
                  if (exam.course?.id) {
                    queryClient.invalidateQueries({
                      queryKey: queryKeys.student.courseContent(exam.course.id),
                    });
                    queryClient.invalidateQueries({
                      queryKey: queryKeys.student.courseDetail(exam.course.id),
                    });
                  }
                }}
              >
                <BookOpen className="size-3.5" />
                <span>{t("sidebar.courseButton")}</span>
              </Link>
            </Button>
          )}

          {canRetry ? (
            <Button
              onClick={handleRetakeExam}
              disabled={startAttemptMutation.isPending}
              size="sm"
              className="rounded-xl text-xs font-bold gap-1.5 h-9 bg-primary hover:bg-primary/90 text-white shadow-xs max-sm:basis-full max-sm:text-sm"
            >
              {startAttemptMutation.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <RotateCcw className="size-3.5 rtl:rotate-180" />
              )}
              <span>{t("sidebar.retakeButton")}</span>
            </Button>
          ) : (
            !isPendingReview && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-muted/60 text-muted-foreground border border-border/60 max-sm:basis-full max-sm:justify-center">
                <AlertCircle className="size-3.5 text-muted-foreground" />
                <span>{t("sidebar.retakeUnavailable")}</span>
              </div>
            )
          )}
        </div>
      </div>

      {/* ── Phones/tablets: coloured score hero, three numbers, then the actions ── */}
      <div className="space-y-3 md:grid md:grid-cols-2 md:gap-x-4 md:gap-y-3 md:space-y-0 lg:hidden">
        <div
          className={`rounded-3xl p-5 text-white shadow-lg md:row-span-2 md:flex md:flex-col md:justify-center ${
            isUnderReview
              ? "bg-linear-to-br from-amber-500 to-amber-700 shadow-amber-500/25"
              : isPassed
                ? "bg-linear-to-br from-emerald-500 to-emerald-700 shadow-emerald-500/25"
                : "bg-linear-to-br from-rose-500 to-rose-700 shadow-rose-500/25"
          }`}
        >
          <div className="text-xs text-white/80">
            {t("attemptInfo", {
              current: displayAttempt?.attempt_number || exam.attempts_used || 1,
              max: exam.max_attempts || 1,
            })}
          </div>
          <div className="mt-2 flex items-center justify-between gap-4">
            <div className="min-w-0">
              {isUnderReview ? (
                <Clock className="size-10" />
              ) : (
                <div className="text-4xl leading-none font-black tabular-nums" dir="ltr">
                  {earnedScore ?? 0}
                  <span className="text-xl font-bold text-white/70">/{totalScore}</span>
                </div>
              )}
              <p className="mt-2 text-base font-bold">
                {isUnderReview
                  ? t("mobile.pending")
                  : isPassed
                    ? t("mobile.passed")
                    : t("mobile.failed")}
              </p>
              <p className="mt-0.5 text-xs text-white/80">
                {t.rich("mobile.passingLine", {
                  percent: passingPercentage,
                  n: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
                })}
              </p>
            </div>
            {!isUnderReview && (
              <div className="relative size-21 shrink-0">
                <svg viewBox="0 0 74 74" className="size-full -rotate-90">
                  <circle
                    cx="37"
                    cy="37"
                    r="31"
                    fill="none"
                    strokeWidth="8"
                    stroke="rgb(255 255 255 / 0.2)"
                  />
                  <circle
                    cx="37"
                    cy="37"
                    r="31"
                    fill="none"
                    strokeWidth="8"
                    stroke="#fff"
                    strokeLinecap="round"
                    strokeDasharray={`${(Math.min(100, Math.max(0, percentage ?? 0)) / 100) * 194.8} 194.8`}
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-lg font-extrabold tabular-nums">
                  {percentage !== null ? Math.round(percentage) : 0}%
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center md:self-start">
          {(isUnderReview || !showCorrectAnswers
            ? [
                { value: totalQuestionsCount, label: t("mobile.questions"), cls: "" },
                {
                  value: `${passingPercentage}%`,
                  label: t("mobile.passing"),
                  cls: "text-amber-600",
                },
              ]
            : [
                {
                  value: correctCount,
                  label: t("mobile.correct"),
                  cls: "text-emerald-600 dark:text-emerald-400",
                },
                {
                  value: wrongCount,
                  label: t("mobile.wrong"),
                  cls: "text-rose-600 dark:text-rose-400",
                },
              ]
          )
            .concat([
              {
                value: displayAttempt?.elapsed_seconds
                  ? t("mobile.minutes", {
                      count: Math.max(1, Math.round(displayAttempt.elapsed_seconds / 60)),
                    })
                  : t("mobile.minutes", { count: exam.duration_minutes || 0 }),
                label: t("mobile.time"),
                cls: "",
              },
            ])
            .map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-border/60 bg-card px-1 py-3 shadow-sm"
              >
                <div className={`text-xl font-extrabold tabular-nums ${kpi.cls}`}>{kpi.value}</div>
                <div className="text-[11px] text-muted-foreground">{kpi.label}</div>
              </div>
            ))}
        </div>

        {/* Phones: two buttons per row; with an odd count the first one takes a full row. */}
        <div className="grid grid-cols-2 gap-2 max-md:[&>*]:h-11 max-md:[&>*]:min-w-0 max-md:[&>*]:px-2 max-md:[&>*]:text-[13px] max-[380px]:[&>*]:text-xs! max-md:[&>*:first-child:nth-last-child(odd)]:col-span-2 md:flex md:flex-wrap md:self-end">
          {canRetry && (
            <Button
              onClick={handleRetakeExam}
              disabled={startAttemptMutation.isPending}
              className="h-12 basis-full gap-1.5 rounded-2xl text-sm font-bold shadow-sm shadow-primary/25"
            >
              {startAttemptMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RotateCcw className="size-4" />
              )}
              {t("sidebar.retakeButton")}
            </Button>
          )}
          {exam.course?.id && (
            <Button
              asChild
              variant={canRetry ? "outline" : "default"}
              className="h-11 min-w-0 flex-1 gap-1.5 rounded-2xl text-sm font-semibold"
            >
              <Link
                href={`/student-dashboard/courses/${exam.course.id}`}
                onClick={() => {
                  if (exam.course?.id) {
                    queryClient.invalidateQueries({
                      queryKey: queryKeys.student.courseContent(exam.course.id),
                    });
                    queryClient.invalidateQueries({
                      queryKey: queryKeys.student.courseDetail(exam.course.id),
                    });
                  }
                }}
              >
                <BookOpen className="size-4" />
                {t("sidebar.courseButton")}
              </Link>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => setComplaintOpen(true)}
            className="h-11 min-w-0 gap-1.5 rounded-2xl text-sm font-semibold max-md:border-amber-500/40 max-md:bg-amber-500/10 max-md:text-amber-700 max-md:dark:text-amber-300 md:flex-1 md:px-4"
          >
            <MessageSquareWarning className="size-4 text-amber-600 max-md:dark:text-amber-300" />
            {t("mobile.complaint")}
          </Button>
          {sectionRows && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setInfoSheet("sections")}
              className="gap-1.5 rounded-2xl font-semibold md:hidden"
            >
              <ListFilter className="size-4 text-primary" />
              {t("sidebar.sectionsBreakdownTitle")}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => setInfoSheet("details")}
            className="gap-1.5 rounded-2xl font-semibold md:hidden"
          >
            <FileCheck2 className="size-4 text-primary" />
            {t("sidebar.metadataTitle")}
          </Button>
        </div>
        {!canRetry && !isPendingReview && (
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground md:col-span-2">
            <AlertCircle className="size-3.5" />
            {t("sidebar.retakeUnavailable")}
          </p>
        )}
      </div>

      {/* ── 2. Result card (desktop): the verdict, the score and the numbers behind it ── */}
      <section
        className={`relative overflow-hidden rounded-2xl border bg-card shadow-xs max-lg:hidden ${
          isUnderReview
            ? "border-amber-500/30"
            : isPassed
              ? "border-emerald-500/30"
              : "border-rose-500/30"
        }`}
      >
        <div
          className={`flex items-center gap-6 bg-linear-to-l p-6 rtl:bg-linear-to-r ${
            isUnderReview
              ? "from-transparent to-amber-500/10"
              : isPassed
                ? "from-transparent to-emerald-500/10"
                : "from-transparent to-rose-500/10"
          }`}
        >
          <div className="relative size-24 shrink-0">
            <svg viewBox="0 0 96 96" className="size-full -rotate-90" aria-hidden>
              <circle cx="48" cy="48" r="41" fill="none" strokeWidth="9" className="stroke-muted" />
              {!isUnderReview && (
                <>
                  <circle
                    cx="48"
                    cy="48"
                    r="41"
                    fill="none"
                    strokeWidth="9"
                    strokeLinecap={percentage ? "round" : "butt"}
                    className={isPassed ? "stroke-emerald-500" : "stroke-rose-500"}
                    strokeDasharray={`${(Math.min(100, Math.max(0, percentage ?? 0)) / 100) * 257.6} 257.6`}
                  />
                  {/* Where the pass mark sits on the ring. */}
                  <line
                    x1="84"
                    y1="48"
                    x2="94"
                    y2="48"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    className="stroke-foreground"
                    transform={`rotate(${passingPercentage * 3.6} 48 48)`}
                  />
                </>
              )}
            </svg>
            <span className="absolute inset-0 flex flex-col items-center justify-center">
              {isUnderReview ? (
                <Clock className="size-8 text-amber-600" />
              ) : (
                <span className="text-2xl leading-none font-black tabular-nums" dir="ltr">
                  {percentage !== null ? Math.round(percentage) : 0}%
                </span>
              )}
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
              {t("attemptInfo", {
                current: displayAttempt?.attempt_number || exam.attempts_used || 1,
                max: exam.max_attempts || 1,
              })}
            </span>
            <h2 className="text-xl font-extrabold text-foreground xl:text-2xl">
              {isUnderReview
                ? t("hero.pendingTitle")
                : isPassed
                  ? t("hero.passedTitle")
                  : t("hero.failedTitle")}
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              {isUnderReview
                ? t("hero.pendingSubtitle")
                : isPassed
                  ? t("hero.passedSubtitle")
                  : t("hero.failedSubtitle")}
            </p>
          </div>

          {!isUnderReview && (
            <div className="shrink-0 text-center">
              <p className="text-xs font-semibold text-muted-foreground">{t("kpi.totalScore")}</p>
              <p className="mt-1 text-5xl leading-none font-black tabular-nums" dir="ltr">
                <span className={isPassed ? "text-emerald-600" : "text-rose-600"}>
                  {earnedScore ?? 0}
                </span>
                <span className="text-xl font-bold text-muted-foreground"> / {totalScore}</span>
              </p>
              <p className="mt-2 text-xs font-medium text-muted-foreground">
                {t("review.passMark", { percent: passingPercentage })}
              </p>
            </div>
          )}
        </div>

        <dl className="grid auto-cols-fr grid-flow-col divide-x divide-border/60 border-t border-border/60 rtl:divide-x-reverse">
          {stats.map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="flex min-w-0 items-center gap-3 px-4 py-3.5 xl:px-5">
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tone} max-xl:hidden`}
              >
                <Icon className="size-4.5" />
              </span>
              <div className="min-w-0">
                <dt className="truncate text-xs text-muted-foreground">{label}</dt>
                <dd className="truncate text-base font-extrabold text-foreground tabular-nums">
                  {value}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      </section>

      {/* ── 3. Questions, with the pinned map beside them on wide screens ─────── */}
      <div className="grid grid-cols-1 items-start gap-6 max-sm:gap-5 xl:grid-cols-[minmax(0,1fr)_19.5rem]">
        <div className="min-w-0">
          <ReviewToolbar
            items={reviewItems}
            visibleItems={visibleItems}
            filter={filterType}
            onFilterChange={changeFilter}
            canFilter={canFilter}
            scoreLine={
              isUnderReview
                ? null
                : t("review.scoreLine", {
                    score: earnedScore ?? 0,
                    total: totalScore,
                    percent: percentage !== null ? Math.round(percentage) : 0,
                  })
            }
            onJump={jumpToQuestion}
          />

          {/* Questions Stream */}
          {filteredQuestions.length === 0 ? (
            <DashboardCard className="p-12 text-center text-sm text-muted-foreground border-dashed">
              <FileCheck2 className="size-10 text-muted-foreground/40 mx-auto mb-2" />
              <p>{t("questions.noQuestionsFound")}</p>
            </DashboardCard>
          ) : (
            <div data-review-list className="space-y-4">
              {filteredQuestions.map((q: BackendStudentAttemptQuestion) => {
                const isCorrect = !isPendingReview && q.is_correct === true;
                const isIncorrect = !isPendingReview && q.is_correct === false;
                const isQuestionPending =
                  isPendingReview || q.is_correct === null || q.is_correct === undefined;
                const points = q.score || 5;
                const earnedPoints = q.awarded_score ?? (isCorrect ? points : 0);

                // Many questions are written in the title alone: that is then the question itself,
                // not a caption for an empty body.
                const titleText = getLocalizedString(q.title);
                const bodyText = getLocalizedString(q.body);
                const hasBody = /<img|!\[/i.test(bodyText) || !isBlankContent(bodyText);
                const questionTitle = hasBody ? titleText : "";
                const questionBody = hasBody ? bodyText : titleText;
                const questionExplanation = !isPendingReview
                  ? getLocalizedString(q.explanation)
                  : null;
                const modelAnswer = !isPendingReview ? getLocalizedString(q.model_answer) : null;

                const hasRevealedAnswers =
                  !isPendingReview &&
                  showCorrectAnswers &&
                  (q.options?.some(
                    (opt) => opt.is_correct !== null && opt.is_correct !== undefined,
                  ) ||
                    q.correct_answer !== null ||
                    Boolean(modelAnswer));

                return (
                  <DashboardCard
                    key={q.id}
                    id={reviewQuestionDomId(q.id)}
                    data-question-id={q.id}
                    className={`p-5 space-y-4 border transition-all duration-300 data-flash:ring-4 data-flash:ring-primary/35 max-sm:p-4 ${
                      !showCorrectAnswers
                        ? "border-border/60 bg-card hover:border-primary/40"
                        : isCorrect
                          ? "border-emerald-500/30 bg-card hover:border-emerald-500/50"
                          : isIncorrect
                            ? "border-rose-500/30 bg-card hover:border-rose-500/50"
                            : "border-amber-500/30 bg-card hover:border-amber-500/50"
                    }`}
                  >
                    {/* Question Header Bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/40 pb-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Indicator Badge: Correct / Incorrect / Neutral / Pending */}
                        <div
                          className={`size-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            !showCorrectAnswers
                              ? "bg-primary/10 text-primary"
                              : isCorrect
                                ? "bg-emerald-500/15 text-emerald-700"
                                : isIncorrect
                                  ? "bg-rose-500/15 text-rose-700"
                                  : "bg-amber-500/15 text-amber-700"
                          }`}
                        >
                          {!showCorrectAnswers ? (
                            <FileQuestion className="size-3.5" />
                          ) : isCorrect ? (
                            <Check className="size-3.5" />
                          ) : isIncorrect ? (
                            <X className="size-3.5" />
                          ) : (
                            <Clock className="size-3.5" />
                          )}
                        </div>

                        <span className="text-xs font-bold text-foreground">
                          {t("questions.questionNumber", { number: numberById.get(q.id) ?? 0 })}
                        </span>

                        {questionTitle && (
                          <bdi className="text-xs font-medium text-muted-foreground">
                            {questionTitle}
                          </bdi>
                        )}

                        <Badge variant="secondary" className="text-[10px]">
                          {q.type === "single_choice"
                            ? tDetails("questions.type.single")
                            : q.type === "multiple_choice"
                              ? tDetails("questions.type.mcq")
                              : q.type === "true_false"
                                ? tDetails("questions.type.true/false")
                                : tDetails("questions.type.text")}
                        </Badge>
                      </div>

                      {/* Earned Points Badge */}
                      <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                        {isUnansweredQuestion(q) && (
                          <span className="text-xs font-semibold text-muted-foreground">
                            {t("review.notAnswered")}
                          </span>
                        )}
                        <Badge
                          variant="outline"
                          className={`text-xs font-bold ${
                            !showCorrectAnswers
                              ? "bg-muted text-foreground border-border/60"
                              : isCorrect
                                ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/30"
                                : isIncorrect
                                  ? "bg-rose-500/10 text-rose-700 border-rose-500/30"
                                  : "bg-amber-500/10 text-amber-700 border-amber-500/30"
                          }`}
                        >
                          {!showCorrectAnswers || isQuestionPending
                            ? `${points} ${isAr ? "درجة" : "pts"}`
                            : t("questions.earnedPoints", {
                                earned: earnedPoints,
                                total: points,
                              })}
                        </Badge>
                      </div>
                    </div>

                    {/* Question Statement / Markdown Content */}
                    <div className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                      <MarkdownViewer content={questionBody} isRtl={isAr} />
                    </div>

                    {/* ── Question Answer Review Component ─────────────────────── */}
                    {/* Case 1: Multiple Choice Question */}
                    {(q.type === "multiple_choice" || q.type === "single_choice") &&
                      q.options &&
                      q.options.length > 0 && (
                        <div className="space-y-2 pt-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {q.options.map((opt, optIdx) => {
                              const letter = getOptionLetter(optIdx, locale);
                              const optText = getLocalizedString(opt.text);
                              const isStudentSelection = toOptionIdArray(
                                q.submitted_answer,
                              ).includes(Number(opt.id));
                              const isCorrectOpt = opt.is_correct === true;

                              let optionStyle = "bg-muted/30 border-border/50 text-foreground/80";

                              if (isStudentSelection) {
                                if (hasRevealedAnswers) {
                                  optionStyle = isCorrectOpt
                                    ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-800 font-semibold"
                                    : "bg-rose-500/15 border-rose-500/50 text-rose-800 font-semibold";
                                } else {
                                  optionStyle = isCorrect
                                    ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-800 font-semibold"
                                    : isIncorrect
                                      ? "bg-rose-500/15 border-rose-500/50 text-rose-800 font-semibold"
                                      : "bg-primary/10 border-primary/40 text-primary font-semibold";
                                }
                              } else if (hasRevealedAnswers && isCorrectOpt) {
                                optionStyle =
                                  "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 font-medium";
                              }

                              return (
                                <div
                                  key={opt.id}
                                  className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 transition-colors ${optionStyle}`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="size-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 bg-muted border border-border/80 text-foreground/80">
                                      {letter}
                                    </span>
                                    {isStudentSelection ? (
                                      isCorrect ? (
                                        <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                                      ) : isIncorrect ? (
                                        <XCircle className="size-4 text-rose-600 shrink-0" />
                                      ) : (
                                        <span className="size-3.5 rounded-full bg-primary/20 border border-primary shrink-0" />
                                      )
                                    ) : hasRevealedAnswers && isCorrectOpt ? (
                                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                                    ) : (
                                      <span className="size-3.5 rounded-full border border-muted-foreground/30 shrink-0" />
                                    )}
                                    <span dir="auto" className="leading-relaxed">
                                      {optText}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    {isStudentSelection && (
                                      <span
                                        className={`text-[10px] px-2 py-0.5 rounded-md font-bold max-lg:whitespace-nowrap ${
                                          isCorrect
                                            ? "bg-emerald-600 text-white"
                                            : isIncorrect
                                              ? "bg-rose-600 text-white"
                                              : "bg-primary text-white"
                                        }`}
                                      >
                                        {t("questions.studentSelected")}
                                      </span>
                                    )}
                                    {hasRevealedAnswers && isCorrectOpt && !isStudentSelection && (
                                      <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-emerald-600 text-white max-lg:whitespace-nowrap">
                                        {t("questions.correctChoice")}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                    {/* Case 2: True / False Question */}
                    {q.type === "true_false" && (
                      <div className="grid grid-cols-2 gap-3 pt-2 max-sm:grid-cols-1 max-sm:gap-2">
                        {[true, false].map((val) => {
                          const isCorrectVal =
                            q.correct_answer !== null && q.correct_answer !== undefined
                              ? Boolean(q.correct_answer) === val
                              : false;
                          const isStudentSelection =
                            q.submitted_answer !== null && q.submitted_answer !== undefined
                              ? Boolean(q.submitted_answer) === val
                              : false;
                          const label = val
                            ? t("questions.trueOption")
                            : t("questions.falseOption");

                          let cardStyle = "bg-muted/30 border-border/50 text-foreground/80";

                          if (isStudentSelection) {
                            if (hasRevealedAnswers) {
                              cardStyle = isCorrectVal
                                ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-800 font-semibold"
                                : "bg-rose-500/15 border-rose-500/50 text-rose-800 font-semibold";
                            } else {
                              cardStyle = isCorrect
                                ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-800 font-semibold"
                                : isIncorrect
                                  ? "bg-rose-500/15 border-rose-500/50 text-rose-800 font-semibold"
                                  : "bg-primary/10 border-primary/40 text-primary font-semibold";
                            }
                          } else if (hasRevealedAnswers && isCorrectVal) {
                            cardStyle =
                              "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 font-medium";
                          }

                          return (
                            <div
                              key={String(val)}
                              className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${cardStyle}`}
                            >
                              <div className="flex items-center gap-2">
                                {isStudentSelection ? (
                                  isCorrect ? (
                                    <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                                  ) : isIncorrect ? (
                                    <XCircle className="size-4 text-rose-600 shrink-0" />
                                  ) : (
                                    <span className="size-4 rounded-full bg-primary/20 border border-primary shrink-0" />
                                  )
                                ) : hasRevealedAnswers && isCorrectVal ? (
                                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                                ) : (
                                  <span className="size-4 rounded-full border border-muted-foreground/30 shrink-0" />
                                )}
                                <span className="font-bold">{label}</span>
                              </div>

                              <div>
                                {isStudentSelection && (
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded-md font-bold max-lg:whitespace-nowrap ${
                                      isCorrect
                                        ? "bg-emerald-600 text-white"
                                        : isIncorrect
                                          ? "bg-rose-600 text-white"
                                          : "bg-primary text-white"
                                    }`}
                                  >
                                    {t("questions.studentSelected")}
                                  </span>
                                )}
                                {hasRevealedAnswers && isCorrectVal && !isStudentSelection && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-emerald-600 text-white max-lg:whitespace-nowrap">
                                    {t("questions.correctChoice")}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Case 3: Essay / Written Question */}
                    {q.type === "essay" && (
                      <div className="space-y-3 pt-2 text-xs">
                        {/* Student Submitted Answer */}
                        <div
                          className={`p-3 rounded-xl border space-y-1 ${
                            !showCorrectAnswers
                              ? "bg-muted/30 border-border/60 text-foreground"
                              : isCorrect
                                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900"
                                : isIncorrect
                                  ? "bg-rose-500/10 border-rose-500/30 text-rose-900"
                                  : "bg-amber-500/10 border-amber-500/30 text-amber-900"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold flex items-center gap-1.5">
                              {!showCorrectAnswers ? (
                                <FileQuestion className="size-3.5 text-primary" />
                              ) : isCorrect ? (
                                <CheckCircle2 className="size-3.5 text-emerald-600" />
                              ) : isIncorrect ? (
                                <XCircle className="size-3.5 text-rose-600" />
                              ) : (
                                <Clock className="size-3.5 text-amber-600" />
                              )}
                              <span>{t("questions.yourAnswer")}</span>
                            </span>
                            <span className="text-[10px] font-bold uppercase">
                              {!showCorrectAnswers
                                ? isAr
                                  ? "تم الإرسال"
                                  : "Submitted"
                                : isQuestionPending
                                  ? t("statusPendingReview")
                                  : isCorrect
                                    ? t("statusPassed")
                                    : t("statusFailed")}
                            </span>
                          </div>
                          <p className="font-medium pt-0.5">
                            {typeof q.submitted_answer === "string" ? q.submitted_answer : "-"}
                          </p>
                        </div>

                        {/* Model Answer if provided by backend */}
                        {modelAnswer && (
                          <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20 text-emerald-900 space-y-1">
                            <span className="font-bold flex items-center gap-1.5 text-emerald-700">
                              <CheckCircle2 className="size-3.5" />
                              <span>{t("questions.modelAnswer")}</span>
                            </span>
                            <div className="font-medium pt-0.5">
                              <MarkdownViewer content={modelAnswer} isRtl={isAr} />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Explanation Card if Available */}
                    {questionExplanation && (
                      <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 text-xs text-foreground/90 space-y-1.5">
                        <span className="font-bold text-primary flex items-center gap-1.5">
                          <Sparkles className="size-3.5 shrink-0" />
                          <span>{t("questions.explanation")}</span>
                        </span>
                        <div className="text-xs text-muted-foreground leading-relaxed ps-5">
                          <MarkdownViewer content={questionExplanation} isRtl={isAr} />
                        </div>
                      </div>
                    )}
                  </DashboardCard>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Side: question map and exam details. Wide screens pin it beside the questions;
            below that the details follow the questions and the map opens from the toolbar. ── */}
        <ReviewSidePanel
          items={reviewItems}
          visibleItems={visibleItems}
          filter={filterType}
          onJump={jumpToQuestion}
          details={metadataRows}
          sections={sectionRows}
          action={
            canRetry ? (
              <Button
                onClick={handleRetakeExam}
                disabled={startAttemptMutation.isPending}
                className="h-10 w-full gap-2 rounded-xl text-sm font-bold"
              >
                {startAttemptMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <RotateCcw className="size-4 rtl:rotate-180" />
                )}
                {t("sidebar.retakeButton")}
              </Button>
            ) : undefined
          }
        />
        <div className="space-y-6 max-md:hidden max-lg:grid max-lg:items-start max-lg:gap-5 max-lg:space-y-0 sm:max-lg:grid-cols-2 lg:max-xl:grid lg:max-xl:grid-cols-2 lg:max-xl:items-start lg:max-xl:gap-6 lg:max-xl:space-y-0 sm:max-xl:[&>*:only-child]:col-span-2 xl:hidden">
          <DashboardCard className="p-6 space-y-4 max-sm:p-4">
            <h3 className="text-base font-bold text-foreground border-b border-border/60 pb-3 flex items-center gap-2">
              <FileCheck2 className="size-4 text-primary" />
              <span>{t("sidebar.metadataTitle")}</span>
            </h3>
            {metadataRows}
          </DashboardCard>
          {sectionRows && (
            <DashboardCard className="p-6 space-y-4 max-sm:p-4">
              <h3 className="text-base font-bold text-foreground border-b border-border/60 pb-3 flex items-center gap-2">
                <ListFilter className="size-4 text-primary" />
                <span>{t("sidebar.sectionsBreakdownTitle")}</span>
              </h3>
              {sectionRows}
            </DashboardCard>
          )}
        </div>
      </div>
    </div>
  );

  const retakeSheet = (
    <ConfirmSheet
      open={retakeAsk && canRetry}
      onOpenChange={setRetakeAsk}
      icon={<RotateCcw />}
      title={tDetailsPage("retakeSheet.title")}
      description={
        exam.duration_minutes
          ? tDetailsPage("retakeSheet.descTimed", {
              attempt: attemptsUsed + 1,
              max: maxAttempts,
              minutes: exam.duration_minutes,
            })
          : tDetailsPage("retakeSheet.desc", { attempt: attemptsUsed + 1, max: maxAttempts })
      }
      confirmLabel={tDetailsPage("retakeSheet.confirm")}
      cancelLabel={tDetailsPage("retakeSheet.cancel")}
      pending={startAttemptMutation.isPending}
      onConfirm={async () => {
        await handleStartExam();
        setRetakeAsk(false);
      }}
    />
  );

  const infoSheetView = (
    <BottomSheet
      open={infoSheet !== null}
      onOpenChange={(open) => !open && setInfoSheet(null)}
      title={
        infoSheet === "sections" ? t("sidebar.sectionsBreakdownTitle") : t("sidebar.metadataTitle")
      }
      closeLabel={t("review.close")}
    >
      <div className="pb-2">{infoSheet === "sections" ? sectionRows : metadataRows}</div>
    </BottomSheet>
  );

  if (mobileAnswers) {
    return (
      <>
        {reviewView}
        {infoSheetView}
      </>
    );
  }
  return (
    <>
      <StudentExamDetailsMobile
        exam={exam}
        onStartExam={handleRetakeExam}
        isStarting={startAttemptMutation.isPending}
        onViewAnswers={openMobileAnswers}
      />
      <div className="max-lg:hidden">{reviewView}</div>
      {retakeSheet}
    </>
  );
}
