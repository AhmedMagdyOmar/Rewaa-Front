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
  Eye,
  RefreshCw,
  Search,
  Filter,
  Hourglass,
  ChevronRight,
} from "lucide-react";
import {
  ChipScroller,
  MobileSearchFilterBar,
} from "@/components/dashboard/student/MobileFilterBar";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data, isLoading, isError, refetch } = useStudentOrders({
    status: statusFilter === "all" ? undefined : (statusFilter as BackendOrderStatus),
    search: debouncedSearch.trim() || undefined,
  });

  const orders = data?.orders ?? [];

  const resolveTranslation = (field?: Record<string, string> | string | null): string => {
    if (!field) return "";
    if (typeof field === "string") return field;
    return field[locale] || field.ar || field.en || Object.values(field)[0] || "";
  };

  const getStatusBadge = (status: BackendOrderStatus) => {
    switch (status) {
      case "paid":
        return (
          <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-500/30 gap-1.5 font-medium">
            <CheckCircle2 className="size-3.5" />
            {tStatus("paid")}
          </Badge>
        );
      case "awaiting_payment":
      case "pending":
        return (
          <Badge className="bg-amber-500/15 text-amber-600 border-amber-500/30 gap-1.5 font-medium">
            <Clock className="size-3.5" />
            {tStatus("awaiting_payment")}
          </Badge>
        );
      case "under_review":
        return (
          <Badge className="bg-blue-500/15 text-blue-600 border-blue-500/30 gap-1.5 font-medium">
            <RefreshCw className="size-3.5 animate-spin" />
            {tStatus("under_review")}
          </Badge>
        );
      case "rejected":
        return (
          <Badge className="bg-destructive/15 text-destructive border-destructive/30 gap-1.5 font-medium">
            <XCircle className="size-3.5" />
            {tStatus("rejected")}
          </Badge>
        );
      case "cancelled":
        return (
          <Badge className="bg-destructive/15 text-destructive border-destructive/30 gap-1.5 font-medium">
            <XCircle className="size-3.5" />
            {tStatus("cancelled")}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="gap-1.5 font-medium">
            <AlertCircle className="size-3.5" />
            {status}
          </Badge>
        );
    }
  };

  // ── Phones/tablets ──────────────────────────────────────────────────────────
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
  const statusChips = [
    { value: "all", label: tm("all") },
    { value: "awaiting_payment", label: tStatus("awaiting_payment") },
    { value: "under_review", label: tStatus("under_review") },
    { value: "paid", label: tStatus("paid") },
    { value: "rejected", label: tStatus("rejected") },
    { value: "cancelled", label: tStatus("cancelled") },
  ];

  const renderMobileOrder = (order: BackendOrder) => {
    const titles = resolveTranslation(order.items?.[0]?.course_title) || t("courseFallback");
    const isAwaitingPayment = order.status === "awaiting_payment" || order.status === "pending";
    const remaining = Number(order.remaining_amount ?? 0);
    const currency = currencyLabel(order.currency_code);
    const { tone, icon: StatusIcon } = statusTone(order.status);
    const statusText = tStatus.has(order.status as Parameters<typeof tStatus.has>[0])
      ? tStatus(order.status as Parameters<typeof tStatus>[0])
      : order.status;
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
            {statusText}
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
      <ChipScroller options={statusChips} value={statusFilter} onChange={setStatusFilter} />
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
        <div className="rounded-3xl border border-destructive/30 bg-destructive/5 p-6 text-center">
          <AlertCircle className="mx-auto mb-3 size-10 text-destructive" />
          <h3 className="mb-1 font-semibold">{t("errorTitle")}</h3>
          <p className="mb-4 text-sm text-muted-foreground">{t("errorDesc")}</p>
          <Button variant="outline" className="h-11 rounded-2xl" onClick={() => refetch()}>
            {tCommon("refresh")}
          </Button>
        </div>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl border border-dashed border-border/70 px-4 py-14 text-center">
          <ShoppingBag className="mb-3 size-12 text-muted-foreground/40" />
          <h3 className="text-base font-semibold">{t("emptyTitle")}</h3>
          <p className="mt-1 mb-5 max-w-sm text-sm text-muted-foreground">{t("emptyDesc")}</p>
          <Button asChild className="h-11 rounded-2xl px-5 font-bold">
            <Link href="/student-dashboard/courses/explore">{t("exploreCourses")}</Link>
          </Button>
        </div>
      ) : (
        // Tablets: two cards per row.
        <div className="space-y-3 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0">
          {orders.map(renderMobileOrder)}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5 sm:space-y-6 w-full max-w-6xl mx-auto max-sm:pt-0 py-4 xl:max-w-none max-lg:space-y-0 max-lg:py-0">
      {mobileView}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-lg:hidden">
        <div>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <ShoppingBag className="size-6 sm:size-7 text-primary" />
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{t("subtitle")}</p>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <Card className="border-border/60 shadow-xs max-sm:py-0 max-lg:hidden">
        <CardContent className="p-3 sm:p-4 flex flex-col sm:flex-row items-center gap-2.5 sm:gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="ps-9 h-10 w-full"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="size-4 text-muted-foreground shrink-0 hidden sm:block" />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-48 h-10">
                <SelectValue placeholder={t("filterStatus")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allStatuses")}</SelectItem>
                <SelectItem value="awaiting_payment">{tStatus("awaiting_payment")}</SelectItem>
                <SelectItem value="under_review">{tStatus("under_review")}</SelectItem>
                <SelectItem value="paid">{tStatus("paid")}</SelectItem>
                <SelectItem value="rejected">{tStatus("rejected")}</SelectItem>
                <SelectItem value="cancelled">{tStatus("cancelled")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Orders List / Loading / Empty */}
      <div className="max-lg:hidden">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="border-border/60">
                <CardContent className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-5 w-44" />
                    <Skeleton className="h-4 w-72" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                    <Skeleton className="h-6 w-24 rounded-full" />
                    <Skeleton className="h-9 w-28 rounded-lg" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : isError ? (
          <Card className="border-destructive/30 bg-destructive/5 text-center p-8">
            <AlertCircle className="size-10 text-destructive mx-auto mb-3" />
            <h3 className="font-semibold text-foreground text-lg mb-1">{t("errorTitle")}</h3>
            <p className="text-sm text-muted-foreground mb-4">{t("errorDesc")}</p>
            <Button variant="outline" onClick={() => refetch()}>
              {tCommon("refresh")}
            </Button>
          </Card>
        ) : orders.length === 0 ? (
          <Card className="border-border/60 border-dashed text-center p-12 xl:py-16">
            <ShoppingBag className="size-12 text-muted-foreground/50 mx-auto mb-3" />
            <h3 className="font-semibold text-foreground text-lg mb-1">{t("emptyTitle")}</h3>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-6">{t("emptyDesc")}</p>
            {/* self-center: the card is a flex column, which stretched this button across it. */}
            <Button asChild className="self-center">
              <Link href="/student-dashboard/courses/explore">{t("exploreCourses")}</Link>
            </Button>
          </Card>
        ) : (
          <div className="space-y-3">
            {orders.map((order: BackendOrder) => {
              const itemCount = order.items?.length ?? 0;
              const courseTitles =
                order.items
                  ?.map((item) => resolveTranslation(item.course_title))
                  .filter(Boolean)
                  .join(", ") || t("courseFallback");

              const isAwaitingPayment =
                order.status === "awaiting_payment" || order.status === "pending";

              const rawCurrency = order.currency_code;
              const currency = rawCurrency
                ? rawCurrency === "SAR"
                  ? tCommon("sar")
                  : rawCurrency === "EGP"
                    ? tCommon("egp")
                    : rawCurrency
                : tCommon("egp");

              return (
                <Card
                  key={order.id}
                  className="border-border/60 hover:border-border transition-all duration-200 shadow-2xs hover:shadow-xs max-md:py-0 max-md:rounded-2xl xl:py-0"
                >
                  <CardContent className="p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 md:gap-4 xl:gap-8 xl:py-4">
                    <div className="space-y-1.5 flex-1 min-w-0 max-md:w-full max-md:space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                        <span className="font-bold text-foreground text-base">
                          {order.order_number || `#${order.id}`}
                        </span>
                        {getStatusBadge(order.status)}
                        <span className="text-xs text-muted-foreground max-md:ms-auto">
                          {new Date(order.created_at).toLocaleDateString(
                            locale === "ar" ? "ar-EG" : "en-US",
                            {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            },
                          )}
                        </span>
                      </div>

                      <p
                        dir="auto"
                        className="text-sm font-medium text-foreground/90 truncate max-md:line-clamp-2 max-md:whitespace-normal max-md:leading-relaxed"
                        title={courseTitles}
                      >
                        {courseTitles}
                      </p>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground max-md:justify-between max-md:gap-2 max-md:rounded-xl max-md:bg-muted/50 max-md:px-3 max-md:py-2.5">
                        <span>
                          {t("itemsCount")} <strong className="text-foreground">{itemCount}</strong>
                        </span>
                        <span className="xl:hidden">
                          {t("total")}{" "}
                          <strong className="text-foreground">
                            {Number(order.total_amount).toFixed(2)} {currency}
                          </strong>
                        </span>
                        {order.status !== "paid" && Number(order.remaining_amount) > 0 && (
                          <span className="text-amber-600 font-medium xl:hidden">
                            {t("remaining")} {Number(order.remaining_amount).toFixed(2)} {currency}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Laptops/desktops: the amount gets its own column instead of hiding in the meta line. */}
                    <div className="hidden xl:flex shrink-0 flex-col items-end gap-0.5 text-end">
                      <span className="text-lg font-bold tabular-nums text-foreground">
                        {Number(order.total_amount).toFixed(2)}{" "}
                        <span className="text-xs font-medium text-muted-foreground">
                          {currency}
                        </span>
                      </span>
                      {order.status !== "paid" && Number(order.remaining_amount) > 0 && (
                        <span className="text-xs font-medium text-amber-600">
                          {t("remaining")} {Number(order.remaining_amount).toFixed(2)} {currency}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 w-full md:w-auto justify-end pt-2 md:pt-0 border-t md:border-t-0 border-border/40 max-md:border-t-0 max-md:pt-0">
                      {isAwaitingPayment ? (
                        <Button
                          asChild
                          size="sm"
                          className="gap-1.5 font-semibold max-md:h-10 max-md:flex-1 max-md:rounded-xl xl:min-w-36"
                        >
                          <Link href={`/student-dashboard/orders/${order.id}`}>
                            {t("completePayment")}
                          </Link>
                        </Button>
                      ) : (
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="gap-1.5 max-md:h-10 max-md:flex-1 max-md:rounded-xl xl:min-w-36"
                        >
                          <Link href={`/student-dashboard/orders/${order.id}`}>
                            <Eye className="size-4" />
                            {t("viewDetails")}
                          </Link>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
