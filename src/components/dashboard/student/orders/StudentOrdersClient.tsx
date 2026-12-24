"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import {
  ShoppingBag,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Search,
  Hourglass,
  ChevronLeft,
  ChevronRight,
  Compass,
  X,
} from "lucide-react";
import {
  ChipScroller,
  MobileSearchFilterBar,
} from "@/components/dashboard/student/MobileFilterBar";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudentOrders } from "@/hooks/use-student-orders";
import type { BackendOrder, BackendOrderStatus } from "@/types/api-contracts";

export function StudentOrdersClient() {
  const locale = useLocale();

  const t = useTranslations("studentOrders.list");
  const tStatus = useTranslations("studentOrders.status");
  const tCommon = useTranslations("common");
  const tm = useTranslations("studentOrders.list.mobile");

  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = React.useState<string>("");
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data, isLoading, isError, refetch } = useStudentOrders({
    status: statusFilter === "all" ? undefined : (statusFilter as BackendOrderStatus),
    search: debouncedSearch.trim() || undefined,
    page,
  });

  const orders = data?.orders ?? [];
  const lastPage = data?.pagination?.last_page ?? 1;
  const isFiltered = statusFilter !== "all" || debouncedSearch.trim() !== "";

  const changeStatus = (value: string) => {
    setStatusFilter(value);
    setPage(1);
  };
  const clearFilters = () => {
    setSearchQuery("");
    setDebouncedSearch("");
    changeStatus("all");
  };
  const changePage = (next: number) => {
    setPage(next);
    window.scrollTo({ top: 0 });
  };

  const resolveTranslation = (field?: Record<string, string> | string | null): string => {
    if (!field) return "";
    if (typeof field === "string") return field;
    return field[locale] || field.ar || field.en || Object.values(field)[0] || "";
  };

  const currencyLabel = (code?: string | null) =>
    !code || code === "EGP" ? tCommon("egp") : code === "SAR" ? tCommon("sar") : code;
  const amount = (value: number | string | null | undefined) =>
    Number(value ?? 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const day = (iso?: string | null) => {
    if (!iso) return "";
    const date = new Date(iso);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleDateString(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };
  const statusTone = (status: BackendOrderStatus) =>
    status === "paid"
      ? { tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", icon: CheckCircle2 }
      : status === "under_review"
        ? { tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300", icon: Hourglass }
        : status === "rejected" || status === "cancelled"
          ? { tone: "bg-destructive/10 text-destructive", icon: XCircle }
          : { tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300", icon: Clock };
  const statusLabel = (status: BackendOrderStatus) =>
    tStatus.has(status as Parameters<typeof tStatus.has>[0])
      ? tStatus(status as Parameters<typeof tStatus>[0])
      : status;
  const statusChips = [
    { value: "all", label: tm("all") },
    { value: "awaiting_payment", label: tStatus("awaiting_payment") },
    { value: "under_review", label: tStatus("under_review") },
    { value: "paid", label: tStatus("paid") },
    { value: "rejected", label: tStatus("rejected") },
    { value: "cancelled", label: tStatus("cancelled") },
  ];

  // The API sends 15 orders at a time.
  const pager = !isLoading && !isError && lastPage > 1 && (
    <nav className="flex items-center justify-between gap-3">
      <Button
        variant="outline"
        className="h-10 gap-1 rounded-xl px-3.5 text-xs font-semibold lg:h-9"
        disabled={page <= 1}
        onClick={() => changePage(page - 1)}
      >
        <ChevronLeft className="size-4 rtl:rotate-180" />
        {t("pagination.previous")}
      </Button>
      <span className="text-xs font-medium text-muted-foreground tabular-nums">
        {t("pagination.page", { page, total: lastPage })}
      </span>
      <Button
        variant="outline"
        className="h-10 gap-1 rounded-xl px-3.5 text-xs font-semibold lg:h-9"
        disabled={page >= lastPage}
        onClick={() => changePage(page + 1)}
      >
        {t("pagination.next")}
        <ChevronRight className="size-4 rtl:rotate-180" />
      </Button>
    </nav>
  );

  const errorState = (
    <div className="rounded-3xl border border-destructive/30 bg-destructive/5 p-6 text-center lg:p-10">
      <AlertCircle className="mx-auto mb-3 size-10 text-destructive" />
      <h3 className="mb-1 font-semibold">{t("errorTitle")}</h3>
      <p className="mb-4 text-sm text-muted-foreground">{t("errorDesc")}</p>
      <Button variant="outline" className="h-11 rounded-2xl" onClick={() => refetch()}>
        {tCommon("refresh")}
      </Button>
    </div>
  );

  // "No orders yet" is only true when nothing is being filtered out.
  const emptyState = (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-border/70 px-4 py-14 text-center lg:py-20">
      {isFiltered ? (
        <>
          <Search className="mb-3 size-12 text-muted-foreground/40" />
          <h3 className="text-base font-semibold">{t("noMatchTitle")}</h3>
          <p className="mt-1 mb-5 max-w-sm text-sm text-muted-foreground">{t("noMatchDesc")}</p>
          <Button variant="outline" className="h-11 rounded-2xl px-5" onClick={clearFilters}>
            {t("clearFilters")}
          </Button>
        </>
      ) : (
        <>
          <ShoppingBag className="mb-3 size-12 text-muted-foreground/40" />
          <h3 className="text-base font-semibold">{t("emptyTitle")}</h3>
          <p className="mt-1 mb-5 max-w-sm text-sm text-muted-foreground">{t("emptyDesc")}</p>
          <Button asChild className="h-11 rounded-2xl px-5 font-bold">
            <Link href="/student-dashboard/courses/explore">{t("exploreCourses")}</Link>
          </Button>
        </>
      )}
    </div>
  );

  // ── Phones/tablets ──────────────────────────────────────────────────────────
  const renderMobileOrder = (order: BackendOrder) => {
    const titles = resolveTranslation(order.items?.[0]?.course_title) || t("courseFallback");
    const isAwaitingPayment = order.status === "awaiting_payment" || order.status === "pending";
    const remaining = Number(order.remaining_amount ?? 0);
    const currency = currencyLabel(order.currency_code);
    const { tone, icon: StatusIcon } = statusTone(order.status);
    const extraItems = (order.items?.length ?? 0) - 1;

    return (
      <Link
        key={order.id}
        href={`/student-dashboard/orders/${order.id}`}
        className="block rounded-3xl border border-border/60 bg-card p-4 shadow-sm transition-transform active:scale-[0.99] sm:flex sm:flex-col"
      >
        {/* Tablets: grows so the price rows line up across a grid row. */}
        <div className="flex items-start gap-3 sm:flex-1">
          <span
            className={cn("flex size-11 shrink-0 items-center justify-center rounded-2xl", tone)}
          >
            <StatusIcon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p dir="auto" className="line-clamp-2 text-[15px] leading-snug font-bold">
              {titles}
            </p>
            {extraItems > 0 && (
              <span className="mt-1 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                {tm("moreItems", { count: extraItems })}
              </span>
            )}
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
              <span dir="ltr" className="font-mono">
                {order.order_number || `#${order.id}`}
              </span>
              <span aria-hidden>·</span>
              <span>{day(order.created_at)}</span>
            </p>
          </div>
          <ChevronRight className="mt-3 size-4 shrink-0 text-muted-foreground rtl:rotate-180" />
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl bg-muted/50 px-3 py-2.5">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
              tone,
            )}
          >
            {statusLabel(order.status)}
          </span>
          <span className="text-end">
            <span className="text-base font-extrabold tabular-nums">
              {amount(order.total_amount)}
            </span>{" "}
            <span className="text-xs text-muted-foreground">{currency}</span>
          </span>
        </div>

        {isAwaitingPayment && (
          <div className="mt-3 flex items-center gap-3">
            {remaining > 0 && remaining < Number(order.total_amount ?? 0) && (
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                {tm("remainingValue", { amount: amount(remaining), currency })}
              </span>
            )}
            <span className="ms-auto inline-flex h-10 items-center rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground shadow-sm shadow-primary/25">
              {t("completePayment")}
            </span>
          </div>
        )}
      </Link>
    );
  };

  const mobileView = (
    <div className="space-y-3 lg:hidden">
      <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{t("title")}</h1>
      <MobileSearchFilterBar
        value={searchQuery}
        onChange={setSearchQuery}
        onClear={() => setSearchQuery("")}
        placeholder={t("searchPlaceholder")}
        clearLabel={tm("clearSearch")}
        filterLabel=""
        activeCount={0}
      />
      <ChipScroller options={statusChips} value={statusFilter} onChange={changeStatus} />
      {isLoading ? (
        <div className="space-y-3 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton
              key={i}
              className={cn("h-40 w-full rounded-3xl", i === 3 && "hidden sm:block")}
            />
          ))}
        </div>
      ) : isError ? (
        errorState
      ) : orders.length === 0 ? (
        emptyState
      ) : (
        // Tablets: two cards per row.
        <div className="space-y-3 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0">
          {orders.map(renderMobileOrder)}
        </div>
      )}
      {pager}
    </div>
  );

  // ── Desktop ─────────────────────────────────────────────────────────────────
  const renderDesktopOrder = (order: BackendOrder) => {
    const items = order.items ?? [];
    const title = resolveTranslation(items[0]?.course_title) || t("courseFallback");
    const isAwaitingPayment = order.status === "awaiting_payment" || order.status === "pending";
    const remaining = Number(order.remaining_amount ?? 0);
    const isPartlyPaid =
      isAwaitingPayment && remaining > 0 && remaining < Number(order.total_amount ?? 0);
    const currency = currencyLabel(order.currency_code);
    const { tone, icon: StatusIcon } = statusTone(order.status);
    const statusBadge = (
      <span
        className={cn(
          "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
          tone,
        )}
      >
        {statusLabel(order.status)}
      </span>
    );

    return (
      <li key={order.id}>
        <Link
          href={`/student-dashboard/orders/${order.id}`}
          className="group flex items-center gap-4 px-6 py-4 transition-colors hover:bg-muted/40 focus-visible:bg-muted/60 focus-visible:outline-none"
        >
          <span
            className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", tone)}
          >
            <StatusIcon className="size-5" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="flex min-w-0 items-center gap-2">
              <bdi
                className="truncate text-[15px] font-bold text-foreground"
                title={items.map((item) => resolveTranslation(item.course_title)).join("، ")}
              >
                {title}
              </bdi>
              {items.length > 1 && (
                <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {tm("moreItems", { count: items.length - 1 })}
                </span>
              )}
            </p>
            <p className="mt-1 flex items-center gap-x-1.5 text-xs whitespace-nowrap text-muted-foreground">
              <bdi dir="ltr" className="font-mono">
                {order.order_number || `#${order.id}`}
              </bdi>
              <span aria-hidden>·</span>
              <span>{day(order.created_at)}</span>
            </p>
          </div>

          {/* Small laptops: the status sits under the amount, which leaves the title its room. */}
          <div className="w-32 shrink-0 max-xl:hidden">{statusBadge}</div>

          <div className="w-32 shrink-0 text-end xl:w-40">
            <p>
              <span className="text-base font-extrabold tabular-nums">
                {amount(order.total_amount)}
              </span>{" "}
              <span className="text-xs text-muted-foreground">{currency}</span>
            </p>
            {isPartlyPaid && (
              <p className="mt-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                {tm("remainingValue", { amount: amount(remaining), currency })}
              </p>
            )}
            <div className="mt-1 xl:hidden">{statusBadge}</div>
          </div>

          <div className="flex w-32 shrink-0 justify-end xl:w-36">
            {isAwaitingPayment ? (
              <span className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground transition-opacity group-hover:opacity-90">
                {t("completePayment")}
              </span>
            ) : (
              <span className="inline-flex h-9 items-center gap-1 text-xs font-semibold text-muted-foreground transition-colors group-hover:text-primary">
                {t("viewDetails")}
                <ChevronRight className="size-4 rtl:rotate-180" />
              </span>
            )}
          </div>
        </Link>
      </li>
    );
  };

  return (
    <div className="mx-auto w-full max-w-7xl">
      {mobileView}

      <div className="space-y-6 max-lg:hidden">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">{t("title")}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
          </div>
          <Button asChild variant="outline" className="h-10 gap-2 rounded-xl px-4">
            <Link href="/student-dashboard/courses/explore">
              <Compass className="size-4" />
              {t("exploreCourses")}
            </Link>
          </Button>
        </div>

        <section className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xs">
          {/* Statuses and search share one bar over the list. */}
          <div className="flex items-center justify-between gap-4 border-b border-border/60 px-6 py-3.5 lg:max-xl:flex-col lg:max-xl:items-stretch lg:max-xl:gap-3">
            <div className="flex min-w-0 items-center gap-1">
              {statusChips.map((chip) => (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={statusFilter === chip.value}
                  onClick={() => changeStatus(chip.value)}
                  className={cn(
                    "h-9 cursor-pointer rounded-xl px-3 text-sm font-semibold whitespace-nowrap transition-colors",
                    statusFilter === chip.value
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <div className="relative w-full xl:max-w-72">
              <Search className="absolute inset-s-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchPlaceholder")}
                className="h-10 w-full rounded-xl ps-9 pe-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label={tm("clearSearch")}
                  onClick={() => setSearchQuery("")}
                  className="absolute inset-e-2 top-1/2 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          {isLoading ? (
            <div className="divide-y divide-border/60">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-4 px-6 py-4">
                  <Skeleton className="size-11 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-64" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                  <Skeleton className="h-6 w-24 rounded-full" />
                  <Skeleton className="h-5 w-28" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="p-6">{errorState}</div>
          ) : orders.length === 0 ? (
            <div className="p-6">{emptyState}</div>
          ) : (
            <ul className="divide-y divide-border/60">{orders.map(renderDesktopOrder)}</ul>
          )}
          {pager && <div className="border-t border-border/60 px-6 py-3">{pager}</div>}
        </section>
      </div>
    </div>
  );
}
