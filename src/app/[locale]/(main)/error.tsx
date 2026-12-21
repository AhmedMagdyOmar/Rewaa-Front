"use client";

import { startTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";

/**
 * Global error boundary component for the application.
 * Logs errors and provides a way for the user to recover by retrying.
 *
 * @param props - Component props containing the error object and a reset function.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("error");
  const router = useRouter();

  // Errors thrown while rendering on the server (e.g. the backend was briefly unreachable)
  // only clear after the server renders again, so refresh before resetting the boundary.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  useEffect(() => {
    // Log the error to an error reporting service (e.g., Sentry) later
    console.error(error);
  }, [error]);

  return (
    <div className="flex h-[70vh] flex-col items-center justify-center space-y-4 text-center px-4">
      <h1 className="text-3xl font-bold tracking-tight">{t("title")}</h1>
      <p className="text-muted-foreground">{t("description")}</p>
      <Button onClick={retry} variant="default">
        {t("tryAgain")}
      </Button>
    </div>
  );
}
