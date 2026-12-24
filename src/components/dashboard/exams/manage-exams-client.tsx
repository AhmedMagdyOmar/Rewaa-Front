"use client";

import { PermissionDenied } from "@/components/dashboard/common/permission-denied";
import { usePermissions } from "@/hooks/use-can";
import { AUTHORITIES, isForbiddenError } from "@/lib/permissions";
import {
  BarChart3,
  CircleAlert,
  Copy,
  ExternalLink,
  FileQuestion,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

import { useDeleteExam, useProviderExams, useRepublishExam } from "@/hooks/use-exams";
import type { BackendExam } from "@/types/api-contracts";
import { ContentFilters, SortOptionItem, TabItem } from "../common/content-filters";
import { ContentPagination } from "../common/content-pagination";
import { DeleteExamDialog } from "./delete-exam-dialog";
import { RepublishExamDialog } from "./republish-exam-dialog";

export type ExamFilterTab = "public" | "templates";
export type ExamSortOption = "latest" | "oldest";

export function ManageExamsClient() {
  const locale = useLocale();
  const t = useTranslations("exams");

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // URL state synchronization
  const searchQuery = searchParams.get("search") || "";
  const activeTab = (searchParams.get("tab") as ExamFilterTab) || "public";
  const sortBy = (searchParams.get("sort") as ExamSortOption) || "latest";
  const currentPage = parseInt(searchParams.get("page") || "1", 10) || 1;
  const itemsPerPage = 12;

  const updateUrlParams = React.useCallback(
    (updates: Record<string, string | number | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (
          value === null ||
          value === "" ||
          (key === "tab" && value === "public") ||
          (key === "sort" && value === "latest") ||
          (key === "course_id" && value === "all") ||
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

  // Query params according to the active tab:
  // Public tab: is_public = true
  // Course Templates tab: is_template = true
  const queryFilters = React.useMemo(() => {
    return {
      search: searchQuery || undefined,
      is_public: activeTab === "public" ? true : undefined,
      is_template: activeTab === "templates" ? true : undefined,
      sort: sortBy,
      page: currentPage,
      per_page: itemsPerPage,
    };
  }, [searchQuery, activeTab, sortBy, currentPage, itemsPerPage]);

  // Live Query from backend
  const { data: examsResponse, isLoading, error } = useProviderExams(queryFilters);
  const { can } = usePermissions();
  const canCreate = can(AUTHORITIES.exam.create);
  const canUpdate = can(AUTHORITIES.exam.update);
  const canDelete = can(AUTHORITIES.exam.delete);

  const deleteExamMutation = useDeleteExam();
  const [examToDelete, setExamToDelete] = React.useState<BackendExam | null>(null);

  const republishExamMutation = useRepublishExam();
  const [examToRepublish, setExamToRepublish] = React.useState<BackendExam | null>(null);

  const exams: BackendExam[] = examsResponse?.exams || [];
  const pagination = examsResponse?.pagination;
  const totalItems = pagination?.total || 0;
  const totalPages = pagination?.last_page || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;

  // ─── Handlers ───────────────────────────────────────────────────────────────
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    updateUrlParams({ search: e.target.value, page: 1 });

  const handleTabChange = (tab: ExamFilterTab) => updateUrlParams({ tab, page: 1 });

  const handleSortChange = (sort: ExamSortOption) => updateUrlParams({ sort, page: 1 });

  const handlePageChange = (page: number) => updateUrlParams({ page });

  const confirmDelete = async () => {
    if (examToDelete) {
      try {
        await deleteExamMutation.mutateAsync(examToDelete.id);
        toast.success(locale === "ar" ? "تم حذف الامتحان بنجاح" : "Exam deleted successfully");
        setExamToDelete(null);
      } catch {
        toast.error(locale === "ar" ? "فشل في حذف الامتحان" : "Failed to delete exam");
      }
    }
  };

  const confirmRepublish = async (newTitle: string) => {
    if (examToRepublish) {
      try {
        await republishExamMutation.mutateAsync({
          id: examToRepublish.id,
          title: newTitle,
        });
        toast.success(
          locale === "ar" ? "تمت إعادة نشر الامتحان بنجاح" : "Exam re-published successfully",
        );
        setExamToRepublish(null);
      } catch {
        toast.error(locale === "ar" ? "فشل في إعادة نشر الامتحان" : "Failed to re-publish exam");
      }
    }
  };

  const handleResetFilters = () =>
    updateUrlParams({ search: null, tab: null, sort: null, course_id: null, page: 1 });

  // ─── Format helpers ─────────────────────────────────────────────────────────
  const formatGrade = (exam: BackendExam) => {
    return exam.educational_stage?.name?.[locale] || exam.educational_stage?.name?.ar || "";
  };

  const formatSubject = (exam: BackendExam) => {
    return exam.subject?.name?.[locale] || exam.subject?.name?.ar || "";
  };

  const formatCategory = (cat: string) => {
    const key = cat as Parameters<typeof t.has>[0];
    return t.has(`category.${key}` as Parameters<typeof t.has>[0])
      ? t(`category.${key}` as Parameters<typeof t>[0])
      : cat;
  };

  // ─── Tabs & sort options ────────────────────────────────────────────────────
  const tabCounts = examsResponse?.tab_counts;
  const tabs: TabItem<ExamFilterTab>[] = [
    {
      value: "public",
      label: t("tabs.publicExams") || (locale === "ar" ? "الامتحانات العامة" : "Public Exams"),
      count: tabCounts?.public ?? (activeTab === "public" ? totalItems : 0),
    },
    {
      value: "templates",
      label:
        t("tabs.courseTemplates") ||
        (locale === "ar" ? "امتحانات الدورات" : "Course Exams / Templates"),
      count: tabCounts?.templates ?? (activeTab === "templates" ? totalItems : 0),
    },
  ];

  const sortOptions: SortOptionItem<ExamSortOption>[] = [
    { value: "latest", label: t("sort.newest") },
    { value: "oldest", label: t("sort.oldest") },
  ];

  const showingText = t("pagination.showing", {
    start: Math.min(startIndex + 1, totalItems),
    end: Math.min(startIndex + itemsPerPage, totalItems),
    total: totalItems,
  });

  // ─── Skeleton rows ──────────────────────────────────────────────────────────
  const SkeletonRow = () => (
    <tr className="border-b border-border/50">
      {Array.from({ length: 8 }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <Skeleton className="h-4 w-full rounded" />
        </td>
      ))}
    </tr>
  );

  if (isForbiddenError(error)) return <PermissionDenied />;

  return (
    <div className="space-y-6 max-sm:space-y-5">
      {/* ── Top Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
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
              <Link href={`/${locale}/dashboard/exams/new`}>
                <Plus className="h-4 w-4" />
                <span>{t("addNewExam")}</span>
              </Link>
            </Button>
          </div>
        )}
      </div>

      {/* ── Filters Bar ────────────────────────────────────────────────────── */}
      <ContentFilters<ExamFilterTab, ExamSortOption>
        searchQuery={searchQuery}
        searchPlaceholder={t("searchPlaceholder")}
        activeTab={activeTab}
        tabs={tabs}
        sortBy={sortBy}
        sortOptions={sortOptions}
        defaultTab="public"
        defaultSort="latest"
        clearFiltersLabel={t("clearFilters")}
        onSearchChange={handleSearchChange}
        onTabChange={handleTabChange}
        onSortChange={handleSortChange}
        onResetFilters={handleResetFilters}
      />

      {/* ── Table ──────────────────────────────────────────────────────────── */}
      <div className="rounded-xl border border-border/60 bg-card overflow-hidden shadow-xs">
        <div className="relative overflow-x-auto">
          <table className="w-full text-sm lg:max-xl:[&_td]:px-2.5 lg:max-xl:[&_th]:px-2.5">
            {/* Table header */}
            <thead>
              <tr className="border-b border-border/60 bg-muted/40">
                {(activeTab === "public"
                  ? [
                      t("table.columns.title"),
                      t("table.columns.subjectGrade"),
                      t("table.columns.category"),
                      t("table.columns.questions"),
                      t("table.columns.students"),
                      locale === "ar" ? "عدد المحاولات" : "Attempts",
                      t("table.columns.actions"),
                    ]
                  : [
                      t("table.columns.title"),
                      t("table.columns.subjectGrade"),
                      t("table.columns.category"),
                      t.has("table.columns.courseLesson")
                        ? t("table.columns.courseLesson")
                        : locale === "ar"
                          ? "الدورة / الدرس"
                          : "Course / Lesson",
                      t("table.columns.questions"),
                      locale === "ar" ? "مدة الامتحان" : "Duration",
                      t("table.columns.actions"),
                    ]
                ).map((col) => (
                  <th
                    key={col}
                    className="px-4 py-3 text-start text-xs font-semibold text-muted-foreground whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)
              ) : exams.length === 0 ? (
                <tr>
                  <td colSpan={7}>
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
                exams.map((exam, idx) => {
                  const rowBg = idx % 2 === 0 ? "" : "bg-muted/20";
                  const subjectStr = formatSubject(exam);
                  const gradeStr = formatGrade(exam);
                  const examTitle = exam.title[locale] || exam.title.ar || "";

                  return (
                    <tr
                      key={exam.id}
                      className={`border-b border-border/40 hover:bg-accent/40 transition-colors ${rowBg}`}
                    >
                      {/* 1. Title */}
                      <td className="px-4 py-3 min-w-60 max-w-90 lg:max-xl:min-w-40">
                        <Link
                          href={`/${locale}/dashboard/exams/${exam.id}`}
                          className="group block"
                          title={examTitle}
                        >
                          <p className="text-sm font-bold text-foreground hover:text-primary transition-colors leading-relaxed">
                            {examTitle}
                          </p>
                          {exam.instructor ? (
                            <p className="text-[11px] text-muted-foreground">
                              {exam.instructor.full_name}
                            </p>
                          ) : null}
                        </Link>
                      </td>

                      {/* 2. Subject / Grade */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="text-xs font-medium text-foreground/90">
                            {subjectStr}
                          </span>
                          <span className="text-xs font-medium text-foreground/90">{gradeStr}</span>
                        </div>
                      </td>

                      {/* 3. Category */}
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap bg-muted/60">
                          {exam.classification_label || formatCategory(exam.classification)}
                        </span>
                      </td>

                      {/* 4. Course / Lesson (Only in Course Exams / Templates Tab) */}
                      {activeTab === "templates" && (
                        <td className="px-4 py-3 min-w-44 max-lg:col-span-full sm:max-lg:order-last sm:max-lg:col-span-2 lg:max-xl:min-w-36">
                          {exam.course && exam.lesson ? (
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-1.5 text-xs font-medium text-foreground/90 flex-wrap">
                                <Link
                                  href={`/${locale}/dashboard/courses/${exam.course_id}/edit`}
                                  className="font-semibold text-primary hover:underline underline-offset-2 flex items-center gap-1 shrink-0 max-lg:min-w-0 max-lg:shrink"
                                >
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                  <span>{exam.course.title[locale] || exam.course.title.ar}</span>
                                </Link>
                                <span className="text-muted-foreground/60 select-none">/</span>
                                <Link
                                  dir="auto"
                                  href={`/${locale}/dashboard/lessons/${exam.lesson_id}/edit`}
                                  className="font-medium text-foreground/80 hover:text-primary hover:underline underline-offset-2 line-clamp-1"
                                >
                                  {exam.lesson.title[locale] || exam.lesson.title.ar}
                                </Link>
                              </div>
                            </div>
                          ) : exam.course ? (
                            <div className="flex flex-col gap-1">
                              <Link
                                href={`/${locale}/dashboard/courses/${exam.course_id}/edit`}
                                className="flex items-start gap-1 text-xs font-semibold text-primary hover:underline underline-offset-2 line-clamp-1"
                              >
                                <ExternalLink className="h-3 w-3 shrink-0 mt-0.5" />
                                {exam.course.title[locale] || exam.course.title.ar}
                              </Link>
                            </div>
                          ) : (
                            <div className="flex flex-row gap-1 items-center">
                              <span className="text-xs font-medium text-primary-dark/80">
                                {t("table.independent")}
                              </span>
                            </div>
                          )}
                        </td>
                      )}

                      {/* Questions Count */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="text-xs font-medium text-foreground">
                          {t("table.questionsCount", { count: exam.questions_count || 0 })}
                        </span>
                      </td>

                      {/* Public-specific: Students & Attempts */}
                      {activeTab === "public" ? (
                        <>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="text-xs font-medium text-foreground">
                              {t("table.studentsCount", { count: exam.students_count || 0 })}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="text-xs font-medium text-foreground">
                              {exam.attempts_count ?? 0} {locale === "ar" ? "محاولة" : "attempts"}
                            </span>
                          </td>
                        </>
                      ) : (
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-xs font-medium text-foreground">
                            {exam.duration_minutes} {locale === "ar" ? "دقيقة" : "min"}
                          </span>
                        </td>
                      )}

                      {/* Actions */}
                      <td className="px-4 py-3">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 rounded-full data-[state=open]:bg-accent"
                            >
                              <MoreVertical className="h-4 w-4" />
                              <span className="sr-only">{t("table.columns.actions")}</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            {activeTab === "public" && (
                              <>
                                <DropdownMenuItem asChild>
                                  <Link
                                    href={`/${locale}/dashboard/exams/${exam.id}`}
                                    className="flex items-center gap-2 cursor-pointer"
                                  >
                                    <BarChart3 className="h-4 w-4" />
                                    <span>{t("actions.viewStats")}</span>
                                  </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                  <Link
                                    href={`/${locale}/dashboard/exams/${exam.id}/complaints`}
                                    className="flex items-center gap-2 cursor-pointer"
                                  >
                                    <CircleAlert className="h-4 w-4" />
                                    <span>{t("actions.viewComplaints")}</span>
                                  </Link>
                                </DropdownMenuItem>
                                {canCreate && (
                                  <DropdownMenuItem
                                    className="flex items-center gap-2 cursor-pointer"
                                    onClick={() => setExamToRepublish(exam)}
                                  >
                                    <Copy className="h-4 w-4" />
                                    <span>{t("actions.republish")}</span>
                                  </DropdownMenuItem>
                                )}
                              </>
                            )}
                            {canUpdate && (
                              <DropdownMenuItem asChild>
                                <Link
                                  href={`/${locale}/dashboard/exams/${exam.id}/edit`}
                                  className="flex items-center gap-2 cursor-pointer"
                                >
                                  <Pencil className="h-4 w-4" />
                                  <span>{t("actions.edit")}</span>
                                </Link>
                              </DropdownMenuItem>
                            )}
                            {canDelete && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive focus:text-destructive flex items-center gap-2 cursor-pointer"
                                  onClick={() => setExamToDelete(exam)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                  <span>{t("actions.delete")}</span>
                                </DropdownMenuItem>
                              </>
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

        {/* ── Table Footer / Pagination ───────────────────────────────────── */}
        <div className="px-4 py-3 border-t border-border/60 bg-muted/20">
          <ContentPagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            startIndex={startIndex}
            itemsPerPage={itemsPerPage}
            showingText={showingText}
            onPageChange={handlePageChange}
          />
        </div>
      </div>

      {/* ── Delete Confirmation ─────────────────────────────────────────────── */}
      <DeleteExamDialog
        examToDelete={examToDelete}
        onClose={() => setExamToDelete(null)}
        onConfirm={confirmDelete}
      />

      {/* ── Republish Confirmation ─────────────────────────────────────────── */}
      <RepublishExamDialog
        examToRepublish={examToRepublish}
        isOpen={Boolean(examToRepublish)}
        isPending={republishExamMutation.isPending}
        onClose={() => setExamToRepublish(null)}
        onConfirm={confirmRepublish}
      />
    </div>
  );
}
