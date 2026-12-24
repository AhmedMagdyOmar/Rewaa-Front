"use client";

import { BottomSheet } from "@/components/ui/bottom-sheet";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronUp, LayoutGrid, X } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

export type ReviewState = "correct" | "wrong" | "unanswered" | "pending" | "neutral";
export type ReviewFilter = "all" | "correct" | "incorrect" | "unanswered";

export interface ReviewItem {
  id: number;
  /** The question's place in the exam; stays the same whatever the filter shows. */
  number: number;
  state: ReviewState;
}

export const reviewQuestionDomId = (id: number) => `review-question-${id}`;

export function matchesReviewFilter(state: ReviewState, filter: ReviewFilter) {
  if (filter === "correct") return state === "correct";
  // A question left empty is marked wrong as well; "unanswered" narrows the wrong ones down.
  if (filter === "incorrect") return state === "wrong" || state === "unanswered";
  if (filter === "unanswered") return state === "unanswered";
  return true;
}

/** Everything pinned over the questions: the app's top bar and the review toolbar under it. */
function pinnedHeight() {
  const toolbar = document.querySelector<HTMLElement>("[data-review-toolbar]");
  if (!toolbar) return 0;
  return (parseFloat(getComputedStyle(toolbar).top) || 0) + toolbar.offsetHeight;
}

/** Scrolls to a question, just under the pinned bars, and marks it for a moment. */
export function scrollToReviewQuestion(id: number) {
  const card = document.getElementById(reviewQuestionDomId(id));
  if (!card) return;
  const top = card.getBoundingClientRect().top + window.scrollY - pinnedHeight();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
  card.dataset.flash = "true";
  window.setTimeout(() => delete card.dataset.flash, 1600);
}

/** After filtering: back to where the list starts, if the page is already past it. */
export function scrollToFirstReviewQuestion() {
  const list = document.querySelector<HTMLElement>("[data-review-list]");
  if (!list) return;
  const top = list.getBoundingClientRect().top + window.scrollY - pinnedHeight();
  if (window.scrollY > top) window.scrollTo({ top });
}

/**
 * The question being read: the first one showing under the pinned bars. Kept inside the small
 * components that need it, so scrolling never re-renders the (possibly 100+) question cards.
 */
function useCurrentQuestion(items: ReviewItem[]) {
  const [currentId, setCurrentId] = React.useState<number | null>(items[0]?.id ?? null);
  const key = items.map((item) => item.id).join(",");

  React.useEffect(() => {
    const ids = key ? key.split(",").map(Number) : [];
    const showing = new Set<number>();
    const update = () => {
      const shown = ids.filter((id) => showing.has(id));
      if (shown.length === 0) return;
      // The last cards are too short to reach the top, so the end of the page means the last one.
      const atEnd =
        window.scrollY > 0 &&
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      setCurrentId(shown[atEnd ? shown.length - 1 : 0]);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = Number((entry.target as HTMLElement).dataset.questionId);
          if (entry.isIntersecting) showing.add(id);
          else showing.delete(id);
        }
        update();
      },
      { rootMargin: `-${Math.round(pinnedHeight()) + 24}px 0px -35% 0px` },
    );
    for (const id of ids) {
      const card = document.getElementById(reviewQuestionDomId(id));
      if (card) observer.observe(card);
    }
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, [key]);

  return items.find((item) => item.id === currentId) ?? items[0] ?? null;
}

/** True once the element's top edge has gone under the app's top bar. */
function useStuck(ref: React.RefObject<HTMLElement | null>) {
  const [stuck, setStuck] = React.useState(false);
  React.useEffect(() => {
    const marker = ref.current;
    if (!marker) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < 100),
      { rootMargin: "-76px 0px 0px 0px" },
    );
    observer.observe(marker);
    return () => observer.disconnect();
  }, [ref]);
  return stuck;
}

const cellTone: Record<ReviewState, string> = {
  correct:
    "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300",
  wrong: "border-rose-500/35 bg-rose-500/12 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300",
  unanswered:
    "border-dashed border-muted-foreground/45 bg-transparent text-muted-foreground hover:bg-muted",
  pending:
    "border-amber-500/35 bg-amber-500/12 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300",
  neutral: "border-primary/25 bg-primary/10 text-primary hover:bg-primary/15",
};

const legendTone: Record<ReviewState, string> = {
  correct: "border-emerald-500/50 bg-emerald-500/30",
  wrong: "border-rose-500/50 bg-rose-500/30",
  unanswered: "border-dashed border-muted-foreground/60",
  pending: "border-amber-500/50 bg-amber-500/30",
  neutral: "border-primary/40 bg-primary/20",
};

/** Every question as a numbered, coloured cell; the one being read is ringed and kept in view. */
export function ReviewQuestionMap({
  items,
  visibleItems,
  filter,
  onJump,
  className,
}: {
  items: ReviewItem[];
  visibleItems: ReviewItem[];
  filter: ReviewFilter;
  onJump: (id: number) => void;
  className?: string;
}) {
  const t = useTranslations("studentDashboard.examResultPage.review");
  const current = useCurrentQuestion(visibleItems);
  const gridRef = React.useRef<HTMLDivElement>(null);
  const currentId = current?.id;

  React.useEffect(() => {
    const grid = gridRef.current;
    const cell = grid?.querySelector<HTMLElement>(`[data-cell="${currentId}"]`);
    if (!grid || !cell) return;
    // Scroll the map only; scrollIntoView would move the page too.
    const box = grid.getBoundingClientRect();
    const at = cell.getBoundingClientRect();
    if (at.top < box.top + 8 || at.bottom > box.bottom - 8) {
      grid.scrollBy({ top: at.top - box.top - box.height / 2 + at.height / 2, behavior: "smooth" });
    }
  }, [currentId]);

  const states = (["correct", "wrong", "unanswered", "pending"] as const).filter((state) =>
    items.some((item) => item.state === state),
  );

  return (
    <>
      <div
        ref={gridRef}
        className={cn(
          "grid min-h-0 auto-rows-max grid-cols-[repeat(auto-fill,minmax(2.375rem,1fr))] content-start gap-1.5 overflow-y-auto overscroll-contain p-1",
          className,
        )}
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            data-cell={item.id}
            onClick={() => onJump(item.id)}
            aria-label={t("cell", { number: item.number, state: t(`state.${item.state}`) })}
            aria-current={item.id === currentId ? "true" : undefined}
            className={cn(
              "flex h-9 cursor-pointer items-center justify-center rounded-lg border text-xs font-bold tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none",
              cellTone[item.state],
              !matchesReviewFilter(item.state, filter) && "opacity-30",
              item.id === currentId && "opacity-100 ring-2 ring-primary",
            )}
          >
            {item.number}
          </button>
        ))}
      </div>
      {states.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
          {states.map((state) => (
            <span key={state} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-[3px] border", legendTone[state])} />
              {t(`state.${state}`)}
            </span>
          ))}
        </div>
      )}
    </>
  );
}

/**
 * Bar over the questions that stays pinned under the app's top bar: where you are and your score,
 * the filters, a way from one mistake to the next and (without the side panel) the question map.
 */
export function ReviewToolbar({
  items,
  visibleItems,
  filter,
  onFilterChange,
  canFilter,
  scoreLine,
  onJump,
}: {
  items: ReviewItem[];
  visibleItems: ReviewItem[];
  filter: ReviewFilter;
  onFilterChange: (filter: ReviewFilter) => void;
  /** False while answers are hidden or still being graded. */
  canFilter: boolean;
  scoreLine: string | null;
  onJump: (id: number) => void;
}) {
  const t = useTranslations("studentDashboard.examResultPage.review");
  const tPage = useTranslations("studentDashboard.examResultPage");
  const markerRef = React.useRef<HTMLDivElement>(null);
  const stuck = useStuck(markerRef);
  const current = useCurrentQuestion(visibleItems);
  const [mapOpen, setMapOpen] = React.useState(false);

  const isMistake = (item: ReviewItem) => matchesReviewFilter(item.state, "incorrect");
  const mistakes = items.filter(isMistake);
  const at = current?.number ?? 0;
  // At the top nothing is being read yet, so "next" is the first mistake, not the second.
  const nextMistake = mistakes.find((item) => (stuck ? item.number > at : true));
  const prevMistake = stuck ? mistakes.filter((item) => item.number < at).pop() : undefined;

  const count = (key: ReviewFilter) =>
    items.filter((item) => matchesReviewFilter(item.state, key)).length;
  const filters = (
    [
      { key: "all", active: "bg-primary text-white" },
      { key: "correct", active: "bg-emerald-600 text-white" },
      { key: "incorrect", active: "bg-rose-600 text-white" },
      { key: "unanswered", active: "bg-foreground text-background" },
    ] as const
  )
    .map((f) => ({ ...f, count: count(f.key) }))
    .filter((f) => f.key !== "unanswered" || f.count > 0);

  // Which mistake is being read; before the list starts only the total is shown.
  const mistakesPassed = stuck ? mistakes.filter((item) => item.number <= at).length : 0;

  const stepClass =
    "flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-rose-700 transition-colors hover:bg-rose-600 hover:text-white disabled:pointer-events-none disabled:opacity-35 dark:text-rose-300 dark:hover:text-white";

  return (
    <>
      <div ref={markerRef} aria-hidden className="h-px" />
      <div
        data-review-toolbar
        className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 -mx-2 -mt-px bg-background px-2 py-3 sm:top-[calc(4rem+env(safe-area-inset-top))] lg:top-18"
      >
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl border border-border/60 bg-card transition-shadow duration-200",
            stuck ? "shadow-lg shadow-black/8 dark:shadow-black/40" : "shadow-xs",
          )}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 p-3 lg:px-4">
            <div className="min-w-0 flex-1 basis-32 xl:max-[85rem]:basis-24">
              <p className="truncate text-sm font-bold text-foreground">
                {stuck && current
                  ? t("position", { number: current.number, total: items.length })
                  : tPage("questions.title")}
              </p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {stuck && scoreLine ? scoreLine : tPage("questions.subtitle")}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2 lg:order-last">
              {canFilter && mistakes.length > 0 && (
                <div className="flex h-9 items-center gap-1 rounded-xl border border-rose-500/25 bg-rose-500/8 px-[3px]">
                  <button
                    type="button"
                    disabled={!prevMistake}
                    onClick={() => prevMistake && onJump(prevMistake.id)}
                    aria-label={t("prevMistake")}
                    title={t("prevMistake")}
                    className={stepClass}
                  >
                    <ChevronUp className="size-4" strokeWidth={2.5} />
                  </button>
                  <span
                    title={t("mistakes")}
                    className="flex items-center gap-1 text-xs font-bold text-rose-700 dark:text-rose-300"
                  >
                    <X aria-hidden className="size-3.5 xl:max-[85rem]:hidden" strokeWidth={2.75} />
                    <span className="sr-only">{t("mistakes")}</span>
                    <bdi dir="ltr" className="tabular-nums">
                      {mistakesPassed > 0
                        ? `${mistakesPassed}/${mistakes.length}`
                        : mistakes.length}
                    </bdi>
                  </span>
                  <button
                    type="button"
                    disabled={!nextMistake}
                    onClick={() => nextMistake && onJump(nextMistake.id)}
                    aria-label={t("nextMistake")}
                    title={t("nextMistake")}
                    className={stepClass}
                  >
                    <ChevronDown className="size-4" strokeWidth={2.5} />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                aria-label={t("map")}
                title={t("map")}
                className="flex size-9 cursor-pointer items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary transition-colors hover:bg-primary/15 xl:hidden"
              >
                <LayoutGrid className="size-4" />
              </button>
            </div>

            {canFilter && (
              <div
                role="group"
                aria-label={t("filterLabel")}
                className="flex items-center gap-0.5 rounded-xl bg-muted p-1 max-lg:order-last max-lg:w-full"
              >
                {filters.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={filter === f.key}
                    onClick={() => onFilterChange(f.key)}
                    className={cn(
                      "flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap transition-colors xl:max-[85rem]:px-1.5 max-lg:h-8 max-lg:flex-1 max-sm:gap-1 max-sm:px-1",
                      filter === f.key
                        ? cn(f.active, "shadow-xs")
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {t(`filter.${f.key}`)}
                    <span className="tabular-nums opacity-75">{f.count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* How far along the exam the reader is. */}
          <span
            aria-hidden
            className={cn(
              "absolute inset-x-4 bottom-0 h-0.5 origin-left rounded-full bg-primary transition-[transform,opacity] duration-300 rtl:origin-right",
              !stuck && "opacity-0",
            )}
            style={{ transform: `scaleX(${items.length ? at / items.length : 0})` }}
          />
        </div>
      </div>

      <BottomSheet
        open={mapOpen}
        onOpenChange={setMapOpen}
        title={t("map")}
        description={scoreLine}
        closeLabel={t("close")}
      >
        <div className="space-y-4 pb-2">
          <ReviewQuestionMap
            items={items}
            visibleItems={visibleItems}
            filter={filter}
            onJump={(id) => {
              setMapOpen(false);
              // After the sheet has given the page its scrolling back.
              window.setTimeout(() => onJump(id), 220);
            }}
          />
        </div>
      </BottomSheet>
    </>
  );
}

/**
 * Side panel of the review on wide screens. It stays in place while the questions scroll and is
 * never taller than the screen: the question map scrolls inside it, the sections and the exam's
 * details are a tab away and the main action sits at its foot.
 */
export function ReviewSidePanel({
  items,
  visibleItems,
  filter,
  onJump,
  details,
  sections,
  action,
}: {
  items: ReviewItem[];
  visibleItems: ReviewItem[];
  filter: ReviewFilter;
  onJump: (id: number) => void;
  details: React.ReactNode;
  /** How each section of the exam went; no tab without it. */
  sections?: React.ReactNode;
  action?: React.ReactNode;
}) {
  const t = useTranslations("studentDashboard.examResultPage.review");
  const [tab, setTab] = React.useState<"map" | "sections" | "details">(
    items.length > 0 ? "map" : "details",
  );
  const tabs = [
    { key: "map", label: t("tabs.map") },
    ...(sections ? [{ key: "sections", label: t("tabs.sections") } as const] : []),
    { key: "details", label: t("tabs.details") },
  ] as const;

  return (
    // 4.5rem top bar + 0.75rem gap above; the WhatsApp bubble's corner stays free below.
    <aside className="sticky top-21 flex max-h-[calc(100dvh-11rem)] flex-col gap-3 rounded-2xl border border-border/60 bg-card p-3 shadow-xs max-xl:hidden">
      <div role="tablist" className="flex shrink-0 gap-1 rounded-xl bg-muted p-1">
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "h-8 flex-1 cursor-pointer rounded-lg text-xs font-semibold transition-colors",
              tab === key
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "map" ? (
        <ReviewQuestionMap
          items={items}
          visibleItems={visibleItems}
          filter={filter}
          onJump={onJump}
        />
      ) : (
        <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain px-1.5 py-1">
          {tab === "sections" ? sections : details}
        </div>
      )}

      {action && <div className="shrink-0 border-t border-border/60 pt-3">{action}</div>}
    </aside>
  );
}
