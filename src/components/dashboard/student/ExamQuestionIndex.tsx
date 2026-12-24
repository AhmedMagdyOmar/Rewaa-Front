"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CheckCircle2, Clock, LayoutGrid, Loader2, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

export interface ExamIndexItem {
  id: number;
  answered: boolean;
  flagged: boolean;
}

type IndexFilter = "all" | "unanswered" | "flagged";

/** Shared look of a question-number cell: current, answered or not yet answered. */
function cellClass(isCurrent: boolean, answered: boolean) {
  if (isCurrent) {
    return "border-primary bg-primary text-primary-foreground font-bold shadow-md shadow-primary/30 ring-2 ring-primary/25 ring-offset-2 ring-offset-background";
  }
  if (answered) {
    return "border-primary/30 bg-primary/10 text-primary font-bold hover:bg-primary/15";
  }
  return "border-border bg-card text-foreground/80 hover:border-primary/40";
}

function FlagDot({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute size-2 rounded-full bg-amber-500 ring-2 ring-background",
        "-top-0.5 -end-0.5",
        className,
      )}
    />
  );
}

/**
 * Horizontal, swipeable strip of question numbers shown under the exam's top bar on phones and
 * tablets, plus the button that opens the full index. Keeps the current question in view.
 */
export function ExamQuestionStrip({
  items,
  currentIndex,
  onJump,
  onOpenIndex,
}: {
  items: ExamIndexItem[];
  currentIndex: number;
  onJump: (index: number) => void;
  onOpenIndex: () => void;
}) {
  const t = useTranslations("studentDashboard.examTakingPage");
  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const list = listRef.current;
    const cell = list?.querySelector<HTMLElement>(`[data-index="${currentIndex}"]`);
    if (!list || !cell) return;
    // Centre the cell inside the strip only; scrollIntoView would also move the page.
    const listBox = list.getBoundingClientRect();
    const cellBox = cell.getBoundingClientRect();
    const delta = cellBox.left + cellBox.width / 2 - (listBox.left + listBox.width / 2);
    list.scrollBy({ left: delta, behavior: "smooth" });
  }, [currentIndex]);

  return (
    <div className="flex items-center gap-2">
      <div
        ref={listRef}
        className="-my-1 [scrollbar-width:none] flex min-w-0 flex-1 snap-x gap-2 overflow-x-auto py-2 ps-1 pe-1"
      >
        {items.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            data-index={idx}
            aria-label={t("question.questionBadge", { number: idx + 1, total: items.length })}
            aria-current={idx === currentIndex ? "step" : undefined}
            onClick={() => onJump(idx)}
            className={cn(
              "relative flex size-9 shrink-0 cursor-pointer snap-center items-center justify-center rounded-xl border text-[13px] tabular-nums transition-colors",
              cellClass(idx === currentIndex, item.answered),
            )}
          >
            {idx + 1}
            {item.flagged && <FlagDot />}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onOpenIndex}
        className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/10 px-3 text-xs font-bold text-primary transition-colors hover:bg-primary/15"
      >
        <LayoutGrid className="size-4" />
        {t("index.open")}
      </button>
    </div>
  );
}

/** Progress ring with the share of answered questions in the middle. */
function ProgressRing({ percent, label }: { percent: number; label: string }) {
  const r = 31;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[74px] shrink-0">
      <svg viewBox="0 0 74 74" className="size-full -rotate-90">
        <circle cx="37" cy="37" r={r} fill="none" strokeWidth="8" className="stroke-muted" />
        <circle
          cx="37"
          cy="37"
          r={r}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          className="stroke-primary transition-[stroke-dasharray] duration-500"
          strokeDasharray={`${(percent / 100) * c} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="text-base font-extrabold text-foreground tabular-nums">{percent}%</span>
        <span className="mt-0.5 text-[10px] text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}

/**
 * The full question index: progress summary, a quick filter (all / unanswered / flagged),
 * large tap-friendly number cells, a legend and the way to review and submit. Used in the
 * desktop sidebar and inside the bottom sheet on phones and tablets.
 */
export function ExamIndexPanel({
  items,
  currentIndex,
  onJump,
  onSubmit,
  isLowTime,
  isBusy,
}: {
  items: ExamIndexItem[];
  currentIndex: number;
  onJump: (index: number) => void;
  onSubmit: () => void;
  isLowTime: boolean;
  isBusy: boolean;
}) {
  const t = useTranslations("studentDashboard.examTakingPage");
  const [filter, setFilter] = React.useState<IndexFilter>("all");

  const total = items.length;
  const answered = items.filter((i) => i.answered).length;
  const flagged = items.filter((i) => i.flagged).length;
  const remaining = total - answered;
  const percent = total > 0 ? Math.round((answered / total) * 100) : 0;
  const firstUnanswered = items.findIndex((i) => !i.answered);

  const matches = (item: ExamIndexItem) =>
    filter === "all" || (filter === "unanswered" ? !item.answered : item.flagged);
  const matchCount = items.filter(matches).length;

  const filters: Array<{ key: IndexFilter; label: string; count: number }> = [
    { key: "all", label: t("index.filterAll"), count: total },
    { key: "unanswered", label: t("index.filterUnanswered"), count: remaining },
    { key: "flagged", label: t("index.filterFlagged"), count: flagged },
  ];

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-3.5 lg:max-xl:flex-col lg:max-xl:gap-3">
        <ProgressRing percent={percent} label={t("index.done")} />
        <div className="grid flex-1 grid-cols-3 gap-2 text-center lg:max-xl:w-full">
          <div className="rounded-xl bg-primary/10 px-1 py-2 text-primary">
            <div className="text-lg leading-tight font-extrabold tabular-nums">{answered}</div>
            <div className="text-[11px] font-medium">{t("index.answered")}</div>
          </div>
          <div className="rounded-xl bg-muted px-1 py-2 text-muted-foreground">
            <div className="text-lg leading-tight font-extrabold text-foreground tabular-nums">
              {remaining}
            </div>
            <div className="text-[11px] font-medium">{t("index.remaining")}</div>
          </div>
          <div className="rounded-xl bg-amber-500/10 px-1 py-2 text-amber-700 dark:text-amber-400">
            <div className="text-lg leading-tight font-extrabold tabular-nums">{flagged}</div>
            <div className="text-[11px] font-medium">{t("index.flagged")}</div>
          </div>
        </div>
      </div>

      {/* Quick filter */}
      <div role="tablist" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors lg:max-xl:gap-1 lg:max-xl:whitespace-nowrap lg:max-xl:text-[11px]",
              filter === f.key
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {f.label}
            <span
              className={cn(
                "rounded-md px-1.5 text-[11px] tabular-nums",
                filter === f.key ? "bg-primary/10 text-primary" : "bg-background/60",
              )}
            >
              {f.count}
            </span>
          </button>
        ))}
      </div>

      {/* Number grid */}
      {matchCount === 0 ? (
        <p className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-border/70 px-4 py-6 text-center text-sm text-muted-foreground">
          {filter === "unanswered" && <CheckCircle2 className="size-4 text-emerald-600" />}
          {filter === "unanswered" ? t("index.noneUnanswered") : t("index.noneFlagged")}
        </p>
      ) : (
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-6">
          {items.map((item, idx) => {
            const dimmed = !matches(item);
            return (
              <button
                key={item.id}
                type="button"
                aria-label={t("question.questionBadge", { number: idx + 1, total })}
                aria-current={idx === currentIndex ? "step" : undefined}
                onClick={() => onJump(idx)}
                className={cn(
                  "relative flex h-11 cursor-pointer items-center justify-center rounded-xl border text-sm tabular-nums transition-[opacity,colors] lg:h-10",
                  cellClass(idx === currentIndex, item.answered),
                  dimmed && "opacity-25",
                )}
              >
                {idx + 1}
                {item.flagged && <FlagDot />}
              </button>
            );
          })}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-[4px] border border-primary/40 bg-primary/15" />
          {t("index.answered")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-[4px] bg-primary" />
          {t("index.current")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-[4px] border border-border bg-card" />
          {t("index.filterUnanswered")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-amber-500" />
          {t("index.flagged")}
        </span>
      </div>

      {/* Running out of time with questions left: point straight at them */}
      {isLowTime && remaining > 0 && (
        <div className="flex items-start gap-2 rounded-xl bg-rose-500/10 px-3.5 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
          <Clock className="mt-0.5 size-4 shrink-0" />
          <span>{t("index.lowTime", { count: remaining })}</span>
        </div>
      )}

      <div className="space-y-2">
        {firstUnanswered >= 0 && (isLowTime || filter === "unanswered") && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onJump(firstUnanswered)}
            className="h-11 w-full rounded-xl text-sm font-bold"
          >
            {t("index.goToFirstUnanswered", { number: firstUnanswered + 1 })}
          </Button>
        )}
        <Button
          type="button"
          onClick={onSubmit}
          disabled={isBusy}
          className="h-12 w-full gap-2 rounded-xl text-sm font-bold shadow-md shadow-primary/25 lg:h-11"
        >
          {isBusy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Send className="size-4 rtl:rotate-180" />
          )}
          {t("index.reviewAndSubmit")}
        </Button>
      </div>
    </div>
  );
}
