"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { AlertDialog as AlertDialogPrimitive } from "radix-ui";
import type { ReactNode } from "react";

interface ConfirmSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel: ReactNode;
  cancelLabel: ReactNode;
  onConfirm: () => void;
  /** While true the confirm button spins and the sheet cannot be dismissed. */
  pending?: boolean;
  pendingLabel?: ReactNode;
  /** "destructive" paints the confirm button and the icon red (logout, delete…). */
  tone?: "default" | "destructive";
  icon?: ReactNode;
  /** Extra content between the text and the buttons (counts, warnings…). */
  children?: ReactNode;
}

/**
 * A confirmation that asks before an action that is hard to undo. On phones it is a native
 * bottom sheet (grab handle, slides up, buttons stacked full width within thumb reach); from
 * the `sm` breakpoint it is a small centred card. A tap on the backdrop, Escape and the cancel
 * button all close it, except while the action is pending.
 */
export function ConfirmSheet({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  pending = false,
  pendingLabel,
  tone = "default",
  icon,
  children,
}: ConfirmSheetProps) {
  const destructive = tone === "destructive";
  return (
    <AlertDialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
    >
      <AlertDialogPrimitive.Portal>
        {/* AlertDialog ignores outside taps by design; closing on the backdrop matches every
            other sheet in the app. Nothing closes while the action is running. */}
        <AlertDialogPrimitive.Overlay
          className="bottom-sheet-overlay fixed inset-0 z-50"
          onClick={() => {
            if (!pending) onOpenChange(false);
          }}
        />
        <AlertDialogPrimitive.Content
          className={cn(
            "confirm-sheet bottom-sheet fixed inset-x-0 bottom-0 z-50 rounded-t-[1.75rem] bg-popover px-5 pt-3 pb-[max(env(safe-area-inset-bottom),1.25rem)] text-popover-foreground shadow-2xl outline-none",
            "sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-full sm:max-w-sm sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6",
          )}
        >
          <span
            aria-hidden
            className="mx-auto mb-5 block h-1.5 w-10 rounded-full bg-muted-foreground/25 sm:hidden"
          />
          <div className="flex flex-col items-center gap-2 text-center">
            {icon && (
              <span
                className={cn(
                  "mb-1 flex size-12 items-center justify-center rounded-2xl [&_svg]:size-6",
                  destructive ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary",
                )}
              >
                {icon}
              </span>
            )}
            <AlertDialogPrimitive.Title className="text-lg font-bold">
              {title}
            </AlertDialogPrimitive.Title>
            {description && (
              <AlertDialogPrimitive.Description className="text-sm leading-relaxed text-muted-foreground">
                {description}
              </AlertDialogPrimitive.Description>
            )}
          </div>
          {children}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
            <Button
              type="button"
              onClick={onConfirm}
              disabled={pending}
              className={cn(
                "h-12 w-full rounded-2xl text-base font-bold sm:h-10 sm:flex-1 sm:rounded-xl sm:text-sm",
                destructive && "bg-destructive text-white hover:bg-destructive/90",
              )}
            >
              {pending && <Loader2 className="animate-spin" />}
              {pending && pendingLabel ? pendingLabel : confirmLabel}
            </Button>
            <AlertDialogPrimitive.Cancel asChild>
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                className="h-12 w-full rounded-2xl text-base font-semibold sm:h-10 sm:flex-1 sm:rounded-xl sm:text-sm"
              >
                {cancelLabel}
              </Button>
            </AlertDialogPrimitive.Cancel>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPrimitive.Portal>
    </AlertDialogPrimitive.Root>
  );
}
