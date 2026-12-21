"use client";

import { Check, Info, Loader2, TriangleAlert, X } from "lucide-react";
import { Toaster } from "sonner";

/**
 * App-wide toasts: a white card with a tinted icon badge and a countdown bar in the toast's
 * color. The look lives in globals.css ("Toasts"), so every toast.success/error/... call
 * picks it up without changes.
 */
export function AppToaster() {
  return (
    <Toaster
      position="top-center"
      duration={4000}
      gap={10}
      offset={16}
      mobileOffset={12}
      icons={{
        success: <Check strokeWidth={3} />,
        error: <X strokeWidth={3} />,
        warning: <TriangleAlert strokeWidth={2.5} />,
        info: <Info strokeWidth={2.5} />,
        loading: <Loader2 className="animate-spin" />,
      }}
    />
  );
}
