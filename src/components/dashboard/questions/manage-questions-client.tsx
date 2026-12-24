"use client";

import { PermissionDenied } from "@/components/dashboard/common/permission-denied";
import { usePermissions } from "@/hooks/use-can";
import { AUTHORITIES, isForbiddenError } from "@/lib/permissions";
import { ArrowUpDown, Edit2, FileQuestion, MoreVertical, Plus, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DebouncedSearchInput } from "@/components/ui/debounced-search-input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useDeleteQuestion,
  useProviderQuestionOptions,
  useProviderQuestions,
} from "@/hooks/use-questions";
import type { BackendQuestion } from "@/types/api-contracts";
import { ContentPagination } from "../common/content-pagination";
import { DeleteQuestionDialog } from "./delete-question-dialog";
import { toPlainText } from "@/lib/rich-content";

const DIFFICULTY_COLORS: Record<string, string> = {
  easy: "bg-green-100 text-green-700 border-green-300/40",
  medium: "bg-amber-100 text-amber-700 border-amber-300/40",
  hard: "bg-red-100 text-red-700 border-red-300/40",
};

export type QuestionSortOption = "latest" | "oldest" | "usage_desc" | "usage_asc";

export function ManageQuestionsClient() {
  const locale = useLocale();
  const t = useTranslations("questionsPage");
  const tExams = useTranslations("exams");

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // URL state
  const searchQuery = searchParams.get("search") || "";
  const selectedGrade = searchParams.get("grade") || "all";
  const selectedSubject = searchParams.get("subject") || "all";
  const selectedType = searchParams.get("type") || "all";
  const selectedExam = searchParams.get("exam") || "all";
  const sortBy = (searchParams.get("sort") as QuestionSortOption) || "latest";
  const currentPage = parseInt(searchParams.get("page") || "1", 10) || 1;
  const itemsPerPage = 12;

  const updateUrlParams = React.useCallback(
    (updates: Record<string, string | number | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (
          value === null ||
          value === "" ||
          (key === "grade" && value === "all") ||
          (key === "subject" && value === "all") ||
          (key === "type" && value === "all") ||
          (key === "exam" && value === "all") ||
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

  // Live Query from backend (Question Bank shows standalone master questions)
  const { can } = usePermissions();
  const canCreate = can(AUTHORITIES.question.create);
  const canUpdate = can(AUTHORITIES.question.update);
  const canDelete = can(AUTHORITIES.question.delete);
  const {
    data: questionsResponse,
    isLoading,
    error,
  } = useProviderQuestions({
    search: searchQuery || undefined,
    type: selectedType !== "all" ? selectedType : undefined,
    educational_stage_id: selectedGrade !== "all" ? selectedGrade : undefined,
    subject_id: selectedSubject !== "all" ? selectedSubject : undefined,
    exam_id: selectedExam !== "all" ? selectedExam : undefined,
    sort: sortBy,
    page: currentPage,
    per_page: itemsPerPage,
  });

  const { data: optionsData } = useProviderQuestionOptions(
    selectedGrade !== "all" ? selectedGrade : undefined,
  );

  const deleteQuestionMutation = useDeleteQuestion();

  const [questionToDelete, setQuestionToDelete] = React.useState<BackendQuestion | null>(null);

  const questions: BackendQuestion[] = questionsResponse?.questions || [];
  const pagination = questionsResponse?.pagination;
  const totalItems = pagination?.total || 0;
  const totalPages = pagination?.last_page || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;

  const confirmDelete = async () => {
    if (questionToDelete) {
      try {
        await deleteQuestionMutation.mutateAsync(questionToDelete.id);
        toast.success(t("messages.deletedSuccessfully") || "تم حذف السؤال بنجاح");
        setQuestionToDelete(null);
      } catch {
        toast.error(t("messages.deleteFailed") || "فشل في حذف السؤال");
      }
    }
  };

  const handleGradeChange = (val: string) => updateUrlParams({ grade: val, page: 1 });

  const handleSubjectChange = (val: string) => updateUrlParams({ subject: val, page: 1 });

  const handleTypeChange = (val: string) =>
    updateUrlParams({ type: val === "all" ? null : val, page: 1 });

  const handleExamChange = (val: string) =>
    updateUrlParams({ exam: val === "all" ? null : val, page: 1 });

  const handleSortChange = (sort: QuestionSortOption) => updateUrlParams({ sort, page: 1 });

  const handleResetFilters = () =>
    updateUrlParams({
      search: null,
      grade: null,
      subject: null,
      type: null,
      exam: null,
      sort: null,
      page: 1,
    });

  const formatGrade = (q: BackendQuestion) => {
    return q.educational_stage?.name?.[locale] || q.educational_stage?.name?.ar || "";
  };

  const formatSubject = (q: BackendQuestion) => {
    return q.subject?.name?.[locale] || q.subject?.name?.ar || "";
  };

  const isFilterActive =
    searchQuery.trim() !== "" ||
    selectedGrade !== "all" ||
    selectedSubject !== "all" ||
    selectedType !== "all" ||
    selectedExam !== "all" ||
    sortBy !== "latest";

  const sortOptions: { value: QuestionSortOption; label: string }[] = [
    { value: "latest", label: t("sort.newest") || "الأحدث" },
    { value: "oldest", label: t("sort.oldest") || "الأقدم" },
    { value: "usage_desc", label: t("sort.timesUsedDesc") || "الأكثر استخداماً" },
    { value: "usage_asc", label: t("sort.timesUsedAsc") || "الأقل استخداماً" },
  ];

  const currentSortObj = sortOptions.find((o) => o.value === sortBy) || sortOptions[0];

  if (isForbiddenError(error)) return <PermissionDenied />;

  return (
    <div className="space-y-6 pb-12 max-sm:space-y-5 max-sm:pb-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl max-sm:text-xl">
            {t("manageTitle")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{t("manageSubtitle")}</p>
        </div>

        {canCreate && (
          <div className="flex items-center gap-2">
            <Button
              asChild
              size="default"
              className="gap-2 shadow-xs font-semibold shrink-0 max-sm:h-11 max-sm:flex-1 max-sm:rounded-xl"
            >
              <Link href={`/${locale}/dashboard/questions/new`}>
                <Plus className="h-4 w-4" />
                <span>{t("addNewQuestion")}</span>
              </Link>
            </Button>
          </div>
        )}
      </div>

      {/* Filters Bar: Search Box, Grade Select, Subject Select, Type Select, Exam Select, Sort Dropdown & Reset button */}
      {/* Tablets & small laptops: search + sort on the first row, the four selects on an even grid below. */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-start justify-between gap-4 bg-card p-4 rounded-xl border border-border/60 shadow-xs sm:max-xl:grid sm:max-xl:grid-cols-4 sm:max-xl:gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 flex-wrap max-sm:grid max-sm:grid-cols-2 max-sm:gap-2.5 sm:max-xl:contents">
          {/* Search Box */}
          <DebouncedSearchInput
            containerClassName="max-sm:col-span-2 max-sm:min-w-0 sm:max-xl:col-span-3 sm:max-xl:min-w-0"
            placeholder={t("searchPlaceholder")}
            value={searchQuery}
            onValueChange={(val) => updateUrlParams({ search: val, page: 1 })}
          />

          {/* Educational Stage Select */}
          <div className="w-full sm:w-44 sm:max-xl:order-1 sm:max-xl:w-full sm:max-xl:min-w-0 sm:max-md:col-span-2">
            <Select value={selectedGrade} onValueChange={handleGradeChange}>
              <SelectTrigger className="h-8 text-xs bg-background max-sm:h-9 sm:max-lg:h-9">
                <SelectValue placeholder={t("allGrades")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allGrades")}</SelectItem>
                {optionsData?.educational_stages.map((stage) => (
                  <SelectItem key={stage.id} value={String(stage.id)}>
                    {stage.name[locale] || stage.name.ar}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Subject Select */}
          <div className="w-full sm:w-44 sm:max-xl:order-1 sm:max-xl:w-full sm:max-xl:min-w-0 sm:max-md:col-span-2">
            <Select value={selectedSubject} onValueChange={handleSubjectChange}>
              <SelectTrigger className="h-8 text-xs bg-background max-sm:h-9 sm:max-lg:h-9">
                <SelectValue placeholder={t("allSubjects")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allSubjects")}</SelectItem>
                {optionsData?.subjects.map((sub) => (
                  <SelectItem key={sub.id} value={String(sub.id)}>
                    {sub.name[locale] || sub.name.ar}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Question Type Select */}
          <div className="w-full sm:w-44 sm:max-xl:order-1 sm:max-xl:w-full sm:max-xl:min-w-0 sm:max-md:col-span-2">
            <Select value={selectedType} onValueChange={handleTypeChange}>
              <SelectTrigger className="h-8 text-xs bg-background max-sm:h-9 sm:max-lg:h-9">
                <SelectValue placeholder={t("allTypes")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allTypes")}</SelectItem>
                {optionsData?.types ? (
                  Object.entries(optionsData.types).map(([val, label]) => (
                    <SelectItem key={val} value={val}>
                      {label}
                    </SelectItem>
                  ))
                ) : (
                  <>
                    <SelectItem value="single_choice">
                      {tExams("questionDialog.types.single")}
                    </SelectItem>
                    <SelectItem value="multiple_choice">
                      {tExams("questionDialog.types.mcq")}
                    </SelectItem>
                    <SelectItem value="true_false">
                      {tExams("questionDialog.types.trueFalse")}
                    </SelectItem>
                    <SelectItem value="essay">{tExams("questionDialog.types.text")}</SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Exam Select */}
          <div className="w-full sm:w-44 sm:max-xl:order-1 sm:max-xl:w-full sm:max-xl:min-w-0 sm:max-md:col-span-2">
            <Select value={selectedExam} onValueChange={handleExamChange}>
              <SelectTrigger className="h-8 text-xs bg-background max-sm:h-9 sm:max-lg:h-9">
                <SelectValue placeholder={t("allExams")} />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectItem value="all">{t("allExams")}</SelectItem>
                {optionsData?.exams?.map((exam) => (
                  <SelectItem key={exam.id} value={String(exam.id)}>
                    {exam.title[locale] || exam.title.ar}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Right Controls: Sort Dropdown & Clear Filters */}
        <div className="flex items-center gap-2 self-start shrink-0 sm:max-xl:self-center sm:max-xl:justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2 h-8 sm:max-lg:h-9">
                <ArrowUpDown className="h-3.5 w-3.5" />
                <span>{currentSortObj?.label || sortBy}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align={locale === "ar" ? "start" : "end"} className="w-48">
              {sortOptions.map((opt) => (
                <DropdownMenuItem key={opt.value} onClick={() => handleSortChange(opt.value)}>
                  {opt.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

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
        </div>
      </div>

      {/* Table Component */}
      <div className="rounded-xl border border-border/60 bg-card overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/60 bg-muted/40">
                {[
                  t("table.columns.questionName"),
                  t("table.columns.subject"),
                  t("table.columns.grade"),
                  t("table.columns.category"),
                  t("table.columns.type"),
                  t("table.columns.difficulty"),
                  t("table.columns.timesUsed"),
                  t("table.columns.actions"),
                ].map((col, colIndex) => (
                  <th
                    key={col}
                    className={`px-4 py-3 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap lg:max-xl:px-3 ${
                      colIndex === 2 || colIndex === 3 ? "lg:max-xl:hidden" : ""
                    }`}
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border/40">
                    <td colSpan={8} className="px-4 py-3">
                      <Skeleton className="h-6 w-full rounded-md" />
                    </td>
                  </tr>
                ))
              ) : questions.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <FileQuestion className="h-12 w-12 text-muted-foreground/40 mb-3" />
                      <h3 className="text-base font-semibold text-foreground">
                        {t("empty.title")}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                        {t("empty.description")}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                questions.map((q, idx) => {
                  const rowBg = idx % 2 === 0 ? "" : "bg-muted/20";
                  const qTitle = q.title[locale] || q.title.ar || "";
                  const qBody = q.body?.[locale] || q.body?.ar || "";
                  return (
                    <tr
                      key={q.id}
                      className={`border-b border-border/40 hover:bg-accent/40 transition-colors ${rowBg}`}
                    >
                      {/* Question Name & Content preview */}
                      <td className="px-4 py-3 max-w-xs lg:max-xl:max-w-56 lg:max-xl:px-3">
                        <div className="flex flex-col gap-0.5 max-lg:w-full max-lg:min-w-0">
                          <span
                            dir="auto"
                            className="font-semibold text-foreground truncate max-lg:whitespace-normal max-lg:line-clamp-2"
                          >
                            {qTitle}
                          </span>
                          {qBody && (
                            <span
                              dir="auto"
                              className="text-xs text-muted-foreground truncate max-lg:whitespace-normal max-lg:line-clamp-2 max-lg:font-normal"
                            >
                              {toPlainText(qBody)}
                            </span>
                          )}
                          {q.instructor && (
                            <span className="text-[11px] text-primary/80 font-medium">
                              {q.instructor.full_name}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Subject (small laptops: the grade sits under it instead of its own column) */}
                      <td className="px-4 py-3 whitespace-nowrap lg:max-xl:px-3">
                        <Badge
                          variant="outline"
                          className="bg-primary/5 text-primary border-primary/20 text-xs font-semibold"
                        >
                          {formatSubject(q)}
                        </Badge>
                        <span className="hidden lg:max-xl:block mt-1 text-[11px] font-medium text-muted-foreground">
                          {formatGrade(q)}
                        </span>
                      </td>

                      {/* Grade */}
                      <td className="px-4 py-3 whitespace-nowrap text-xs font-medium text-foreground lg:max-xl:hidden">
                        {formatGrade(q)}
                      </td>

                      {/* Classification */}
                      <td className="px-4 py-3 whitespace-nowrap lg:max-xl:hidden">
                        <Badge
                          variant="outline"
                          className="text-xs font-medium bg-muted/50 border-border/70 text-foreground"
                        >
                          {q.classification_label || q.classification}
                        </Badge>
                      </td>

                      {/* Question Type (small laptops: the classification sits under it) */}
                      <td className="px-4 py-3 whitespace-nowrap lg:max-xl:px-3">
                        <Badge variant="secondary" className="text-xs font-medium">
                          {q.type_label || q.type}
                        </Badge>
                        <span className="hidden lg:max-xl:block mt-1 text-[11px] font-medium text-muted-foreground">
                          {q.classification_label || q.classification}
                        </span>
                      </td>

                      {/* Difficulty */}
                      <td className="px-4 py-3 whitespace-nowrap lg:max-xl:px-3">
                        <Badge
                          variant="outline"
                          className={`text-xs font-semibold ${DIFFICULTY_COLORS[q.difficulty] || ""}`}
                        >
                          {q.difficulty_label || q.difficulty}
                        </Badge>
                      </td>

                      {/* Times Used */}
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground lg:max-xl:px-3">
                        {t("table.timesUsedCount", { count: q.usage_count || 0 })}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 whitespace-nowrap lg:max-xl:px-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-xs" className="h-8 w-8">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            {canUpdate && (
                              <DropdownMenuItem asChild>
                                <Link
                                  href={`/${locale}/dashboard/questions/${q.id}/edit`}
                                  className="flex items-center gap-2 cursor-pointer"
                                >
                                  <Edit2 className="h-4 w-4" />
                                  <span>{t("actions.edit")}</span>
                                </Link>
                              </DropdownMenuItem>
                            )}
                            {canDelete && (
                              <DropdownMenuItem
                                className="flex items-center gap-2 text-destructive focus:text-destructive cursor-pointer"
                                onClick={() => setQuestionToDelete(q)}
                              >
                                <Trash2 className="h-4 w-4" />
                                <span>{t("actions.delete")}</span>
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer pagination */}
        {!isLoading && totalItems > 0 && (
          <div className="border-t border-border/60 bg-muted/20 px-4 py-3">
            <ContentPagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              startIndex={startIndex}
              itemsPerPage={itemsPerPage}
              showingText={t("pagination.showing", {
                start: startIndex + 1,
                end: Math.min(startIndex + itemsPerPage, totalItems),
                total: totalItems,
              })}
              onPageChange={(page) => updateUrlParams({ page })}
            />
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <DeleteQuestionDialog
        questionToDelete={questionToDelete}
        onClose={() => setQuestionToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
