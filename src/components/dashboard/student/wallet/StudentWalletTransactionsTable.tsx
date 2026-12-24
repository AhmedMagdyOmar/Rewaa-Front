import React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowDownRight,
  ArrowUpRight,
  FileText,
  ShoppingBag,
  Gift,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { BackendWalletTransaction } from "@/types/api-contracts";
import { cn } from "@/lib/utils";

interface StudentWalletTransactionsTableProps {
  transactions: BackendWalletTransaction[];
  isLoading: boolean;
  currency?: string;
}

export function StudentWalletTransactionsTable({
  transactions,
  isLoading,
  currency = "EGP",
}: StudentWalletTransactionsTableProps) {
  const t = useTranslations("studentDashboard.wallet");
  const tm = useTranslations("studentDashboard.wallet.mobile");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "-";
    try {
      const d = new Date(dateStr);
      return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(d);
    } catch {
      return dateStr;
    }
  };

  const getReasonBadge = (reason: string, reasonLabel?: string) => {
    const label = t.has(`reasons.${reason}`) ? t(`reasons.${reason}`) : reasonLabel || reason;

    if (reason === "course_purchase") {
      return (
        <Badge
          variant="outline"
          className="text-[11px] gap-1.5 py-1 px-2.5 max-lg:h-auto max-lg:max-w-full max-lg:rounded-lg max-lg:whitespace-normal max-lg:text-start bg-blue-500/10 text-blue-700 border-blue-200"
        >
          <ShoppingBag className="size-3" />
          <span>{label}</span>
        </Badge>
      );
    }

    if (reason === "admin_top_up" || reason === "manual_credit") {
      return (
        <Badge
          variant="outline"
          className="text-[11px] gap-1.5 py-1 px-2.5 max-lg:h-auto max-lg:max-w-full max-lg:rounded-lg max-lg:whitespace-normal max-lg:text-start bg-emerald-500/10 text-emerald-700 border-emerald-200"
        >
          <ArrowDownRight className="size-3" />
          <span>{label}</span>
        </Badge>
      );
    }

    if (reason === "wallet_refund" || reason === "refund") {
      return (
        <Badge
          variant="outline"
          className="text-[11px] gap-1.5 py-1 px-2.5 max-lg:h-auto max-lg:max-w-full max-lg:rounded-lg max-lg:whitespace-normal max-lg:text-start bg-teal-500/10 text-teal-700 border-teal-200"
        >
          <RotateCcw className="size-3" />
          <span>{label}</span>
        </Badge>
      );
    }

    if (reason === "activation_code") {
      return (
        <Badge
          variant="outline"
          className="text-[11px] gap-1.5 py-1 px-2.5 max-lg:h-auto max-lg:max-w-full max-lg:rounded-lg max-lg:whitespace-normal max-lg:text-start bg-purple-500/10 text-purple-700 border-purple-200"
        >
          <Gift className="size-3" />
          <span>{label}</span>
        </Badge>
      );
    }

    return (
      <Badge
        variant="outline"
        className="text-[11px] gap-1.5 py-1 px-2.5 max-lg:h-auto max-lg:max-w-full max-lg:rounded-lg max-lg:whitespace-normal max-lg:text-start bg-muted text-foreground border-border"
      >
        <SlidersHorizontal className="size-3" />
        <span>{label}</span>
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-3 p-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="flex items-center justify-between p-4 rounded-xl border border-border/40 bg-muted/20"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <div className="space-y-2 text-end">
              <Skeleton className="h-4 w-20 ms-auto" />
              <Skeleton className="h-3 w-16 ms-auto" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="py-16 px-4 text-center space-y-3">
        <div className="size-14 rounded-2xl bg-muted/80 text-muted-foreground flex items-center justify-center mx-auto">
          <FileText className="size-7" />
        </div>
        <div className="space-y-1">
          <h4 className="text-base font-bold text-foreground">{t("empty.title")}</h4>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto xl:text-balance">
            {t("empty.description")}
          </p>
        </div>
      </div>
    );
  }

  // ── Phones/tablets: rows grouped by day ─────────────────────────────────────
  const dateLocale = locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB";
  const currencyLabel =
    currency === "EGP" ? tCommon("egp") : currency === "SAR" ? tCommon("sar") : currency;
  const fmt = (value: number) =>
    value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const thisYear = new Date().getFullYear();
  const groups: { key: string; label: string; items: BackendWalletTransaction[] }[] = [];
  for (const tx of transactions) {
    const d = new Date(tx.created_at);
    const valid = !isNaN(d.getTime());
    const key = valid ? d.toDateString() : "-";
    let group = groups.find((g) => g.key === key);
    if (!group) {
      group = {
        key,
        label: valid
          ? d.toLocaleDateString(dateLocale, {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: d.getFullYear() === thisYear ? undefined : "numeric",
            })
          : "-",
        items: [],
      };
      groups.push(group);
    }
    group.items.push(tx);
  }
  const reasonIcon = (reason: string, isCredit: boolean) =>
    reason === "course_purchase"
      ? ShoppingBag
      : reason === "refund" || reason === "wallet_refund"
        ? RotateCcw
        : reason === "activation_code"
          ? Gift
          : isCredit
            ? ArrowDownRight
            : ArrowUpRight;

  const mobileList = (
    <div className="space-y-4 lg:hidden">
      {groups.map((group) => (
        <section key={group.key}>
          <h4 className="mb-2 px-1 text-xs font-semibold text-muted-foreground">{group.label}</h4>
          <div className="divide-y divide-border/60 overflow-hidden rounded-3xl border border-border/60 bg-card shadow-sm">
            {group.items.map((tx) => {
              const isCredit = tx.direction === "credit";
              const Icon = reasonIcon(tx.reason, isCredit);
              const label = t.has(`reasons.${tx.reason}`)
                ? t(`reasons.${tx.reason}`)
                : tx.reason_label || tx.reason;
              const d = new Date(tx.created_at);
              const time = isNaN(d.getTime())
                ? ""
                : d.toLocaleTimeString(dateLocale, { hour: "numeric", minute: "2-digit" });
              const orderRef = tx.order_id ? t("table.orderNumber", { number: tx.order_id }) : null;
              const balanceAfter =
                tx.balance_after !== undefined && tx.balance_after !== null
                  ? Number(tx.balance_after)
                  : null;
              const row = (
                <>
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-2xl",
                      isCredit
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-rose-500/10 text-rose-600 dark:text-rose-400",
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{label}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {time}
                      {orderRef && (
                        <>
                          {" · "}
                          <bdi>{orderRef}</bdi>
                        </>
                      )}
                      {!orderRef && tx.notes && <bdi>{" · " + tx.notes}</bdi>}
                    </p>
                  </div>
                  <div className="shrink-0 text-end">
                    <p
                      className={cn(
                        "text-sm font-extrabold",
                        isCredit
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400",
                      )}
                    >
                      <bdi dir="ltr" className="tabular-nums">
                        {isCredit ? "+" : "-"}
                        {fmt(Number(tx.amount || 0))}
                      </bdi>{" "}
                      <span className="text-[11px] font-medium">{currencyLabel}</span>
                    </p>
                    {balanceAfter !== null && (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {tm("balanceAfter", { amount: fmt(balanceAfter), currency: currencyLabel })}
                      </p>
                    )}
                  </div>
                </>
              );
              return tx.order_id ? (
                <Link
                  key={tx.id}
                  href={`/student-dashboard/orders/${tx.order_id}`}
                  className="flex items-center gap-3 px-4 py-3.5 transition-colors active:bg-muted/50"
                >
                  {row}
                </Link>
              ) : (
                <div key={tx.id} className="flex items-center gap-3 px-4 py-3.5">
                  {row}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );

  return (
    <>
      {mobileList}
      <div className="overflow-x-auto max-lg:hidden">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow className="hover:bg-transparent *:rtl:text-start">
              <TableHead className="w-24 text-xs font-bold">{t("table.id")}</TableHead>
              <TableHead className="text-xs font-bold">{t("table.reason")}</TableHead>
              <TableHead className="text-xs font-bold lg:max-xl:hidden">
                {t("table.type")}
              </TableHead>
              <TableHead className="text-xs font-bold text-end">{t("table.amount")}</TableHead>
              <TableHead className="text-xs font-bold text-end">
                {t("table.balanceAfter")}
              </TableHead>
              <TableHead className="text-xs font-bold text-end">{t("table.date")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map((tx) => {
              const isCredit = tx.direction === "credit";
              const numAmount = Number(tx.amount || 0);
              const numBalanceAfter =
                tx.balance_after !== undefined && tx.balance_after !== null
                  ? Number(tx.balance_after)
                  : null;

              return (
                <TableRow key={tx.id} className="hover:bg-muted/30 transition-colors">
                  {/* ID & Order reference */}
                  <TableCell className="font-mono text-xs font-semibold rtl:text-end" dir="ltr">
                    #{tx.id}
                    {tx.order_id && (
                      <div className="mt-0.5">
                        <Link
                          href={`/student-dashboard/orders/${tx.order_id}`}
                          className="text-[11px] font-mono text-primary hover:underline"
                        >
                          {tx.order_number
                            ? tx.order_number
                            : t("table.orderNumber", { number: tx.order_id })}
                        </Link>
                      </div>
                    )}
                  </TableCell>

                  {/* Reason & description badge */}
                  <TableCell>
                    <div className="space-y-1">
                      <div>{getReasonBadge(tx.reason, tx.reason_label)}</div>
                      {tx.notes && (
                        <p dir="auto" className="text-xs text-muted-foreground line-clamp-1">
                          {tx.notes}
                        </p>
                      )}
                    </div>
                  </TableCell>

                  {/* Direction (laptops 1024–1279: the amount sign and colour already say it) */}
                  <TableCell className="lg:max-xl:hidden">
                    <div className="flex items-center gap-1.5">
                      {isCredit ? (
                        <div className="size-6 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                          <ArrowDownRight className="size-3.5" />
                        </div>
                      ) : (
                        <div className="size-6 rounded-full bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                          <ArrowUpRight className="size-3.5" />
                        </div>
                      )}
                      <span
                        className={`text-xs font-bold ${
                          isCredit ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {isCredit ? t("directions.credit") : t("directions.debit")}
                      </span>
                    </div>
                  </TableCell>

                  {/* Amount */}
                  <TableCell className="text-end font-bold text-sm" dir="ltr">
                    <span
                      className={
                        isCredit ? "text-emerald-600 font-black" : "text-rose-600 font-black"
                      }
                    >
                      {isCredit ? "+" : "-"}
                      {numAmount.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>{" "}
                    <span className="text-xs font-normal text-muted-foreground">{currency}</span>
                  </TableCell>

                  {/* Balance After */}
                  <TableCell
                    className="text-end font-medium text-xs text-muted-foreground"
                    dir="ltr"
                  >
                    {numBalanceAfter !== null ? (
                      <span>
                        {numBalanceAfter.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{" "}
                        <span className="text-[10px]">{currency}</span>
                      </span>
                    ) : (
                      "-"
                    )}
                  </TableCell>

                  {/* Date */}
                  <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatDate(tx.created_at)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
