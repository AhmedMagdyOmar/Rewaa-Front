"use client";

import { useHideSupportWhatsApp } from "@/lib/support-whatsapp-visibility";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MarkdownViewer } from "@/components/ui/markdown-viewer";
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
  Send,
  SkipForward,
  Timer,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { useHideMobileNav } from "@/lib/stores/mobile-nav-store";
import { DashboardCard } from "../overview/dashboard-card";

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
    }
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
    <div className="space-y-6 pb-12 w-full max-lg:pb-24 max-sm:space-y-4">
      {/* ── 1. Sticky Top Timer & Progress Bar ─────────────────────────────── */}
      <div className="sticky top-20 z-30 rounded-2xl border border-border/80 bg-card/95 backdrop-blur-md p-4 shadow-sm max-lg:top-[calc(3.5rem+env(safe-area-inset-top))] max-sm:rounded-xl max-sm:p-3">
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
      {unsavedCount === 0 && (isSaving || hasSaved) && (
        <p role="status" className="text-xs text-muted-foreground">
          {isSaving ? t("saveStatus.saving") : t("saveStatus.saved")}
        </p>
      )}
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
        <div className="lg:col-span-8 space-y-4">
          <DashboardCard className="p-6 space-y-6 max-sm:p-4 max-sm:space-y-5">
            {/* Header: Question Number, Section, Points, Flag Toggle */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-4 max-sm:gap-2.5 max-sm:pb-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-primary/10 text-primary">
                  {t("question.questionBadge", {
                    number: currentIndex + 1,
                    total: totalQuestionsCount,
                  })}
                </span>

                <Badge variant="secondary" className="text-[10px]">
                  {getQuestionTypeLabel(currentQ.type)}
                </Badge>
              </div>

              {/* Points & Flag Button */}
              <div className="flex items-center gap-2 self-end sm:self-auto">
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
            {/* ── Actions Footer Toolbar ───────────────────────────────────── */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-border/60 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[calc(var(--mobile-bottom-nav-height,0px)+env(safe-area-inset-bottom,0px))] max-lg:z-40 max-lg:mt-0 max-lg:flex-row max-lg:items-center max-lg:gap-2 max-lg:bg-card/95 max-lg:px-4 max-lg:py-2.5 max-lg:shadow-[0_-8px_24px_-18px_rgb(15_23_42/0.35)] max-lg:backdrop-blur-md sm:max-lg:px-6">
              {/* Previous Button */}
              <Button
                type="button"
                variant="outline"
                onClick={handlePrevious}
                disabled={currentIndex === 0}
                className="rounded-xl text-xs font-semibold gap-1.5 h-9 cursor-pointer max-lg:h-11 max-sm:w-11 max-sm:shrink-0 max-sm:px-0"
              >
                <ArrowLeft className="size-3.5 rtl:rotate-180 max-sm:size-4" />
                <span className="max-sm:sr-only">{t("actions.previous")}</span>
              </Button>

              <div className="flex items-center gap-2 max-sm:min-w-0 max-sm:flex-1">
                {/* Skip Question Button */}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleSkip}
                  className="flex-1 sm:flex-none rounded-xl text-xs font-semibold gap-1.5 h-9 text-muted-foreground hover:text-foreground cursor-pointer max-lg:h-11 max-sm:flex-none max-sm:px-3"
                >
                  <SkipForward className="size-3.5 rtl:rotate-180" />
                  <span>{t("actions.skip")}</span>
                </Button>

                {/* Confirm & Next or Submit */}
                <Button
                  type="button"
                  onClick={handleNext}
                  className="flex-1 sm:flex-none rounded-xl text-xs font-bold gap-1.5 h-9 bg-primary hover:bg-primary/90 text-white shadow-xs cursor-pointer max-lg:h-11 max-lg:text-sm max-sm:min-w-0 sm:max-lg:min-w-44"
                >
                  <span>
                    {currentIndex === totalQuestionsCount - 1
                      ? t("actions.finishAndReview")
                      : t("actions.next")}
                  </span>
                  <ArrowRight className="size-3.5 rtl:rotate-180" />
                </Button>
              </div>
            </div>
          </DashboardCard>
        </div>

        {/* ── Right (4 Cols): Question Navigator Sidebar ───────────────────── */}
        <div className="lg:col-span-4 space-y-4">
          <DashboardCard className="p-5 space-y-4 sticky top-44 max-lg:static max-sm:p-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div>
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <ListFilter className="size-4 text-primary" />
                  <span>{t("sidebar.title")}</span>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">{t("sidebar.subtitle")}</p>
              </div>
              <Badge variant="outline" className="text-xs font-bold font-mono">
                {answeredQuestionsCount} / {totalQuestionsCount}
              </Badge>
            </div>

            {/* Questions Grid Navigator */}
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-2 max-sm:grid-cols-6 sm:max-lg:grid-cols-10">
              {questions.map((q, idx) => {
                const qId = q.id;
                const isCurrent = idx === currentIndex;
                const isAnswered = !isEmptyAnswer(answers[qId]);
                const isFlaggedQ = flaggedIds.includes(qId);

                let badgeStyle =
                  "bg-muted/40 border-border/60 text-muted-foreground hover:border-primary/50 hover:bg-muted";

                if (isCurrent) {
                  badgeStyle =
                    "bg-primary text-white font-black ring-2 ring-primary ring-offset-2 border-primary shadow-xs";
                } else if (isFlaggedQ) {
                  badgeStyle =
                    "bg-amber-500/20 border-amber-500 text-amber-700 font-bold hover:bg-amber-500/30";
                } else if (isAnswered) {
                  badgeStyle =
                    "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 font-bold hover:bg-emerald-500/25";
                }

                return (
                  <button
                    key={qId}
                    type="button"
                    onClick={() => handleJumpToQuestion(idx)}
                    className={`h-10 rounded-xl border text-xs flex flex-col items-center justify-center transition-all cursor-pointer relative ${badgeStyle}`}
                  >
                    <span>{idx + 1}</span>
                    {isFlaggedQ && !isCurrent && (
                      <span className="size-1.5 rounded-full bg-amber-600 absolute top-1.5 inset-e-1.5" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="space-y-2 pt-3 border-t border-border/40 text-[11px] text-muted-foreground max-lg:grid max-lg:grid-cols-2 max-lg:gap-x-3 max-lg:gap-y-2 max-lg:space-y-0 sm:max-lg:grid-cols-4">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-emerald-500 shrink-0" />
                <span>{t("sidebar.legend.answered")}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-muted border border-border shrink-0" />
                <span>{t("sidebar.legend.unanswered")}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-amber-500 shrink-0" />
                <span>{t("sidebar.legend.flagged")}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-primary shrink-0" />
                <span>{t("sidebar.legend.current")}</span>
              </div>
            </div>
          </DashboardCard>
        </div>
      </div>

      {/* ── 3. Submission Confirmation Dialog ──────────────────────────────── */}
      <Dialog open={isSubmitModalOpen} onOpenChange={setIsSubmitModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
              <AlertTriangle className="size-5 text-amber-600 shrink-0" />
              <span>{t("submitDialog.title")}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {t("submitDialog.description")}
            </DialogDescription>
          </DialogHeader>

          <div className="p-4 rounded-xl border border-border/60 bg-muted/20 space-y-3 text-xs">
            <div className="flex justify-between items-center py-1 border-b border-border/40">
              <span className="text-muted-foreground">{t("intro.totalQuestions")}:</span>
              <span className="font-bold text-foreground">{totalQuestionsCount}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-border/40">
              <span className="text-muted-foreground">{t("sidebar.legend.answered")}:</span>
              <span className="font-bold text-emerald-600">{answeredQuestionsCount}</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-muted-foreground">{t("sidebar.legend.unanswered")}:</span>
              <span className="font-bold text-rose-600">{unansweredCount}</span>
            </div>

            {unansweredCount > 0 ? (
              <p className="text-xs font-semibold text-rose-600 bg-rose-500/10 p-2.5 rounded-lg">
                {t("submitDialog.warningUnanswered", { count: unansweredCount })}
              </p>
            ) : (
              <p className="text-xs font-semibold text-emerald-600 bg-emerald-500/10 p-2.5 rounded-lg flex items-center gap-1.5">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>{t("submitDialog.allAnswered")}</span>
              </p>
            )}
          </div>

          <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsSubmitModalOpen(false)}
              disabled={isBusy}
              className="rounded-xl text-xs font-semibold max-sm:h-11 max-sm:text-sm"
            >
              {t("submitDialog.cancel")}
            </Button>
            <Button
              type="button"
              onClick={handleConfirmSubmit}
              disabled={isBusy}
              className="rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-white gap-1.5 shadow-xs max-sm:h-11 max-sm:text-sm"
            >
              {isBusy ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Send className="size-3.5 rtl:rotate-180" />
              )}
              <span>{isBusy ? t("submitDialog.submitting") : t("submitDialog.confirmSubmit")}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
