"use client";

import { cn } from "@/lib/utils";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Phones/tablets: one rounded search field with the "Filter" button inside it. The button
 * carries a badge with the number of active filters and opens the filter sheet.
 */
export function MobileSearchFilterBar({
  value,
  onChange,
  onClear,
  placeholder,
  clearLabel,
  filterLabel,
  activeCount,
  onOpenFilters,
}: {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  placeholder: string;
  clearLabel: string;
  filterLabel: string;
  activeCount: number;
  /** Leave out when there is nothing to filter: the field becomes a plain search. */
  onOpenFilters?: () => void;
}) {
  return (
    <div className="relative flex items-center">
      <Search className="pointer-events-none absolute start-4 size-5 text-muted-foreground" />
      <input
        type="search"
        enterKeyHint="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          "h-12 w-full rounded-2xl border border-border/60 bg-card ps-12 text-sm font-medium text-foreground shadow-sm outline-none transition-all placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-primary/10 [&::-webkit-search-cancel-button]:hidden",
          onOpenFilters ? "pe-[7.5rem]" : "pe-10",
        )}
      />
      <div className="absolute end-1.5 flex items-center gap-1">
        {value && (
          <button
            type="button"
            onClick={onClear}
            aria-label={clearLabel}
            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
        {onOpenFilters && (
          <button
            type="button"
            onClick={onOpenFilters}
            className={cn(
              "relative flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors",
              activeCount > 0
                ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                : "bg-primary/10 text-primary hover:bg-primary/15",
            )}
          >
            <SlidersHorizontal className="size-4" />
            {filterLabel}
            {activeCount > 0 && (
              <span className="flex size-5 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-primary tabular-nums">
                {activeCount}
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/** A single row of chips that scrolls sideways (quick category or tab picker). */
export function ChipScroller<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: Array<{ value: T; label: ReactNode; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:-mx-6 sm:px-6",
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-[13px] font-semibold whitespace-nowrap transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                : "border-border/70 bg-card text-foreground/80 hover:border-primary/40",
            )}
          >
            {opt.label}
            {opt.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 text-[11px] tabular-nums",
                  active ? "bg-white/20" : "bg-muted text-muted-foreground",
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
