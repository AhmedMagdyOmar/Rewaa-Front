"use client";

import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import type { ReactNode } from "react";

interface BottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** Small text under the title. */
  description?: ReactNode;
  /** Extra control at the start of the header row, next to the close button (e.g. "Clear"). */
  headerAction?: ReactNode;
  /** Pinned under the scrolling body, above the home indicator. */
  footer?: ReactNode;
  closeLabel: string;
  children: ReactNode;
  className?: string;
}

/**
 * The app's native-style bottom sheet: grab handle, title row with a round close button,
 * a body that scrolls on its own and an optional footer that stays within thumb reach.
 * A tap on the backdrop, Escape or the close button dismisses it.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  headerAction,
  footer,
  closeLabel,
  children,
  className,
}: BottomSheetProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="bottom-sheet-overlay fixed inset-0 z-50" />
        <DialogPrimitive.Content
          // A touch sheet should not open with a focus ring on its close button.
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            "bottom-sheet fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-t-[1.75rem] bg-popover text-popover-foreground shadow-2xl outline-none",
            className,
          )}
        >
          <span
            aria-hidden
            className="mx-auto mt-3 mb-2 block h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/25"
          />
          <div className="flex shrink-0 items-center gap-3 px-5 pb-3">
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="text-lg font-bold text-foreground">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="text-xs text-muted-foreground">
                  {description}
                </DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">
                  {title}
                </DialogPrimitive.Description>
              )}
            </div>
            {headerAction}
            <DialogPrimitive.Close
              aria-label={closeLabel}
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border/60 bg-card text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-4" />
            </DialogPrimitive.Close>
          </div>
          <div
            className={cn(
              "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5",
              !footer && "pb-[max(env(safe-area-inset-bottom),1.25rem)]",
            )}
          >
            {children}
          </div>
          {footer && (
            <div className="shrink-0 border-t border-border/50 px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
              {footer}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** A wrapping row of pill-shaped single-choice chips, used inside filter sheets. */
export function SheetChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: ReactNode;
  options: Array<{ value: T; label: ReactNode }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-bold text-foreground">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                "min-h-9 cursor-pointer rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                  : "border-border/70 bg-card text-foreground/80 hover:border-primary/40",
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** A list of radio rows (sort order) inside a filter sheet. */
export function SheetRadioList<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: ReactNode;
  options: Array<{ value: T; label: ReactNode }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-bold text-foreground">{label}</legend>
      <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                "flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 border-b border-border/50 px-4 text-start text-sm transition-colors last:border-b-0",
                active ? "font-bold text-primary" : "text-foreground/90 hover:bg-muted/40",
              )}
            >
              <span>{opt.label}</span>
              <span
                aria-hidden
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                  active ? "border-primary" : "border-muted-foreground/30",
                )}
              >
                {active && <span className="size-2.5 rounded-full bg-primary" />}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
