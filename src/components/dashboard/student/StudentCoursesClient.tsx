"use client";

import { ContentPagination } from "@/components/dashboard/common/content-pagination";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyCourses } from "@/hooks/use-my-courses";
import { Link } from "@/i18n/routing";
import { BookOpen, Compass, KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { StudentCourseFilters, SortOptionItem } from "./StudentCourseFilters";
import { cn } from "@/lib/utils";
import { CompactCourseSkeleton, StudentEnrolledCourseCard } from "./StudentEnrolledCourseCard";
import { StudentRedeemCodeDialog } from "./courses/StudentRedeemCodeDialog";

export function StudentCoursesClient() {
  const t = useTranslations("studentDashboard.coursesPage");
  const tEnrolled = useTranslations("studentDashboard.enrolledCourses");

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Supported sort options from backend IndexCourseRequest / StudentCourseService
  const sortOptions: SortOptionItem[] = React.useMemo(
    () => [
      { value: "latest", label: t("sort.newest") },
      { value: "oldest", label: t("sort.oldest") },
      { value: "title_asc", label: t("sort.titleAsc") },
      { value: "title_desc", label: t("sort.titleDesc") },
      { value: "progress_desc", label: t("sort.progressHigh") },
      { value: "progress_asc", label: t("sort.progressLow") },
    ],
    [t],
  );

  const defaultSort = "latest";

  // URL state synchronization
  const searchQuery = searchParams.get("search") || "";
  const sortBy = searchParams.get("sort") || defaultSort;
  const currentPage = parseInt(searchParams.get("page") || "1", 10) || 1;
  const itemsPerPage = 12;

  const updateUrlParams = React.useCallback(
    (updates: Record<string, string | number | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, value]) => {
        if (
          value === null ||
          value === "" ||
          (key === "sort" && value === defaultSort) ||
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

  // Fetch data using TanStack Query
  const { data, isLoading } = useMyCourses({
    search: searchQuery || undefined,
    sort: sortBy || undefined,
    page: currentPage,
    per_page: itemsPerPage,
  });

  const courses = data?.courses || [];
  const pagination = data?.pagination;
  const totalItems = pagination?.total ?? courses.length;
  const totalPages = pagination?.last_page ?? (Math.ceil(totalItems / itemsPerPage) || 1);
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;

  // Handlers
  const handleSearchChange = (search: string) => {
    updateUrlParams({ search, page: 1 });
  };

  const handleSortChange = (sort: string) => {
    updateUrlParams({ sort, page: 1 });
  };

  const handlePageChange = (page: number) => {
    updateUrlParams({ page });
  };

  const handleResetFilters = () => {
    updateUrlParams({ search: null, sort: null, page: 1 });
  };

  const showingText = t("pagination.showing", {
    start: totalItems > 0 ? (pagination?.from ?? startIndex + 1) : 0,
    end: pagination?.to ?? Math.min(startIndex + itemsPerPage, totalItems),
    total: totalItems,
  });

  const isInitialEmpty = !isLoading && !searchQuery && courses.length === 0;
  const isSearchEmpty = !isLoading && Boolean(searchQuery) && courses.length === 0;

  const tRedeem = useTranslations("studentDashboard.activationCodeRedemption");
  const [redeemDialogOpen, setRedeemDialogOpen] = React.useState(false);

  return (
    <div className="space-y-6 w-full max-sm:space-y-5">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-4 max-lg:gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-3 max-lg:gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl max-sm:text-xl">
              {t("title")}
            </h1>
            <span className="inline-flex shrink-0 items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              {t("totalEnrolled", { count: totalItems })}
            </span>
          </div>
          <p className="text-sm text-muted-foreground mt-1 max-lg:hidden">{t("subtitle")}</p>
        </div>

        {/* Phones/tablets: compact round actions, like the app bar's icon buttons. */}
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setRedeemDialogOpen(true)}
            aria-label={tRedeem("button")}
            className="size-10 rounded-full border-border/60 bg-card text-primary shadow-sm"
          >
            <KeyRound className="size-[18px]" />
          </Button>
          <Button asChild size="icon" className="size-10 rounded-full shadow-sm shadow-primary/25">
            <Link href="/student-dashboard/courses/explore" aria-label={t("exploreAll")}>
              <Compass className="size-[18px]" />
            </Link>
          </Button>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap max-lg:hidden">
          <Button
            variant="outline"
            size="default"
            onClick={() => setRedeemDialogOpen(true)}
            className="gap-2 border-border/80 font-semibold max-sm:h-10 max-sm:flex-auto max-sm:px-3"
          >
            <KeyRound className="size-4 text-primary" />
            <span>{tRedeem("button")}</span>
          </Button>

          <Button
            asChild
            size="default"
            className="gap-2 shadow-xs font-semibold max-sm:h-10 max-sm:flex-auto max-sm:px-3"
          >
            <Link href="/student-dashboard/courses/explore">
              <Compass className="size-4" />
              <span>{t("exploreAll")}</span>
            </Link>
          </Button>
        </div>
      </div>

      <StudentRedeemCodeDialog open={redeemDialogOpen} onOpenChange={setRedeemDialogOpen} />

      {/* Filters (Search & Sort) */}
      <StudentCourseFilters
        searchQuery={searchQuery}
        sortBy={sortBy}
        sortOptions={sortOptions}
        defaultSort={defaultSort}
        onSearchChange={handleSearchChange}
        onSortChange={handleSortChange}
        onResetFilters={handleResetFilters}
        resultCount={totalItems}
      />

      {/* Courses List */}
      {isLoading ? (
        <>
          <div className="space-y-3 lg:hidden sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0">
            {Array.from({ length: 4 }).map((_, index) => (
              <CompactCourseSkeleton key={index} />
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 max-sm:gap-4 max-lg:hidden">
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="flex flex-col bg-card rounded-xl border border-border/60 overflow-hidden shadow-xs"
              >
                <Skeleton className="aspect-video w-full rounded-none" />
                <div className="flex flex-col flex-1 p-4 space-y-3">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                  <div className="pt-2 space-y-1.5 mt-auto">
                    <Skeleton className="h-2 w-full" />
                  </div>
                  <Skeleton className="h-9 w-full rounded-lg mt-3" />
                </div>
              </div>
            ))}
          </div>
        </>
      ) : isInitialEmpty ? (
        <div className="flex flex-col items-center justify-center p-12 max-sm:p-8 text-center bg-card rounded-xl border border-dashed border-border/80">
          <BookOpen className="h-12 w-12 text-muted-foreground/50 mb-3" />
          <h3 className="text-lg font-semibold text-foreground">{tEnrolled("title")}</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-md">{tEnrolled("empty")}</p>
        </div>
      ) : isSearchEmpty ? (
        <div className="flex flex-col items-center justify-center p-12 max-sm:p-8 text-center bg-card rounded-xl border border-dashed border-border/80">
          <BookOpen className="h-12 w-12 text-muted-foreground/50 mb-3" />
          <h3 className="text-lg font-semibold text-foreground">{t("empty.title")}</h3>
          <p className="text-sm text-muted-foreground mt-1 max-w-md">{t("empty.description")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 max-lg:gap-3">
          {courses.map((course, idx) => (
            <StudentEnrolledCourseCard
              key={course.course_id ?? course.enrollment_id ?? course.id ?? `course-${idx}`}
              course={course}
              compactOnMobile
            />
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      <ContentPagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={totalItems}
        startIndex={startIndex}
        itemsPerPage={itemsPerPage}
        showingText={showingText}
        onPageChange={handlePageChange}
        className={cn(totalPages <= 1 && "max-lg:hidden")}
      />
    </div>
  );
}
