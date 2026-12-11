"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { resolveErrorMessage } from "@/lib/api-utils";

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: {
      /**
       * Opt in to the global error toast (localized server message with a
       * translated fallback). Leave unset for mutations whose callers already
       * toast or render their own error, to avoid double-toasting.
       */
      globalErrorToast?: boolean;
    };
  }
}

/**
 * Provider component that initializes and provides the TanStack Query client to the application.
 * Configures default options for queries such as staleTime and retry logic.
 *
 * @param props - Component props containing the children to be wrapped.
 */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("common");
  const genericError = t("genericError");

  // Ensure we only create the client once per session
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Prevent aggressive refetching when switching browser tabs,
            // which makes QA testing much smoother and reduces backend load.
            refetchOnWindowFocus: false,
            // Keep data fresh for 1 minute before refetching behind the scenes
            staleTime: 60 * 1000,
            // Retry failed requests exactly once
            retry: 1,
          },
        },
      }),
  );

  // Global mutation error toast (opt-in via `meta.globalErrorToast`).
  useEffect(() => {
    return queryClient.getMutationCache().subscribe((event) => {
      if (event.type !== "updated" || event.action.type !== "error") return;
      if (!event.mutation.meta?.globalErrorToast) return;
      toast.error(resolveErrorMessage(event.action.error, genericError));
    });
  }, [queryClient, genericError]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
