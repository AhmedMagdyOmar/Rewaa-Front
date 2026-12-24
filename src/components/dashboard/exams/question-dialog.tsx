"use client";

import {
  CheckSquare,
  ChevronDown,
  HelpCircle,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Square,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { QuestionFormContent } from "@/components/dashboard/questions/question-form-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useProviderQuestionOptions, useProviderQuestions } from "@/hooks/use-questions";
import { mapBackendQuestionToFrontend } from "@/lib/adapters/exam-adapters";
import { cn } from "@/lib/utils";
import { ExamSection, Question, QuestionDifficulty, QuestionType } from "@/types/exam";
import { toPlainText } from "@/lib/rich-content";

interface QuestionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sections: ExamSection[];
  initialQuestion?: Question | null;
  initialSectionId?: string;
  examGrade?: string;
  examSubject?: string;
  examTeacherName?: string;
  isSectionLocked?: boolean;
  onSave: (question: Question, sectionId: string, keepOpen?: boolean) => Promise<void> | void;
  onSaveMany?: (questions: Question[], sectionId: string) => Promise<void> | void;
}

export function QuestionDialog({
  open,
  onOpenChange,
  sections,
  initialQuestion,
  initialSectionId,
  examGrade,
  examSubject,
  examTeacherName,
  isSectionLocked = false,
  onSave,
  onSaveMany,
}: QuestionDialogProps) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const t = useTranslations("exams.questionDialog");
  const tDiff = useTranslations("exams.stats.difficulty");

  // Tab State: "create" | "bank"
  const [activeTab, setActiveTab] = React.useState<"create" | "bank">("create");

  // Bank Tab State
  const [bankSectionId, setBankSectionId] = React.useState<string>(
    initialSectionId || sections[0]?.id || "",
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [filterDifficulty, setFilterDifficulty] = React.useState<string>("");
  const [filterType, setFilterType] = React.useState<string>("");
  const [filterClassifications, setFilterClassifications] = React.useState<string[]>([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = React.useState<string[]>([]);
  const [isSubmittingBank, setIsSubmittingBank] = React.useState(false);

  // Fetch classifications and options
  const { data: optionsData } = useProviderQuestionOptions(examGrade || undefined);

  // Fetch Questions from Question Bank (only standalone master questions)
  const { data: questionsData, isLoading: isLoadingQuestions } = useProviderQuestions({
    per_page: 100,
    educational_stage_id: examGrade || undefined,
    subject_id: examSubject || undefined,
    difficulty: filterDifficulty && filterDifficulty !== "all" ? filterDifficulty : undefined,
    type: filterType && filterType !== "all" ? filterType : undefined,
    classifications: filterClassifications.length > 0 ? filterClassifications : undefined,
    search: searchQuery.trim() || undefined,
  });

  // Reset state only when dialog transitions from closed -> open
  const prevOpenRef = React.useRef(open);
  React.useEffect(() => {
    if (open && !prevOpenRef.current) {
      setActiveTab("create");
      setBankSectionId(initialSectionId || sections[0]?.id || "");
      setSelectedQuestionIds([]);
      setSearchQuery("");
      setFilterDifficulty("");
      setFilterType("");
      setFilterClassifications([]);
      setIsSubmittingBank(false);
    }
    prevOpenRef.current = open;
  }, [open, initialSectionId, sections]);

  const handleSaveInternal = async (question: Question, sectionId?: string, keepOpen?: boolean) => {
    await onSave(question, sectionId || sections[0]?.id || "", keepOpen);
    if (!keepOpen) {
      onOpenChange(false);
    }
  };

  // Filter out questions that already exist in any section of this exam
  const availableBankQuestions = React.useMemo(() => {
    if (!questionsData?.questions) return [];
    const existingQuestionIds = new Set(
      sections.flatMap((s) => s.questions.map((q) => String(q.id))),
    );

    return questionsData.questions.filter((bq) => !existingQuestionIds.has(String(bq.id)));
  }, [questionsData, sections]);

  // Toggle selection for a single question
  const toggleQuestionSelection = (id: string) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  // Select all or deselect all available questions
  const handleToggleSelectAll = () => {
    if (selectedQuestionIds.length === availableBankQuestions.length) {
      setSelectedQuestionIds([]);
    } else {
      setSelectedQuestionIds(availableBankQuestions.map((q) => String(q.id)));
    }
  };

  // Submit bank questions
  const handleSaveBankQuestions = async () => {
    if (selectedQuestionIds.length === 0 || !bankSectionId || isSubmittingBank) return;

    const chosenBackendQuestions = availableBankQuestions.filter((q) =>
      selectedQuestionIds.includes(String(q.id)),
    );

    const mappedQuestions: Question[] = chosenBackendQuestions.map((bq) =>
      mapBackendQuestionToFrontend(bq, locale),
    );

    setIsSubmittingBank(true);
    try {
      if (onSaveMany) {
        await onSaveMany(mappedQuestions, bankSectionId);
      } else {
        mappedQuestions.forEach((q) => onSave(q, bankSectionId));
      }
      onOpenChange(false);
    } catch {
      // Error handled by onSaveMany or caller toast
    } finally {
      setIsSubmittingBank(false);
    }
  };

  const difficultyConfig: Record<
    QuestionDifficulty,
    { label: string; dotColor: string; textColor: string; bgColor: string }
  > = {
    easy: {
      label: tDiff("easy"),
      dotColor: "bg-emerald-500",
      textColor: "text-emerald-600",
      bgColor: "bg-emerald-500/10 border-emerald-500/20 text-emerald-600",
    },
    medium: {
      label: tDiff("medium"),
      dotColor: "bg-amber-500",
      textColor: "text-amber-600",
      bgColor: "bg-amber-500/10 border-amber-500/20 text-amber-600",
    },
    hard: {
      label: tDiff("hard"),
      dotColor: "bg-rose-500",
      textColor: "text-rose-600",
      bgColor: "bg-rose-500/10 border-rose-500/20 text-rose-600",
    },
  };

  const getTypeLabel = (type: QuestionType | string) => {
    switch (type) {
      case "single":
      case "single_choice":
        return t("types.single");
      case "mcq":
      case "multiple_choice":
        return t("types.mcq");
      case "true/false":
      case "true_false":
        return t("types.trueFalse");
      case "text":
      case "essay":
        return t("types.text");
      default:
        return type;
    }
  };

  const classificationOptions = React.useMemo(() => {
    if (optionsData?.classifications && Object.keys(optionsData.classifications).length > 0) {
      return Object.entries(optionsData.classifications).map(([key, label]) => ({
        value: key,
        label,
      }));
    }
    const defaultKinds = [
      { value: "theoretical", label: t("kinds.theoretical") },
      { value: "practical_applied", label: t("kinds.practical") },
      { value: "applied", label: t("kinds.applicationBased") },
      { value: "analytical", label: t("kinds.analytical") },
      { value: "oral", label: t("kinds.oral") },
      { value: "skill_based", label: t("kinds.skillBased") },
    ];
    return defaultKinds;
  }, [optionsData?.classifications, t]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl md:max-lg:max-w-[min(48rem,calc(100%-3rem))] max-h-[90vh] overflow-y-auto overflow-x-hidden w-full max-lg:grid-cols-1 max-md:max-w-[calc(100%-2rem)] max-sm:max-h-[90dvh] max-sm:max-w-[calc(100%-1.5rem)]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold max-sm:text-lg max-sm:pe-8">
            <Sparkles className="size-5 text-primary" />
            {initialQuestion ? t("editQuestionTitle") : t("addQuestionTitle")}
          </DialogTitle>
          <DialogDescription>{t("dialogSubtitle")}</DialogDescription>

          {!initialQuestion && (
            <Tabs
              value={activeTab}
              onValueChange={(val) => setActiveTab(val as "create" | "bank")}
              className="w-full mt-3"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="create">{t("tabs.create")}</TabsTrigger>
                <TabsTrigger value="bank">{t("tabs.bank")}</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        </DialogHeader>

        {activeTab === "create" || initialQuestion ? (
          <div className="py-2">
            <QuestionFormContent
              initialQuestion={initialQuestion}
              sections={sections}
              initialSectionId={initialSectionId}
              examGrade={examGrade}
              examSubject={examSubject}
              examTeacherName={examTeacherName}
              isSectionLocked={isSectionLocked}
              onSave={handleSaveInternal}
              onCancel={() => onOpenChange(false)}
              showSaveAndAddAnother={!initialQuestion}
            />
          </div>
        ) : (
          <div className="space-y-5 py-2">
            {/* 1. Target Section Selector */}
            <div className="flex flex-col gap-2 p-4 rounded-xl border bg-muted/20 max-sm:p-3">
              <label htmlFor="bank-target-sec" className="text-sm font-semibold text-foreground">
                {t("targetSection")} <span className="text-destructive">*</span>
              </label>
              <Select
                value={bankSectionId}
                onValueChange={setBankSectionId}
                disabled={isSectionLocked}
              >
                <SelectTrigger
                  id="bank-target-sec"
                  className={cn(
                    "w-full bg-background",
                    isSectionLocked && "opacity-75 cursor-not-allowed bg-muted",
                  )}
                >
                  <SelectValue placeholder={t("selectSectionPlaceholder")} />
                </SelectTrigger>
                <SelectContent>
                  {sections.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 2. Search and Filters Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-muted/20 p-4 rounded-xl border max-sm:grid max-sm:grid-cols-2 max-sm:gap-2.5 max-sm:p-3">
              {/* Search Box */}
              <div className="relative flex-1 max-sm:col-span-2">
                <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t("bank.searchPlaceholder")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="ps-9 bg-background"
                />
              </div>

              {/* Difficulty Filter */}
              <div className="w-full sm:w-32 shrink-0">
                <Select value={filterDifficulty} onValueChange={setFilterDifficulty}>
                  <SelectTrigger className="w-full bg-background">
                    <SelectValue placeholder={t("bank.difficultyPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("bank.allDifficulties")}</SelectItem>
                    <SelectItem value="easy">{tDiff("easy")}</SelectItem>
                    <SelectItem value="medium">{tDiff("medium")}</SelectItem>
                    <SelectItem value="hard">{tDiff("hard")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Type Filter */}
              <div className="w-full sm:w-36 shrink-0">
                <Select value={filterType} onValueChange={setFilterType}>
                  <SelectTrigger className="w-full bg-background">
                    <SelectValue placeholder={t("bank.typePlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("bank.allTypes")}</SelectItem>
                    <SelectItem value="single_choice">{t("types.single")}</SelectItem>
                    <SelectItem value="multiple_choice">{t("types.mcq")}</SelectItem>
                    <SelectItem value="true_false">{t("types.trueFalse")}</SelectItem>
                    <SelectItem value="essay">{t("types.text")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Classification Filter (Multi-select Dropdown) */}
              <div className="w-full sm:w-44 shrink-0 max-sm:col-span-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      type="button"
                      className="w-full justify-between bg-background font-normal text-start px-3"
                    >
                      <span className="truncate text-xs">
                        {filterClassifications.length === 0
                          ? t("bank.classificationPlaceholder")
                          : filterClassifications.length === 1
                            ? optionsData?.classifications?.[filterClassifications[0]] ||
                              t(`kinds.${filterClassifications[0]}`) ||
                              filterClassifications[0]
                            : t("bank.selectedClassificationsCount", {
                                count: filterClassifications.length,
                              })}
                      </span>
                      <ChevronDown className="size-4 opacity-50 shrink-0 ms-2" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-56 p-2" align="start">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-border text-xs">
                      <span className="font-semibold text-foreground">
                        {t("bank.classificationPlaceholder")}
                      </span>
                      {filterClassifications.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          type="button"
                          onClick={() => setFilterClassifications([])}
                          className="h-6 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
                        >
                          {locale === "ar" ? "مسح" : "Clear"}
                        </Button>
                      )}
                    </div>
                    <div className="space-y-1 max-h-48 overflow-y-auto">
                      {classificationOptions.map((opt) => {
                        const isChecked = filterClassifications.includes(opt.value);
                        return (
                          <div
                            key={opt.value}
                            onClick={() => {
                              setFilterClassifications((prev) =>
                                prev.includes(opt.value)
                                  ? prev.filter((v) => v !== opt.value)
                                  : [...prev, opt.value],
                              );
                            }}
                            className={cn(
                              "flex items-center gap-2.5 px-2 py-1.5 rounded-md cursor-pointer text-xs transition-colors hover:bg-muted/70",
                              isChecked && "bg-primary/10 font-medium text-primary",
                            )}
                          >
                            <Checkbox
                              checked={isChecked}
                              onCheckedChange={() => {
                                setFilterClassifications((prev) =>
                                  prev.includes(opt.value)
                                    ? prev.filter((v) => v !== opt.value)
                                    : [...prev, opt.value],
                                );
                              }}
                              onClick={(e) => e.stopPropagation()}
                              className="size-4 data-checked:bg-primary data-checked:border-primary"
                            />
                            <span dir="auto" className="truncate flex-1">
                              {opt.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {/* 3. Selection Summary Header */}
            <div className="flex items-center justify-between px-1 text-xs">
              <span className="text-muted-foreground font-medium">
                {t("bank.availableQuestions")}{" "}
                <span className="font-bold text-foreground">{availableBankQuestions.length}</span>
              </span>

              {availableBankQuestions.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleToggleSelectAll}
                  className="text-xs h-8 gap-1.5 text-primary hover:text-primary"
                >
                  {selectedQuestionIds.length === availableBankQuestions.length ? (
                    <>
                      <Square className="size-3.5" />
                      <span>{t("bank.deselectAll")}</span>
                    </>
                  ) : (
                    <>
                      <CheckSquare className="size-3.5" />
                      <span>{t("bank.selectAll")}</span>
                    </>
                  )}
                </Button>
              )}
            </div>

            {/* 4. Questions List */}
            <div className="space-y-2.5 max-h-90 overflow-y-auto pe-1 overflow-hidden">
              {isLoadingQuestions ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-20 w-full rounded-xl" />
                  ))}
                </div>
              ) : availableBankQuestions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center rounded-xl border border-dashed border-border bg-muted/10">
                  <HelpCircle className="size-10 text-muted-foreground/40 mb-2" />
                  <h3 className="text-sm font-semibold text-foreground">{t("bank.noQuestions")}</h3>
                  <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                    {t("bank.noQuestionsDesc")}
                  </p>
                </div>
              ) : (
                availableBankQuestions.map((bq) => {
                  const idStr = String(bq.id);
                  const isSelected = selectedQuestionIds.includes(idStr);
                  const title = isAr ? bq.title.ar || bq.title.en : bq.title.en || bq.title.ar;
                  const body = bq.body
                    ? isAr
                      ? bq.body.ar || bq.body.en
                      : bq.body.en || bq.body.ar
                    : "";
                  const diff = (bq.difficulty || "medium") as QuestionDifficulty;
                  const diffStyle = difficultyConfig[diff] || difficultyConfig.medium;

                  return (
                    <div
                      key={bq.id}
                      onClick={() => toggleQuestionSelection(idStr)}
                      className={cn(
                        "flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all max-sm:p-3",
                        isSelected
                          ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                          : "border-border bg-card hover:bg-muted/40",
                      )}
                    >
                      <div className="pt-0.5">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleQuestionSelection(idStr)}
                          onClick={(e) => e.stopPropagation()}
                          className="data-checked:bg-primary data-checked:border-primary"
                        />
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5 overflow-hidden">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <h4 className="text-sm font-bold text-foreground leading-snug wrap-break-word whitespace-normal flex-1">
                            {title}
                          </h4>

                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            {/* Type Badge */}
                            <Badge
                              variant="outline"
                              className="text-[10px] font-medium bg-muted/60 text-muted-foreground"
                            >
                              {getTypeLabel(bq.type)}
                            </Badge>

                            {/* Difficulty Badge */}
                            <Badge
                              variant="outline"
                              className={cn("text-[10px] font-semibold", diffStyle.bgColor)}
                            >
                              {diffStyle.label}
                            </Badge>

                            {/* Score Badge */}
                            <Badge
                              variant="outline"
                              className="text-[10px] font-bold bg-primary/10 text-primary border-primary/20"
                            >
                              {bq.score} {t("bank.points")}
                            </Badge>
                          </div>
                        </div>

                        {body && body !== title && (
                          <p
                            dir="auto"
                            className="text-xs text-muted-foreground line-clamp-2 leading-relaxed wrap-break-word whitespace-normal"
                          >
                            {toPlainText(body)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* 5. Dialog Footer */}
            <DialogFooter className="gap-2 sm:gap-0 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmittingBank}
              >
                {t("actions.cancel")}
              </Button>
              <Button
                type="button"
                onClick={handleSaveBankQuestions}
                disabled={selectedQuestionIds.length === 0 || !bankSectionId || isSubmittingBank}
                className="gap-2 font-semibold min-w-36 max-sm:h-11"
              >
                {isSubmittingBank ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>{isAr ? "جاري الإضافة..." : "Adding..."}</span>
                  </>
                ) : (
                  <>
                    <Plus className="size-4" />
                    <span>{t("bank.addSelected", { count: selectedQuestionIds.length })}</span>
                  </>
                )}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
