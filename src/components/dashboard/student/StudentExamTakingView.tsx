"use client";

import { useHideSupportWhatsApp } from "@/lib/support-whatsapp-visibility";

import { Badge } from "@/components/ui/badge";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { MarkdownViewer } from "@/components/ui/markdown-viewer";
import { useRouter } from "@/i18n/routing";
import { toast } from "sonner";
import { useSaveExamAnswer } from "@/hooks/use-student-exams";
import { getOptionLetter } from "@/lib/utils";
import { isEmptyAnswer, toOptionIdArray } from "@/lib/question-types";
import { getServerOffsetMs, setServerTimeFromHeader } from "@/lib/server-time";
import type {
  BackendStudentAttemptQuestion,
  BackendStudentExamAttempt,
} from "@/types/api-contracts";
import {
  AlertTriangle,
  Check,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flag,
  ListFilter,
  Loader2,
  LogOut,
  Send,
  SkipForward,
  Timer,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { useHideMobileNav } from "@/lib/stores/mobile-nav-store";
import { DashboardCard } from "../overview/dashboard-card";
import { ExamIndexPanel, ExamQuestionStrip, type ExamIndexItem } from "./ExamQuestionIndex";

interface StudentExamTakingViewProps {
  attempt: BackendStudentExamAttempt;
  /**
   * Resolves true when the attempt is finished (submitted, or the server says it is no longer
   * in progress) and false when it failed and the student must stay on the exam.
   */
  onSubmitExam: (
    answers: Array<{ question_id: number; answer?: unknown }>,
  ) => void | boolean | Promise<boolean | void>;
  isSubmitting?: boolean;
}

export function StudentExamTakingView({
  attempt,
  onSubmitExam,
  isSubmitting = false,
}: StudentExamTakingViewProps) {
  // Hide the floating support WhatsApp bubble while an attempt is in progress.
  useHideSupportWhatsApp();
  // Live attempt: hide the student mobile bottom nav so it never covers the answer controls.
  useHideMobileNav();
  // Focus mode on phones/tablets: the app bar hides too (see globals.css) and the exam draws
  // its own compact top bar.
  React.useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-exam-focus", "");
    return () => root.removeAttribute("data-exam-focus");
  }, []);
  const router = useRouter();
  const locale = useLocale();
  const isAr = locale === "ar";

  const t = useTranslations("studentDashboard.examTakingPage");

  const questions = React.useMemo(() => attempt.questions || [], [attempt.questions]);
  const totalQuestionsCount = questions.length;

  const saveAnswerMutation = useSaveExamAnswer();
  const { mutateAsync: saveAnswerAsync } = saveAnswerMutation;

  // Active state
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<number, unknown>>(() => {
    const init: Record<number, unknown> = {};
    questions.forEach((q) => {
      if (q.submitted_answer !== undefined && q.submitted_answer !== null) {
        // multiple_choice answers are arrays of option ids; legacy attempts hold a single id.
        init[q.id] =
          q.type === "multiple_choice" ? toOptionIdArray(q.submitted_answer) : q.submitted_answer;
      }
    });
    return init;
  });

  const [flaggedIds, setFlaggedIds] = React.useState<number[]>(() => {
    return questions.filter((q) => q.is_flagged).map((q) => q.id);
  });

  const [isSubmitModalOpen, setIsSubmitModalOpen] = React.useState(false);
  const [isIndexOpen, setIsIndexOpen] = React.useState(false);
  const [isLeaveOpen, setIsLeaveOpen] = React.useState(false);

  // Submit failure state (student stays on the exam and can retry)
  const [submitFailed, setSubmitFailed] = React.useState(false);
  const [isAutoRetrying, setIsAutoRetrying] = React.useState(false);

  // Question ids whose latest answer/flag could not be saved to the server
  const unsavedIdsRef = React.useRef<Set<number>>(new Set());
  const [unsavedCount, setUnsavedCount] = React.useState(0);
  const flaggedRef = React.useRef<number[]>(flaggedIds);
  React.useEffect(() => {
    flaggedRef.current = flaggedIds;
  }, [flaggedIds]);

  // Timer: the deadline is fixed once from the server's expires_at, shifted by the measured
  // server/client clock offset, and the remaining time is recomputed from it on every tick so
  // a skewed device clock or a throttled background tab cannot make the countdown drift.
  const [deadlineMs] = React.useState<number>(() => {
    if (attempt.server_time) setServerTimeFromHeader(attempt.server_time);
    if (attempt.expires_at) {
      // Ensure UTC/ISO string parsing works consistently across browsers
      const expiresAtStr =
        attempt.expires_at.includes("T") || attempt.expires_at.endsWith("Z")
          ? attempt.expires_at
          : attempt.expires_at.replace(" ", "T") + "Z";
      const parsedTime = new Date(expiresAtStr).getTime();
      if (!isNaN(parsedTime)) return parsedTime - getServerOffsetMs();
    }
    return Date.now() + Math.max(60, (attempt.duration_minutes || 30) * 60) * 1000;
  });

  const [secondsRemaining, setSecondsRemaining] = React.useState<number>(() =>
    Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000)),
  );

  // Helper to construct submit payload ensuring every question is included
  const buildSubmitPayload = React.useCallback(
    (currentAnswers: Record<number, unknown>) => {
      return questions.map((q) => ({
        question_id: q.id,
        answer:
          currentAnswers[q.id] !== undefined && !isEmptyAnswer(currentAnswers[q.id])
            ? currentAnswers[q.id]
            : null,
      }));
    },
    [questions],
  );

  // True once an auto-submit sequence has started; it stays true after the retries are
  // exhausted so the countdown effect cannot loop, and the manual retry button takes over.
  const hasAutoSubmittedRef = React.useRef(false);
  const flushPendingWithinRef = React.useRef<(maxMs: number) => Promise<void>>(() =>
    Promise.resolve(),
  );
  const isMountedRef = React.useRef(true);
  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  const answersRef = React.useRef(answers);
  React.useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const runSubmit = React.useCallback(
    async (payload: Array<{ question_id: number; answer?: unknown }>) => {
      try {
        const result = await onSubmitExam(payload);
        return result !== false;
      } catch {
        return false;
      }
    },
    [onSubmitExam],
  );

  const onSubmitExamRef = React.useRef(runSubmit);
  React.useEffect(() => {
    onSubmitExamRef.current = runSubmit;
  }, [runSubmit]);

  const triggerAutoSubmit = React.useCallback(() => {
    if (hasAutoSubmittedRef.current) return;
    hasAutoSubmittedRef.current = true;
    setIsSubmitModalOpen(false);
    setIsAutoRetrying(true);
    void (async () => {
      const retryDelaysMs = [2000, 5000, 10000];
      await flushPendingWithinRef.current(3000);
      for (let attemptNo = 0; ; attemptNo++) {
        const ok = await onSubmitExamRef.current(buildSubmitPayload(answersRef.current));
        if (ok || !isMountedRef.current) return;
        setSubmitFailed(true);
        if (attemptNo >= retryDelaysMs.length) break;
        await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attemptNo]));
        if (!isMountedRef.current) return;
      }
      setIsAutoRetrying(false);
    })();
  }, [buildSubmitPayload]);

  // Countdown timer effect
  React.useEffect(() => {
    if (secondsRemaining <= 0) triggerAutoSubmit();
  }, [secondsRemaining, triggerAutoSubmit]);

  React.useEffect(() => {
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
      setSecondsRemaining(remaining);
      if (remaining <= 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [deadlineMs]);

  // Current Question
  const currentQ: BackendStudentAttemptQuestion | undefined =
    questions[currentIndex] || questions[0];

  const getLocalizedString = (field?: Record<string, string> | null) => {
    if (!field) return "";
    return field[locale] || field.ar || field.en || Object.values(field)[0] || "";
  };

  // Handlers
  const setUnsaved = (qId: number, unsaved: boolean) => {
    if (unsaved) unsavedIdsRef.current.add(qId);
    else unsavedIdsRef.current.delete(qId);
    setUnsavedCount(unsavedIdsRef.current.size);
  };

  // Autosave pipeline. Saves are serialised per question (so responses cannot arrive out of
  // order) and always send the latest local value; essay typing is debounced.
  const timersRef = React.useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const chainRef = React.useRef(new Map<number, Promise<void>>());
  const seqRef = React.useRef(new Map<number, number>());
  const inflightRef = React.useRef(0);
  const [isSaving, setIsSaving] = React.useState(false);
  const [hasSaved, setHasSaved] = React.useState(false);

  const scheduleSaveRef = React.useRef<(qId: number, delayMs: number) => void>(() => {});

  const saveNow = React.useCallback(
    (qId: number): Promise<void> => {
      const seq = (seqRef.current.get(qId) ?? 0) + 1;
      seqRef.current.set(qId, seq);
      inflightRef.current += 1;
      setIsSaving(true);
      const prev = chainRef.current.get(qId) ?? Promise.resolve();
      const run = prev
        .then(async () => {
          // A newer save for this question is queued behind us and will send the latest value
          if (seqRef.current.get(qId) !== seq) return;
          try {
            await saveAnswerAsync({
              attemptId: attempt.id,
              questionId: qId,
              payload: {
                answer: answersRef.current[qId] ?? null,
                is_flagged: flaggedRef.current.includes(qId),
              },
            });
            if (!isMountedRef.current) return;
            // Only clear the unsaved mark when no newer edit is waiting
            if (seqRef.current.get(qId) === seq) setUnsaved(qId, false);
            setHasSaved(true);
          } catch {
            if (!isMountedRef.current) return;
            const wasEmpty = unsavedIdsRef.current.size === 0;
            setUnsaved(qId, true);
            if (wasEmpty) toast.error(t("saveError.toast"), { id: "exam-answer-save-error" });
            // Retry later unless a newer edit or an auto-submit already took over
            if (seqRef.current.get(qId) === seq && !hasAutoSubmittedRef.current) {
              scheduleSaveRef.current(qId, 5000);
            }
          }
        })
        .finally(() => {
          inflightRef.current -= 1;
          if (isMountedRef.current && inflightRef.current === 0) setIsSaving(false);
        });
      chainRef.current.set(qId, run);
      return run;
    },
    [attempt.id, saveAnswerAsync, t],
  );

  const scheduleSave = React.useCallback(
    (qId: number, delayMs: number) => {
      const existing = timersRef.current.get(qId);
      if (existing) clearTimeout(existing);
      setIsSaving(true);
      timersRef.current.set(
        qId,
        setTimeout(() => {
          timersRef.current.delete(qId);
          void saveNow(qId);
        }, delayMs),
      );
    },
    [saveNow],
  );
  React.useEffect(() => {
    scheduleSaveRef.current = scheduleSave;
  }, [scheduleSave]);

  // Send every debounced/retry-pending save right now and resolve once all in-flight saves settle
  const flushPending = React.useCallback((): Promise<void> => {
    for (const [qId, timer] of Array.from(timersRef.current.entries())) {
      clearTimeout(timer);
      timersRef.current.delete(qId);
      void saveNow(qId);
    }
    return Promise.all(Array.from(chainRef.current.values())).then(() => undefined);
  }, [saveNow]);

  const flushPendingWithin = React.useCallback(
    (maxMs: number) =>
      Promise.race([flushPending(), new Promise<void>((resolve) => setTimeout(resolve, maxMs))]),
    [flushPending],
  );
  React.useEffect(() => {
    flushPendingWithinRef.current = flushPendingWithin;
  }, [flushPendingWithin]);

  // Flush when the student leaves the current question and when the view unmounts
  React.useEffect(() => {
    return () => {
      void flushPending();
    };
  }, [currentIndex, flushPending]);

  // Warn before closing the tab while answers are unsaved or still being saved
  React.useEffect(() => {
    if (unsavedCount === 0 && !isSaving) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [unsavedCount, isSaving]);

  // Handlers
  const handleSelectAnswer = (ans: unknown, debounce = false) => {
    if (!currentQ) return;
    answersRef.current = { ...answersRef.current, [currentQ.id]: ans };
    setAnswers((prev) => ({
      ...prev,
      [currentQ.id]: ans,
    }));

    // Autosave to backend (essay text is debounced, choices are saved immediately)
    if (debounce) {
      scheduleSave(currentQ.id, 800);
    } else {
      const pending = timersRef.current.get(currentQ.id);
      if (pending) {
        clearTimeout(pending);
        timersRef.current.delete(currentQ.id);
      }
      void saveNow(currentQ.id);
    }
  };

  const handleToggleFlag = (qId: number) => {
    const nextFlagged = flaggedIds.includes(qId)
      ? flaggedIds.filter((id) => id !== qId)
      : [...flaggedIds, qId];

    setFlaggedIds(nextFlagged);
    flaggedRef.current = nextFlagged;

    // Autosave flag state (also sends the latest pending answer text for this question)
    const pending = timersRef.current.get(qId);
    if (pending) {
      clearTimeout(pending);
      timersRef.current.delete(qId);
    }
    void saveNow(qId);
  };

  const handleNext = () => {
    if (currentIndex < totalQuestionsCount - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setIsSubmitModalOpen(true);
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleSkip = () => {
    if (currentIndex < totalQuestionsCount - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setIsSubmitModalOpen(true);
    }
  };

  const handleJumpToQuestion = (idx: number) => {
    if (idx >= 0 && idx < totalQuestionsCount) {
      setCurrentIndex(idx);
      setIsIndexOpen(false);
    }
  };

  // From the submit confirmation: back to the first question still without an answer.
  const handleGoToUnanswered = (idx: number) => {
    setIsSubmitModalOpen(false);
    handleJumpToQuestion(idx);
  };

  const handleOpenSubmit = () => {
    setIsIndexOpen(false);
    setIsSubmitModalOpen(true);
  };

  const handleConfirmSubmit = async () => {
    setIsSubmitModalOpen(false);
    setSubmitFailed(false);
    // Let pending autosaves land first (the payload below also carries every answer)
    await flushPendingWithin(10000);
    // The submit payload carries every answer, which also covers any unsaved autosaves
    const ok = await runSubmit(buildSubmitPayload(answersRef.current));
    if (!ok && isMountedRef.current) setSubmitFailed(true);
  };

  // Timer format (HH:MM:SS or MM:SS)
  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(mins)}:${pad(secs)}`;
  };

  const isBusy = isSubmitting || isAutoRetrying;
  const isLowTime = secondsRemaining <= 120; // less than 2 minutes
  const answeredQuestionsCount = Object.keys(answers).filter(
    (k) => !isEmptyAnswer(answers[Number(k)]),
  ).length;
  const unansweredCount = totalQuestionsCount - answeredQuestionsCount;
  const indexItems: ExamIndexItem[] = questions.map((q) => ({
    id: q.id,
    answered: !isEmptyAnswer(answers[q.id]),
    flagged: flaggedIds.includes(q.id),
  }));
  const unansweredNumbers = indexItems.flatMap((item, idx) => (item.answered ? [] : [idx + 1]));
  const flaggedCount = flaggedIds.length;
  const progressPercent =
    totalQuestionsCount > 0 ? Math.round((answeredQuestionsCount / totalQuestionsCount) * 100) : 0;

  if (!currentQ) return null;

  const currentAnswer = answers[currentQ.id];
  const isMultiSelect = currentQ.type === "multiple_choice";
  const selectedOptionIds = isMultiSelect ? toOptionIdArray(currentAnswer) : [];

  const handleToggleOption = (optionId: number) => {
    const next = selectedOptionIds.includes(optionId)
      ? selectedOptionIds.filter((id) => id !== optionId)
      : [...selectedOptionIds, optionId];
    // Empty selection = unanswered (the server stores null).
    handleSelectAnswer(next.length > 0 ? next : null);
  };
  const isFlagged = flaggedIds.includes(currentQ.id);
  const examTitle = getLocalizedString(attempt.exam?.title);
  const questionBody = getLocalizedString(currentQ.body) || getLocalizedString(currentQ.title);

  const getQuestionTypeLabel = (type: string) => {
    switch (type) {
      case "single_choice":
      case "single":
        return isAr ? "اختيار من متعدد (إجابة واحدة)" : "Multiple Choice (Single Answer)";
      case "multiple_choice":
      case "mcq":
        return isAr ? "اختيار من متعدد" : "Multiple Choice";
      case "true_false":
      case "true/false":
        return isAr ? "صح أم خطأ" : "True / False";
      case "essay":
      case "text":
        return isAr ? "سؤال مقالي" : "Essay / Text";
      default:
        return type;
    }
  };

  return (
    <div className="space-y-6 pb-12 w-full max-lg:space-y-4 max-lg:pb-28">
      {/* ── 1a. Phones/tablets: focus-mode top bar (the app bar is hidden) ── */}
      <div className="sticky top-0 z-30 -mx-4 -mt-4 border-b border-border/50 bg-background/95 px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-1 backdrop-blur-md sm:-mx-6 sm:-mt-8 sm:px-6 lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsLeaveOpen(true)}
            aria-label={t("leave.button")}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border/60 bg-card text-muted-foreground shadow-xs transition-colors hover:text-foreground"
          >
            <X className="size-4" />
          </button>
          <div className="min-w-0 flex-1">
            <h2 dir="auto" className="truncate text-sm font-bold text-foreground">
              {examTitle}
            </h2>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {t("timerBar.answeredCount", {
                answered: answeredQuestionsCount,
                total: totalQuestionsCount,
              })}
            </p>
          </div>
          <div
            role="timer"
            aria-label={t("timerBar.timeRemaining")}
            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 font-mono text-sm font-bold tabular-nums ${
              isLowTime
                ? "animate-pulse bg-rose-500/15 text-rose-700 dark:text-rose-300"
                : "bg-primary/10 text-primary"
            }`}
          >
            <Timer className="size-4" />
            <span dir="ltr">{formatTime(secondsRemaining)}</span>
          </div>
        </div>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <ExamQuestionStrip
          items={indexItems}
          currentIndex={currentIndex}
          onJump={handleJumpToQuestion}
          onOpenIndex={() => setIsIndexOpen(true)}
        />
      </div>

      {/* ── 1b. Desktop: sticky timer & progress bar ───────────────────────── */}
      <div className="sticky top-20 z-30 rounded-2xl border border-border/80 bg-card/95 backdrop-blur-md p-4 shadow-sm max-lg:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 max-sm:flex-row max-sm:items-center max-sm:gap-2">
          {/* Exam Title & Current Progress */}
          <div className="flex items-center gap-3 max-sm:min-w-0 max-sm:flex-1 max-sm:gap-2.5">
            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-sm shrink-0 max-lg:w-auto max-lg:min-w-10 max-lg:px-2 max-sm:text-xs">
              {currentIndex + 1} / {totalQuestionsCount}
            </div>
            <div className="max-sm:min-w-0">
              <h2
                dir="auto"
                className="text-sm font-bold text-foreground line-clamp-1 max-sm:text-[13px]"
              >
                {examTitle}
              </h2>
              <p className="text-xs text-muted-foreground max-sm:text-[11px]">
                {t("timerBar.answeredCount", {
                  answered: answeredQuestionsCount,
                  total: totalQuestionsCount,
                })}
              </p>
            </div>
          </div>

          {/* Center / Right: Time Countdown & Submit CTA */}
          <div className="flex items-center justify-between sm:justify-end gap-4 max-sm:shrink-0 max-sm:gap-2">
            {/* Countdown Badge */}
            <div
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl border text-sm font-mono font-bold shadow-2xs transition-colors max-sm:h-9 max-sm:gap-1.5 max-sm:px-2.5 max-sm:py-0 ${
                isLowTime
                  ? "bg-rose-500/15 border-rose-500/40 text-rose-700 animate-pulse"
                  : "bg-muted border-border/60 text-foreground"
              }`}
            >
              <Timer className={`size-4 ${isLowTime ? "text-rose-600" : "text-primary"}`} />
              <span dir="ltr">{formatTime(secondsRemaining)}</span>
            </div>

            <Button
              onClick={() => setIsSubmitModalOpen(true)}
              disabled={isBusy}
              size="sm"
              className="rounded-xl text-xs font-bold gap-1.5 h-9 bg-primary hover:bg-primary/90 text-white shadow-xs cursor-pointer max-sm:w-9 max-sm:px-0"
            >
              {isBusy ? (
                <Loader2 className="size-3.5 animate-spin max-sm:size-4" />
              ) : (
                <Send className="size-3.5 rtl:rotate-180 max-sm:size-4" />
              )}
              <span className="max-sm:sr-only">{t("timerBar.submitExam")}</span>
            </Button>
          </div>
        </div>

        {/* Global Progress Line */}
        <div className="mt-3 h-1.5 w-full rounded-full bg-muted overflow-hidden max-sm:mt-2.5 max-sm:h-1">
          <div
            className="h-full bg-primary transition-all duration-300 rounded-full"
            style={{
              width: `${Math.round(((currentIndex + 1) / totalQuestionsCount) * 100)}%`,
            }}
          />
        </div>
      </div>

      {/* Non-blocking status banners: unsaved autosaves and submit failures */}
      {unsavedCount > 0 && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300"
        >
          <AlertTriangle className="size-4 shrink-0" />
          <span>{t("saveError.banner", { count: unsavedCount })}</span>
        </div>
      )}
      {submitFailed && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-800 dark:text-rose-300"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            {isAutoRetrying ? t("submitError.autoRetrying") : t("submitError.message")}
          </span>
          <Button
            size="sm"
            onClick={handleConfirmSubmit}
            disabled={isBusy}
            className="rounded-xl text-xs font-bold cursor-pointer"
          >
            {isBusy ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {t("submitError.retry")}
          </Button>
        </div>
      )}

      {/* ── 2. Main 2-Column Grid (8 Cols Active Question / 4 Cols Navigator) ─ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ── Left (8 Cols): Current Active Question ──────────────────────── */}
        <div className="lg:col-span-8 space-y-4 lg:max-xl:col-span-7">
          <DashboardCard className="p-6 space-y-6 max-sm:p-4 max-sm:space-y-5">
            {/* Header: Question Number, Section, Points, Flag Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4 max-sm:gap-2.5 max-sm:pb-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-primary/10 text-primary">
                  {t("question.questionBadge", {
                    number: currentIndex + 1,
                    total: totalQuestionsCount,
                  })}
                </span>

                <Badge variant="secondary" className="text-[10px] max-sm:hidden">
                  {getQuestionTypeLabel(currentQ.type)}
                </Badge>
              </div>

              {/* Points & Flag Button */}
              <div className="flex items-center gap-2 ms-auto">
                <Badge
                  variant="outline"
                  className="text-xs font-bold text-primary border-primary/30"
                >
                  {t("question.points", { points: currentQ.score || 5 })}
                </Badge>

                <Button
                  type="button"
                  variant={isFlagged ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleToggleFlag(currentQ.id)}
                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer ${
                    isFlagged
                      ? "bg-amber-600 hover:bg-amber-700 text-white"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Flag className={`size-3.5 ${isFlagged ? "fill-current" : ""}`} />
                  <span>{isFlagged ? t("question.flagged") : t("question.flagQuestion")}</span>
                </Button>
              </div>
            </div>

            {/* Question Body / Statement (Supports Markdown and Math) */}
            <div className="space-y-3">
              <div className="text-sm sm:text-base text-foreground font-medium leading-relaxed">
                <MarkdownViewer content={questionBody} isRtl={isAr} />
              </div>
            </div>

            {/* ── Option Selectors ─────────────────────────────────────────── */}
            {/* 1. Choice options (single_choice: radio, one id; multiple_choice: checkboxes, array of ids) */}
            {(currentQ.type === "single_choice" || currentQ.type === "multiple_choice") &&
              currentQ.options &&
              currentQ.options.length > 0 && (
                <div className="space-y-3 pt-2">
                  <p className="text-xs font-semibold text-muted-foreground">
                    {isMultiSelect
                      ? t("question.typeMultiSelectPrompt")
                      : t("question.typeMcqPrompt")}
                  </p>
                  <div className="grid grid-cols-1 gap-2.5">
                    {currentQ.options.map((opt, optIdx) => {
                      const isSelected = isMultiSelect
                        ? selectedOptionIds.includes(opt.id)
                        : currentAnswer === opt.id || Number(currentAnswer) === opt.id;
                      const letter = getOptionLetter(optIdx, locale);
                      const optText = getLocalizedString(opt.text);

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role={isMultiSelect ? "checkbox" : "radio"}
                          aria-checked={isSelected}
                          onClick={() =>
                            isMultiSelect ? handleToggleOption(opt.id) : handleSelectAnswer(opt.id)
                          }
                          className={`w-full p-3.5 rounded-xl border text-start flex items-center justify-between gap-3 transition-all cursor-pointer max-sm:min-h-14 max-sm:p-3 max-sm:active:scale-[0.99] ${
                            isSelected
                              ? "bg-primary/10 border-primary shadow-xs text-foreground font-bold ring-2 ring-primary/20"
                              : "bg-muted/30 border-border/60 hover:bg-muted/60 text-foreground/90"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`size-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 transition-colors max-sm:size-8 max-sm:text-sm ${
                                isSelected
                                  ? "bg-primary text-white"
                                  : "bg-muted border border-border text-muted-foreground"
                              }`}
                            >
                              {letter}
                            </span>
                            <span className="text-xs sm:text-sm max-sm:text-sm max-sm:leading-relaxed">
                              {optText}
                            </span>
                          </div>

                          <div className="shrink-0">
                            <div
                              className={`size-4 ${isMultiSelect ? "rounded-[4px]" : "rounded-full"} border flex items-center justify-center transition-colors max-sm:size-5 ${
                                isSelected
                                  ? "border-primary bg-primary text-white"
                                  : "border-muted-foreground/30"
                              }`}
                            >
                              {isSelected &&
                                (isMultiSelect ? (
                                  <Check className="size-3 max-sm:size-3.5" strokeWidth={3} />
                                ) : (
                                  <div className="size-1.5 rounded-full bg-white max-sm:size-2" />
                                ))}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            {/* 2. True / False Options */}
            {currentQ.type === "true_false" && (
              <div className="space-y-3 pt-2">
                <p className="text-xs font-semibold text-muted-foreground">
                  {t("question.typeTrueFalsePrompt")}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-sm:grid-cols-2">
                  {[
                    { val: true, label: t("question.trueOption") },
                    { val: false, label: t("question.falseOption") },
                  ].map(({ val, label }) => {
                    const isSelected = currentAnswer === val || currentAnswer === String(val);
                    return (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() => handleSelectAnswer(val)}
                        className={`p-4 rounded-xl border text-center flex items-center justify-center gap-2 transition-all cursor-pointer max-sm:min-h-16 ${
                          isSelected
                            ? "bg-primary/10 border-primary text-primary font-bold ring-2 ring-primary/20 shadow-xs"
                            : "bg-muted/30 border-border/60 hover:bg-muted/60 text-foreground"
                        }`}
                      >
                        <div
                          className={`size-4 rounded-full border flex items-center justify-center ${
                            isSelected
                              ? "border-primary bg-primary text-white"
                              : "border-muted-foreground/30"
                          }`}
                        >
                          {isSelected && <div className="size-1.5 rounded-full bg-white" />}
                        </div>
                        <span className="text-sm font-bold">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. Text Input Answer (Essay) */}
            {currentQ.type === "essay" && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-muted-foreground">
                  {t("question.typeTextPrompt")}
                </p>
                <textarea
                  value={typeof currentAnswer === "string" ? currentAnswer : ""}
                  onChange={(e) => handleSelectAnswer(e.target.value, true)}
                  placeholder={t("question.textPlaceholder")}
                  rows={4}
                  className="w-full rounded-xl border border-input bg-background p-3 text-xs sm:text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary shadow-2xs resize-y max-sm:min-h-40 max-sm:text-sm max-sm:leading-relaxed"
                />
              </div>
            )}
            {/* Autosave state of this question */}
            {!isEmptyAnswer(currentAnswer) && unsavedCount === 0 && (isSaving || hasSaved) && (
              <p
                role="status"
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              >
                {isSaving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                )}
                {isSaving ? t("saveStatus.saving") : t("saveStatus.answerSaved")}
              </p>
            )}

            {/* ── Actions Footer Toolbar ───────────────────────────────────── */}
            {/* Phones/tablets: pinned to the bottom edge (the tab bar is hidden during an attempt). */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-border/60 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:mt-0 max-lg:flex-row max-lg:items-center max-lg:gap-2.5 max-lg:border-border/50 max-lg:bg-background/95 max-lg:px-4 max-lg:pt-2.5 max-lg:pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] max-lg:shadow-[0_-8px_24px_-18px_rgb(15_23_42/0.35)] max-lg:backdrop-blur-md min-[560px]:max-lg:px-[max(1.5rem,calc(50%-21rem))]">
              {/* Previous Button */}
              <Button
                type="button"
                variant="outline"
                onClick={handlePrevious}
                disabled={currentIndex === 0}
                aria-label={t("actions.previous")}
                className="rounded-xl text-xs font-semibold gap-1.5 h-9 cursor-pointer max-lg:size-12 max-lg:shrink-0 max-lg:rounded-2xl max-lg:px-0 min-[560px]:max-lg:w-auto min-[560px]:max-lg:px-5 min-[560px]:max-lg:text-sm"
              >
                <ArrowLeft className="size-3.5 rtl:rotate-180 max-lg:size-5" />
                <span className="max-lg:sr-only min-[560px]:max-lg:not-sr-only">
                  {t("actions.previous")}
                </span>
              </Button>

              <div className="flex items-center gap-2 max-lg:min-w-0 max-lg:flex-1 min-[560px]:max-lg:justify-end">
                {/* Skip Question Button (desktop; on phones "Next" moves on without an answer) */}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleSkip}
                  className="flex-1 sm:flex-none rounded-xl text-xs font-semibold gap-1.5 h-9 text-muted-foreground hover:text-foreground cursor-pointer max-lg:hidden"
                >
                  <SkipForward className="size-3.5 rtl:rotate-180" />
                  <span>{t("actions.skip")}</span>
                </Button>

                {/* Confirm & Next or Submit */}
                <Button
                  type="button"
                  onClick={handleNext}
                  className="flex-1 sm:flex-none rounded-xl text-xs font-bold gap-1.5 h-9 bg-primary hover:bg-primary/90 text-white shadow-xs cursor-pointer max-lg:h-12 max-lg:flex-1 max-lg:rounded-2xl max-lg:text-[15px] max-lg:shadow-md max-lg:shadow-primary/25 min-[560px]:max-lg:min-w-56 min-[560px]:max-lg:flex-none min-[560px]:max-lg:px-6"
                >
                  <span>
                    {currentIndex === totalQuestionsCount - 1
                      ? t("actions.finishAndReview")
                      : t("actions.next")}
                  </span>
                  <ArrowRight className="size-3.5 rtl:rotate-180 min-[560px]:max-lg:size-4" />
                </Button>
              </div>
            </div>
          </DashboardCard>
        </div>

        {/* ── Right (4 Cols): Question index (desktop sidebar; a bottom sheet on phones) ── */}
        <div className="lg:col-span-4 max-lg:hidden lg:max-xl:col-span-5">
          <DashboardCard className="p-5 space-y-4 sticky top-44">
            <div className="flex items-center gap-2">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ListFilter className="size-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-foreground">{t("sidebar.title")}</h3>
                <p className="text-xs text-muted-foreground">{t("sidebar.subtitle")}</p>
              </div>
            </div>
            <ExamIndexPanel
              items={indexItems}
              currentIndex={currentIndex}
              onJump={handleJumpToQuestion}
              onSubmit={handleOpenSubmit}
              isLowTime={isLowTime}
              isBusy={isBusy}
            />
          </DashboardCard>
        </div>
      </div>

      {/* Phones/tablets: the full index as a bottom sheet, opened from the number strip */}
      <BottomSheet
        open={isIndexOpen}
        onOpenChange={setIsIndexOpen}
        title={t("sidebar.title")}
        closeLabel={t("index.close")}
        className="lg:hidden"
      >
        <ExamIndexPanel
          items={indexItems}
          currentIndex={currentIndex}
          onJump={handleJumpToQuestion}
          onSubmit={handleOpenSubmit}
          isLowTime={isLowTime}
          isBusy={isBusy}
        />
      </BottomSheet>

      {/* ── 3. Submission confirmation ─────────────────────────────────────── */}
      <ConfirmSheet
        open={isSubmitModalOpen}
        onOpenChange={setIsSubmitModalOpen}
        icon={<Send className="rtl:rotate-180" />}
        title={t("submitDialog.title")}
        description={t("submitDialog.descriptionShort")}
        confirmLabel={t("submitDialog.confirmSubmit")}
        pendingLabel={t("submitDialog.submitting")}
        cancelLabel={t("submitDialog.cancel")}
        onConfirm={handleConfirmSubmit}
        pending={isBusy}
      >
        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-emerald-500/10 py-3">
            <div className="text-2xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
              {answeredQuestionsCount}
            </div>
            <div className="text-xs text-muted-foreground">{t("index.answered")}</div>
          </div>
          <div className="rounded-2xl bg-rose-500/10 py-3">
            <div className="text-2xl font-extrabold text-rose-600 tabular-nums dark:text-rose-400">
              {unansweredCount}
            </div>
            <div className="text-xs text-muted-foreground">{t("index.filterUnanswered")}</div>
          </div>
          <div className="rounded-2xl bg-amber-500/10 py-3">
            <div className="text-2xl font-extrabold text-amber-600 tabular-nums dark:text-amber-400">
              {flaggedCount}
            </div>
            <div className="text-xs text-muted-foreground">{t("index.flagged")}</div>
          </div>
        </div>
        {unansweredCount > 0 ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-rose-500/10 px-3.5 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
            <span className="flex min-w-0 items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>
                {t("submitDialog.unansweredShort", { count: unansweredCount })}{" "}
                <span className="tabular-nums">
                  ({unansweredNumbers.slice(0, 8).join(isAr ? "، " : ", ")}
                  {unansweredNumbers.length > 8 ? "…" : ""})
                </span>
              </span>
            </span>
            <button
              type="button"
              onClick={() => handleGoToUnanswered(unansweredNumbers[0] - 1)}
              disabled={isBusy}
              className="shrink-0 cursor-pointer font-bold underline underline-offset-4"
            >
              {t("submitDialog.goToUnanswered")}
            </button>
          </div>
        ) : (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3.5 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="size-4 shrink-0" />
            <span>{t("submitDialog.allAnswered")}</span>
          </p>
        )}
      </ConfirmSheet>

      {/* Leaving mid-attempt: the server keeps the clock running, so say so first */}
      <ConfirmSheet
        open={isLeaveOpen}
        onOpenChange={setIsLeaveOpen}
        tone="destructive"
        icon={<LogOut className="rtl:rotate-180" />}
        title={t("leave.title")}
        description={t("leave.description")}
        confirmLabel={t("leave.confirm")}
        cancelLabel={t("leave.cancel")}
        onConfirm={() => {
          setIsLeaveOpen(false);
          void flushPendingWithin(3000).then(() => router.push("/student-dashboard/exams"));
        }}
      />
    </div>
  );
}
