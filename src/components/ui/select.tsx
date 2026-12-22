"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { ChevronDownIcon, CheckIcon, ChevronUpIcon } from "lucide-react";
import { useLocale } from "next-intl";

import { cn } from "@/lib/utils";
import { useBottomBarCollisionPadding } from "@/hooks/use-bottom-bar-clearance";

function Select({ ...props }: React.ComponentProps<typeof SelectPrimitive.Root>) {
  const locale = useLocale();

  return (
    <SelectPrimitive.Root data-slot="select" dir={locale === "ar" ? "rtl" : "ltr"} {...props} />
  );
}

function SelectGroup({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Group>) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={cn("scroll-my-1 p-1", className)}
      {...props}
    />
  );
}

function SelectValue({ ...props }: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
  size?: "sm" | "default";
}) {
  const locale = useLocale();
  const isRTL = locale === "ar";

  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      dir={isRTL ? "rtl" : "ltr"}
      className={cn(
        "flex w-full items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent py-2 px-2.5 text-sm whitespace-nowrap transition-colors outline-none select-none",
        "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
        "data-placeholder:text-muted-foreground",
        "data-[size=default]:h-8 data-[size=sm]:h-7",
        "data-[size=sm]:rounded-[min(var(--radius-md),10px)]",
        "*:data-[slot=select-value]:line-clamp-1",
        "*:data-[slot=select-value]:flex",
        "*:data-[slot=select-value]:items-center",
        "*:data-[slot=select-value]:gap-1.5",
        "[&_svg]:pointer-events-none",
        "[&_svg]:shrink-0",
        "[&_svg:not([class*='size-'])]:size-4",

        // RTL/LTR text alignment
        isRTL ? "text-right" : "text-left",

        className,
      )}
      {...props}
    >
      {children}

      <SelectPrimitive.Icon asChild>
        <ChevronDownIcon className="pointer-events-none size-4 shrink-0 text-muted-foreground" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({
  className,
  children,
  position = "popper",
  align = "center",
  collisionPadding,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content>) {
  const locale = useLocale();
  const padding = useBottomBarCollisionPadding(collisionPadding);
  const isRTL = locale === "ar";

  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        data-align-trigger={position === "item-aligned"}
        dir={isRTL ? "rtl" : "ltr"}
        className={cn(
          "relative z-50 max-h-(--radix-select-content-available-height)",
          "min-w-36",
          "origin-(--radix-select-content-transform-origin)",
          "overflow-x-hidden overflow-y-auto",
          "rounded-lg bg-popover text-popover-foreground",
          "shadow-md ring-1 ring-foreground/10",
          "duration-100",

          "data-[align-trigger=true]:animate-none",
          "data-[side=bottom]:slide-in-from-top-2",
          "data-[side=left]:slide-in-from-right-2",
          "data-[side=right]:slide-in-from-left-2",
          "data-[side=top]:slide-in-from-bottom-2",

          "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95",
          "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",

          position === "popper" && [
            "data-[side=bottom]:translate-y-1",
            isRTL
              ? "data-[side=left]:translate-x-1 data-[side=right]:-translate-x-1"
              : "data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1",
            "data-[side=top]:-translate-y-1",
          ],

          className,
        )}
        position={position}
        align={align}
        collisionPadding={padding}
        {...props}
      >
        <SelectScrollUpButton />

        <SelectPrimitive.Viewport
          data-position={position}
          className={cn(
            "p-1",
            "data-[position=popper]:h-(--radix-select-content-available-height)",
            "data-[position=popper]:w-full",
            "data-[position=popper]:min-w-(--radix-select-trigger-width)",
          )}
        >
          {children}
        </SelectPrimitive.Viewport>

        <SelectScrollDownButton />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

function SelectLabel({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Label>) {
  const locale = useLocale();

  return (
    <SelectPrimitive.Label
      data-slot="select-label"
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={cn(
        "px-1.5 py-1 text-xs text-muted-foreground",
        locale === "ar" ? "text-right" : "text-left",
        className,
      )}
      {...props}
    />
  );
}

function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
  const locale = useLocale();
  const isRTL = locale === "ar";

  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      dir={isRTL ? "rtl" : "ltr"}
      className={cn(
        "relative flex w-full cursor-default items-center gap-1.5",
        "rounded-md py-2",
        "text-sm outline-hidden select-none",
        "focus:bg-accent focus:text-accent-foreground",
        "not-data-[variant=destructive]:focus:**:text-accent-foreground",
        "data-disabled:pointer-events-none data-disabled:opacity-50",
        "[&_svg]:pointer-events-none",
        "[&_svg]:shrink-0",
        "[&_svg:not([class*='size-'])]:size-4",
        "*:[span]:last:flex",
        "*:[span]:last:items-center",
        "*:[span]:last:gap-2",

        // Reserve space for the check icon on the correct side
        isRTL ? "pl-8 pr-1.5 text-right" : "pr-8 pl-1.5 text-left",

        className,
      )}
      {...props}
    >
      <span
        className={cn(
          "pointer-events-none absolute flex size-4 items-center justify-center",
          isRTL ? "left-2" : "right-2",
        )}
      >
        <SelectPrimitive.ItemIndicator>
          <CheckIcon className="pointer-events-none" />
        </SelectPrimitive.ItemIndicator>
      </span>

      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("pointer-events-none -mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  );
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
  const locale = useLocale();

  return (
    <SelectPrimitive.ScrollUpButton
      data-slot="select-scroll-up-button"
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={cn(
        "z-10 flex cursor-default items-center justify-center",
        "bg-popover py-1",
        "[&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      <ChevronUpIcon />
    </SelectPrimitive.ScrollUpButton>
  );
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
  const locale = useLocale();

  return (
    <SelectPrimitive.ScrollDownButton
      data-slot="select-scroll-down-button"
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={cn(
        "z-10 flex cursor-default items-center justify-center",
        "bg-popover py-1",
        "[&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      <ChevronDownIcon />
    </SelectPrimitive.ScrollDownButton>
  );
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
