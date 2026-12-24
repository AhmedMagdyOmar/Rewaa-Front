"use client";

import { Button } from "@/components/ui/button";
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
import { BottomSheet, SheetChipGroup, SheetRadioList } from "@/components/ui/bottom-sheet";
import { ArrowUpDown, GraduationCap, Layers, Search, Tag, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";
import { cn } from "@/lib/utils";
import { ChipScroller, MobileSearchFilterBar } from "./MobileFilterBar";

export interface SortOptionItem {
  value: string;
  label: string;
}

export interface FilterOptionItem {
  id: string | number;
  name: string;
}

interface StudentCourseFiltersProps {
  searchQuery: string;
  sortBy: string;
  sortOptions?: SortOptionItem[];
  defaultSort?: string;
  selectedGradeId?: string | number | null;
  selectedSubjectId?: string | number | null;
  selectedCategory?: string | null;
  grades?: FilterOptionItem[];
  subjects?: FilterOptionItem[];
  categories?: FilterOptionItem[];
  onSearchChange: (search: string) => void;
  onSortChange: (sort: string) => void;
  onGradeChange?: (gradeId: string | null) => void;
  onSubjectChange?: (subjectId: string | null) => void;
  onCategoryChange?: (category: string | null) => void;
  onResetFilters?: () => void;
  /** Number of courses the current filters return, shown on the sheet's "Show" button. */
  resultCount?: number;
}

export function StudentCourseFilters({
  searchQuery,
  sortBy,
  sortOptions = [],
  defaultSort,
  selectedGradeId,
  selectedSubjectId,
  selectedCategory,
  grades = [],
  subjects = [],
  categories = [],
  onSearchChange,
  onSortChange,
  onGradeChange,
  onSubjectChange,
  onCategoryChange,
  onResetFilters,
  resultCount,
}: StudentCourseFiltersProps) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const t = useTranslations("studentDashboard.exploreCoursesPage");

  const effectiveDefaultSort = defaultSort || sortOptions[0]?.value || "latest";
  const currentSortObj = sortOptions.find((o) => o.value === sortBy) || sortOptions[0];

  const isFilterActive =
    searchQuery.trim() !== "" ||
    (Boolean(sortBy) && sortBy !== effectiveDefaultSort) ||
    Boolean(selectedGradeId && selectedGradeId !== "all") ||
    Boolean(selectedSubjectId && selectedSubjectId !== "all") ||
    Boolean(selectedCategory && selectedCategory !== "all");

  const [localSearch, setLocalSearch] = React.useState(searchQuery);
  const [prevSearchQuery, setPrevSearchQuery] = React.useState(searchQuery);

  if (prevSearchQuery !== searchQuery) {
    setPrevSearchQuery(searchQuery);
    setLocalSearch(searchQuery);
  }

  React.useEffect(() => {
    const handler = setTimeout(() => {
      if (localSearch !== searchQuery) {
        onSearchChange(localSearch);
      }
    }, 350);
    return () => clearTimeout(handler);
  }, [localSearch, searchQuery, onSearchChange]);

  // ── Phones/tablets: search with an inline "Filter" button, category chips, and a sheet ──
  const [isSheetOpen, setIsSheetOpen] = React.useState(false);
  const showGrades = Boolean(onGradeChange && grades.length > 0);
  const showSubjects = Boolean(onSubjectChange && subjects.length > 0);
  const hasSheet = showGrades || showSubjects || sortOptions.length > 0;
  // Laptops/desktops: search and filters share one row once it fits (sort only: from xl; with
  // dropdown filters: from 2xl). It still wraps if the row runs out of room.
  const inlineAt: "xl" | "2xl" = showGrades || showSubjects || onCategoryChange ? "2xl" : "xl";

  const activeSheetFilters =
    Number(Boolean(selectedGradeId && selectedGradeId !== "all")) +
    Number(Boolean(selectedSubjectId && selectedSubjectId !== "all")) +
    Number(Boolean(sortBy) && sortBy !== effectiveDefaultSort);
  const categoryChips = [
    { value: "all", label: t("filters.all") },
    ...(categories.length > 0
      ? categories.map((c) => ({ value: String(c.id), label: c.name }))
      : [
          { value: "workshops_training", label: t("filters.workshopsClassification") },
          { value: "revisions", label: t("filters.revisionClassification") },
          { value: "important_topics", label: t("filters.importantTopicsClassification") },
        ]),
  ];

  const mobile = (
    <div className="space-y-3 lg:hidden">
      <MobileSearchFilterBar
        value={localSearch}
        onChange={setLocalSearch}
        onClear={() => {
          setLocalSearch("");
          onSearchChange("");
        }}
        placeholder={t("searchPlaceholderShort")}
        clearLabel={t("clearFilters")}
        filterLabel={t("filters.filterButton")}
        activeCount={activeSheetFilters}
        onOpenFilters={hasSheet ? () => setIsSheetOpen(true) : undefined}
      />
      {onCategoryChange && (
        <ChipScroller
          options={categoryChips}
          value={selectedCategory ? String(selectedCategory) : "all"}
          onChange={(val) => onCategoryChange(val === "all" ? null : val)}
        />
      )}
      {hasSheet && (
        <BottomSheet
          open={isSheetOpen}
          onOpenChange={setIsSheetOpen}
          title={t("filters.sheetTitle")}
          closeLabel={t("filters.close")}
          className="lg:hidden"
          headerAction={
            isFilterActive && onResetFilters ? (
              <button
                type="button"
                onClick={onResetFilters}
                className="cursor-pointer text-sm font-semibold text-primary"
              >
                {t("clearFilters")}
              </button>
            ) : undefined
          }
          footer={
            <Button
              type="button"
              onClick={() => setIsSheetOpen(false)}
              className="h-12 w-full rounded-2xl text-base font-bold shadow-md shadow-primary/25"
            >
              {resultCount !== undefined
                ? t("filters.showResults", { count: resultCount })
                : t("filters.showResultsPlain")}
            </Button>
          }
        >
          <div className="space-y-6 pb-4">
            {showGrades && onGradeChange && (
              <SheetChipGroup
                label={t("filters.gradeLabel")}
                options={[
                  { value: "all", label: t("filters.all") },
                  ...grades.map((g) => ({ value: String(g.id), label: g.name })),
                ]}
                value={selectedGradeId ? String(selectedGradeId) : "all"}
                onChange={(val) => onGradeChange(val === "all" ? null : val)}
              />
            )}
            {showSubjects && onSubjectChange && (
              <SheetChipGroup
                label={t("filters.subjectLabel")}
                options={[
                  { value: "all", label: t("filters.all") },
                  ...subjects.map((s) => ({ value: String(s.id), label: s.name })),
                ]}
                value={selectedSubjectId ? String(selectedSubjectId) : "all"}
                onChange={(val) => onSubjectChange(val === "all" ? null : val)}
              />
            )}
            {sortOptions.length > 0 && (
              <SheetRadioList
                label={t("filters.sortLabel")}
                options={sortOptions}
                value={sortBy || effectiveDefaultSort}
                onChange={onSortChange}
              />
            )}
          </div>
        </BottomSheet>
      )}
    </div>
  );

  return (
    <>
      {mobile}
      <div
        className={cn(
          "bg-card rounded-2xl p-4 sm:p-5 border border-border/80 shadow-xs space-y-4 max-lg:hidden",
          inlineAt === "xl"
            ? "xl:flex xl:flex-wrap xl:items-center xl:gap-3 xl:space-y-0"
            : "2xl:flex 2xl:flex-wrap 2xl:items-center 2xl:gap-3 2xl:space-y-0",
        )}
      >
        {/* ────────────────────────────────────────────────────────────────────────
          Top Row: Landing-style Search Input Box
      ──────────────────────────────────────────────────────────────────────── */}
        <div
          className={cn(
            "relative flex items-center",
            inlineAt === "xl" ? "xl:flex-[1_1_20rem]" : "2xl:flex-[1_1_20rem]",
          )}
        >
          <Search className="absolute start-4 size-5 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="w-full h-12 max-sm:h-11 ps-12 pe-10 rounded-xl bg-muted/40 hover:bg-muted/60 focus:bg-background border border-border/70 focus:border-primary focus:ring-4 focus:ring-primary/10 text-foreground placeholder:text-muted-foreground text-sm sm:text-base font-medium transition-all outline-none"
          />
          {localSearch && (
            <button
              type="button"
              onClick={() => {
                setLocalSearch("");
                onSearchChange("");
              }}
              className="absolute end-3.5 p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              aria-label={t("clearFilters")}
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* ────────────────────────────────────────────────────────────────────────
          Bottom Row: Dropdown Filters & Sort & Reset
      ──────────────────────────────────────────────────────────────────────── */}
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 pt-1",
            inlineAt === "xl" ? "xl:flex-none xl:pt-0" : "2xl:flex-none 2xl:pt-0",
          )}
        >
          <div className="flex flex-wrap items-center gap-2.5 max-sm:grid max-sm:w-full max-sm:grid-cols-2 max-sm:gap-2 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
            {/* Grade / Stage Filter */}
            {onGradeChange && grades.length > 0 && (
              <div className="w-fit max-sm:w-full max-sm:min-w-0">
                <Select
                  value={selectedGradeId ? String(selectedGradeId) : "all"}
                  onValueChange={(val) => onGradeChange(val === "all" ? null : val)}
                >
                  <SelectTrigger className="h-9.5 text-xs sm:text-sm bg-background border-border/80 rounded-xl px-3 font-medium max-sm:h-10 max-sm:w-full">
                    <div className="flex items-center gap-2 truncate">
                      <GraduationCap className="size-4 text-muted-foreground shrink-0" />
                      <SelectValue placeholder={t("filters.allGrades")} />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("filters.allGrades")}</SelectItem>
                    {grades.map((grade) => (
                      <SelectItem key={grade.id} value={String(grade.id)}>
                        {grade.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Subject Filter */}
            {onSubjectChange && subjects.length > 0 && (
              <div className="w-fit max-sm:w-full max-sm:min-w-0">
                <Select
                  value={selectedSubjectId ? String(selectedSubjectId) : "all"}
                  onValueChange={(val) => onSubjectChange(val === "all" ? null : val)}
                >
                  <SelectTrigger className="h-9.5 text-xs sm:text-sm bg-background border-border/80 rounded-xl px-3 font-medium max-sm:h-10 max-sm:w-full">
                    <div className="flex items-center gap-2 truncate">
                      <Layers className="size-4 text-muted-foreground shrink-0" />
                      <SelectValue placeholder={t("filters.allSubjects")} />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("filters.allSubjects")}</SelectItem>
                    {subjects.map((subject) => (
                      <SelectItem key={subject.id} value={String(subject.id)}>
                        {subject.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Classification / Category Filter */}
            {onCategoryChange && (
              <div className="w-fit max-sm:w-full max-sm:min-w-0">
                <Select
                  value={selectedCategory ? String(selectedCategory) : "all"}
                  onValueChange={(val) => onCategoryChange(val === "all" ? null : val)}
                >
                  <SelectTrigger className="h-9.5 text-xs sm:text-sm bg-background border-border/80 rounded-xl px-3 font-medium max-sm:h-10 max-sm:w-full">
                    <div className="flex items-center gap-2 truncate">
                      <Tag className="size-4 text-muted-foreground shrink-0" />
                      <SelectValue placeholder={t("filters.allClassifications")} />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("filters.allClassifications")}</SelectItem>
                    {categories.length > 0 ? (
                      categories.map((cat) => (
                        <SelectItem key={cat.id} value={String(cat.id)}>
                          {cat.name}
                        </SelectItem>
                      ))
                    ) : (
                      <>
                        <SelectItem value="workshops_training">
                          {t("filters.workshopsClassification")}
                        </SelectItem>
                        <SelectItem value="revisions">
                          {t("filters.revisionClassification")}
                        </SelectItem>
                        <SelectItem value="important_topics">
                          {t("filters.importantTopicsClassification")}
                        </SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Sort Menu */}
            {sortOptions.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 h-9.5 text-xs sm:text-sm rounded-xl border-border/80 font-medium px-3 max-sm:h-10 max-sm:w-full"
                  >
                    <ArrowUpDown className="size-3.5 text-muted-foreground" />
                    <span>{currentSortObj?.label || sortBy}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align={isAr ? "start" : "end"} className="w-52">
                  {sortOptions.map((opt) => (
                    <DropdownMenuItem
                      key={opt.value}
                      onClick={() => onSortChange(opt.value)}
                      className={sortBy === opt.value ? "font-semibold bg-accent/60" : ""}
                    >
                      {opt.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {/* Clear Filters Button */}
          {isFilterActive && onResetFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              className="text-muted-foreground hover:text-foreground hover:bg-muted text-xs sm:text-sm h-9.5 px-3 rounded-xl gap-1.5 transition-colors max-sm:w-full"
            >
              <X className="size-3.5" />
              <span>{t("clearFilters")}</span>
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
