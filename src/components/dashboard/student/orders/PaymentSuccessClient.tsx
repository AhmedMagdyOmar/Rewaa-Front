"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/routing";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  Home,
  BookOpen,
  Sparkles,
  GraduationCap,
  Clock,
  FileText,
  Hourglass,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { MobileActionBar, useMobileActionScreen } from "@/components/ui/mobile-action-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentOrder } from "@/hooks/use-student-orders";
import { cn } from "@/lib/utils";
import type { BackendOrder } from "@/types/api-contracts";

export function PaymentSuccessClient() {
  const searchParams = useSearchParams();
  const isPending = searchParams.get("status") === "pending";
  const orderId = searchParams.get("order_id");

  return (
    <>
      <PaymentSuccessMobile isPending={isPending} orderId={orderId} />
      <div className="max-lg:hidden">
        <PaymentSuccessDesktop isPending={isPending} orderId={orderId} />
      </div>
    </>
  );
}

function PaymentSuccessDesktop({
  isPending,
  orderId,
}: {
  isPending: boolean;
  orderId: string | null;
}) {
  const t = useTranslations("studentOrders.paymentSuccess");

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12 max-sm:px-0 max-sm:py-8">
      <div className="w-full max-w-md text-center space-y-8">
        {/* Animated icon */}
        <div className="relative flex items-center justify-center">
          {/* Glow ring */}
          <div
            className={`absolute size-40 rounded-full animate-ping [animation-duration:2.5s] ${
              isPending ? "bg-amber-500/10" : "bg-emerald-500/10"
            }`}
          />
          <div
            className={`absolute size-32 rounded-full ${
              isPending ? "bg-amber-500/15" : "bg-emerald-500/15"
            }`}
          />
          <div
            className={`relative flex items-center justify-center size-24 rounded-full border-2 shadow-xl ${
              isPending
                ? "bg-amber-500/20 border-amber-500/30 shadow-amber-500/10"
                : "bg-emerald-500/20 border-emerald-500/30 shadow-emerald-500/10"
            }`}
          >
            {isPending ? (
              <Clock className="size-12 text-amber-500 animate-pulse" strokeWidth={1.5} />
            ) : (
              <CheckCircle2 className="size-12 text-emerald-500" strokeWidth={1.5} />
            )}
          </div>
          {/* Sparkles decoration */}
          {!isPending && (
            <>
              <Sparkles className="absolute top-0 right-6 size-5 text-emerald-400 opacity-60 animate-pulse" />
              <Sparkles className="absolute bottom-2 left-4 size-4 text-emerald-300 opacity-40 animate-pulse [animation-delay:0.5s]" />
            </>
          )}
        </div>

        {/* Heading */}
        <div className="space-y-3">
          <div
            className={`flex items-center justify-center gap-2 ${
              isPending ? "text-amber-600 dark:text-amber-400" : "text-emerald-600"
            }`}
          >
            {isPending ? <Clock className="size-5" /> : <GraduationCap className="size-5" />}
            <span className="text-sm font-medium uppercase tracking-widest">
              {isPending ? t("pendingBadge") : t("badge")}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight leading-snug">
            {isPending ? t("pendingTitle") : t("title")}
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base leading-relaxed max-w-sm mx-auto">
            {isPending ? t("pendingSubtitle") : t("subtitle")}
          </p>
        </div>

        {/* Divider */}
        <div className="relative flex items-center gap-4">
          <div className="h-px flex-1 bg-border/60" />
          <span className="text-xs text-muted-foreground font-medium">{t("nextSteps")}</span>
          <div className="h-px flex-1 bg-border/60" />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          {isPending ? (
            <Button
              asChild
              className="flex-1 h-12 text-base font-semibold gap-2 shadow-md max-sm:flex-none"
            >
              <Link
                href={
                  orderId ? `/student-dashboard/orders/${orderId}` : "/student-dashboard/orders"
                }
                id="go-to-order-btn"
              >
                <FileText className="size-5" />
                {orderId ? t("viewOrderDetail") : t("viewAllOrders")}
              </Link>
            </Button>
          ) : (
            <Button
              asChild
              className="flex-1 h-12 text-base font-semibold gap-2 shadow-md max-sm:flex-none"
            >
              <Link href="/student-dashboard/courses" id="go-to-courses-btn">
                <BookOpen className="size-5" />
                {t("goToCourses")}
              </Link>
            </Button>
          )}

          <Button
            asChild
            variant="outline"
            className="flex-1 h-12 text-base font-medium gap-2 max-sm:flex-none"
          >
            <Link href="/" id="go-to-home-btn">
              <Home className="size-5" />
              {t("goToHome")}
            </Link>
          </Button>
        </div>

        {/* Orders link */}
        <p className="text-sm text-muted-foreground">
          {t("viewOrdersPrefix")}{" "}
          <Link
            href="/student-dashboard/orders"
            className="text-primary underline underline-offset-4 hover:opacity-80 transition-opacity font-medium"
            id="view-orders-link"
          >
            {t("viewOrdersLink")}
          </Link>
        </p>
      </div>
    </div>
  );
}

/**
 * Phones/tablets: the outcome, what was bought and what happens next, with the next step
 * pinned at the bottom in place of the tab bar.
 */
function PaymentSuccessMobile({
  isPending: pendingParam,
  orderId,
}: {
  isPending: boolean;
  orderId: string | null;
}) {
  const t = useTranslations("studentOrders.paymentSuccess");
  const tm = useTranslations("studentOrders.paymentSuccess.mobile");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  useMobileActionScreen();

  const { data: order, isLoading } = useStudentOrder(orderId ?? undefined);
  // A receipt that was approved meanwhile is no longer pending.
  const isPending = pendingParam && order?.status !== "paid";
  const items = order?.items ?? [];
  const singleCourseId = items.length === 1 ? items[0].course_id : null;

  const text = (field?: Record<string, string> | null) =>
    field ? field[locale] || field.ar || field.en || Object.values(field)[0] || "" : "";
  const currency = (code?: string | null) =>
    !code || code === "EGP" ? tCommon("egp") : code === "SAR" ? tCommon("sar") : code;
  const amount = (value: number | string | null | undefined) =>
    Number(value ?? 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const orderHref = orderId ? `/student-dashboard/orders/${orderId}` : "/student-dashboard/orders";
  const learnHref = singleCourseId
    ? `/student-dashboard/courses/${singleCourseId}`
    : "/student-dashboard/courses";

  const steps = [
    { label: tm("steps.sent"), state: "done" as const },
    { label: tm("steps.review"), hint: tm("steps.reviewHint"), state: "current" as const },
    { label: tm("steps.activate"), state: "next" as const },
  ];

  return (
    <div className="space-y-5 lg:hidden sm:mx-auto sm:max-w-xl sm:pt-6">
      {/* Outcome */}
      <div className="flex flex-col items-center px-2 pt-4 text-center">
        <div className="relative flex size-28 items-center justify-center">
          <span
            className={cn(
              "absolute inset-0 rounded-full",
              isPending ? "bg-amber-500/10" : "bg-emerald-500/10",
            )}
          />
          <span
            className={cn(
              "absolute inset-3 rounded-full",
              isPending ? "bg-amber-500/15" : "bg-emerald-500/15",
            )}
          />
          <span
            className={cn(
              "relative flex size-16 items-center justify-center rounded-full text-white shadow-lg",
              isPending
                ? "bg-amber-500 shadow-amber-500/30"
                : "bg-emerald-500 shadow-emerald-500/30",
            )}
          >
            {isPending ? (
              <Hourglass className="size-7" strokeWidth={2.25} />
            ) : (
              <Check className="size-8" strokeWidth={3} />
            )}
          </span>
        </div>
        <h1 className="mt-4 text-[22px] leading-snug font-extrabold text-foreground sm:text-2xl">
          {isPending ? tm("pendingTitle") : tm("title")}
        </h1>
        <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-muted-foreground">
          {isPending ? tm("pendingSubtitle") : tm("subtitle")}
        </p>
      </div>

      {/* The order */}
      {orderId && isLoading ? (
        <div className="space-y-3 rounded-3xl bg-card p-4 shadow-sm">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-14 w-full rounded-2xl" />
        </div>
      ) : order ? (
        <OrderSummary
          order={order}
          isPending={isPending}
          text={text}
          currency={currency(order.currency_code)}
          amount={amount}
          label={tm("order", { number: order.order_number })}
          totalLabel={isPending ? tm("totalPending") : tm("totalPaid")}
        />
      ) : null}

      {/* What happens to a receipt */}
      {isPending && (
        <section className="rounded-3xl bg-card p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-bold text-foreground">{t("nextSteps")}</h2>
          <ol>
            {steps.map((step, i) => (
              <li key={step.label} className="relative flex gap-3 pb-4 last:pb-0">
                {i < steps.length - 1 && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute start-[13px] top-8 bottom-1 w-0.5 rounded-full",
                      step.state === "done" ? "bg-emerald-500/40" : "bg-border",
                    )}
                  />
                )}
                <span
                  className={cn(
                    "relative flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    step.state === "done" && "bg-emerald-500 text-white",
                    step.state === "current" &&
                      "bg-amber-500/15 text-amber-600 ring-2 ring-amber-500/40 dark:text-amber-400",
                    step.state === "next" && "bg-muted text-muted-foreground",
                  )}
                >
                  {step.state === "done" ? (
                    <Check className="size-4" strokeWidth={3} />
                  ) : step.state === "current" ? (
                    <Clock className="size-3.5" />
                  ) : (
                    i + 1
                  )}
                </span>
                <div className="min-w-0 pt-1">
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      step.state === "next" ? "text-muted-foreground" : "text-foreground",
                    )}
                  >
                    {step.label}
                  </p>
                  {step.hint && (
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {step.hint}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {!orderId && (
        <p className="text-center text-sm text-muted-foreground">
          {t("viewOrdersPrefix")}{" "}
          <Link href="/student-dashboard/orders" className="font-semibold text-primary">
            {t("viewOrdersLink")}
          </Link>
        </p>
      )}

      <MobileActionBar>
        <Button asChild variant="outline" size="icon" className="size-12 shrink-0 rounded-2xl">
          <Link href="/" aria-label={t("goToHome")}>
            <Home className="size-5" />
          </Link>
        </Button>
        {isPending ? (
          <Button asChild className="h-12 flex-1 gap-2 rounded-2xl text-[15px] font-bold">
            <Link href={orderHref}>
              <FileText className="size-4" />
              {orderId ? t("viewOrderDetail") : t("viewAllOrders")}
            </Link>
          </Button>
        ) : (
          <Button
            asChild
            className="h-12 flex-1 gap-2 rounded-2xl text-[15px] font-bold shadow-md shadow-primary/25"
          >
            <Link href={learnHref}>
              <Play className="size-4 fill-current rtl:rotate-180" />
              {singleCourseId ? tm("startLearning") : t("goToCourses")}
            </Link>
          </Button>
        )}
      </MobileActionBar>
    </div>
  );
}

/** The courses in the order (links once they are open) and what was paid. */
function OrderSummary({
  order,
  isPending,
  text,
  currency,
  amount,
  label,
  totalLabel,
}: {
  order: BackendOrder;
  isPending: boolean;
  text: (field?: Record<string, string> | null) => string;
  currency: string;
  amount: (value: number | string | null | undefined) => string;
  label: string;
  totalLabel: string;
}) {
  const items = order.items ?? [];
  const paid = Number(order.paid_amount) > 0 ? order.paid_amount : order.total_amount;
  return (
    <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
      <p className="px-4 pt-4 pb-1 text-xs font-semibold text-muted-foreground">{label}</p>
      <ul className="divide-y divide-border/60">
        {items.map((item) => {
          const row = (
            <>
              <span
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-2xl",
                  isPending ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary",
                )}
              >
                <BookOpen className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  dir="auto"
                  className="line-clamp-2 text-sm leading-snug font-bold text-foreground"
                >
                  {text(item.course_title)}
                </span>
                {item.instructor_name && (
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {item.instructor_name}
                  </span>
                )}
              </span>
              {!isPending && (
                <ChevronLeft className="size-5 shrink-0 text-muted-foreground/70 ltr:rotate-180" />
              )}
            </>
          );
          return (
            <li key={item.id}>
              {isPending ? (
                <div className="flex items-center gap-3 px-4 py-3">{row}</div>
              ) : (
                <Link
                  href={`/student-dashboard/courses/${item.course_id}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors active:bg-muted/60"
                >
                  {row}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex items-baseline justify-between gap-3 border-t border-border/60 bg-muted/40 px-4 py-3">
        <span className="text-sm font-semibold text-muted-foreground">{totalLabel}</span>
        <span className="text-lg font-extrabold text-foreground tabular-nums">
          {amount(isPending ? order.total_amount : paid)}{" "}
          <span className="text-xs font-semibold text-muted-foreground">{currency}</span>
        </span>
      </div>
    </section>
  );
}
