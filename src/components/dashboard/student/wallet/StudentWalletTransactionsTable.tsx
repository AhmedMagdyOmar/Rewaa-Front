import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowDownRight, ArrowUpRight, FileText, ShoppingBag, Gift, RotateCcw } from "lucide-react";
import { Link } from "@/i18n/routing";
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
      {/* Desktop: the same days and rows, with the running balance in a column of its own. */}
      <div className="max-lg:hidden">
        {groups.map((group) => (
          <section key={group.key} className="first:-mt-px">
            <h3 className="border-y border-border/60 bg-muted/40 px-6 py-2 text-xs font-semibold text-muted-foreground">
              {group.label}
            </h3>
            <ul className="divide-y divide-border/60">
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
                const balanceAfter =
                  tx.balance_after !== undefined && tx.balance_after !== null
                    ? Number(tx.balance_after)
                    : null;
                const row = (
                  <>
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl",
                        isCredit
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-rose-500/10 text-rose-600 dark:text-rose-400",
                      )}
                    >
                      <Icon className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-foreground">{label}</p>
                      <p className="mt-0.5 flex min-w-0 items-center gap-x-2 text-xs text-muted-foreground">
                        <span className="shrink-0">{time}</span>
                        {tx.order_id && (
                          <bdi className="shrink-0 font-mono text-primary group-hover:underline">
                            {tx.order_number || t("table.orderNumber", { number: tx.order_id })}
                          </bdi>
                        )}
                        {tx.notes && <bdi className="truncate">{tx.notes}</bdi>}
                      </p>
                    </div>
                    {balanceAfter !== null && (
                      <div className="w-36 shrink-0 text-end xl:w-48">
                        <p className="text-[11px] text-muted-foreground">
                          {t("table.balanceAfter")}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-foreground/80 tabular-nums">
                          {fmt(balanceAfter)}
                        </p>
                      </div>
                    )}
                    <p
                      className={cn(
                        "w-32 shrink-0 text-end text-base font-extrabold xl:w-44",
                        isCredit
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400",
                      )}
                    >
                      <bdi dir="ltr" className="tabular-nums">
                        {isCredit ? "+" : "-"}
                        {fmt(Number(tx.amount || 0))}
                      </bdi>{" "}
                      <span className="text-xs font-medium text-muted-foreground">
                        {currencyLabel}
                      </span>
                    </p>
                  </>
                );
                return (
                  <li key={tx.id}>
                    {tx.order_id ? (
                      <Link
                        href={`/student-dashboard/orders/${tx.order_id}`}
                        className="group flex items-center gap-4 px-6 py-3.5 transition-colors hover:bg-muted/40 focus-visible:bg-muted/60 focus-visible:outline-none"
                      >
                        {row}
                      </Link>
                    ) : (
                      <div className="flex items-center gap-4 px-6 py-3.5">{row}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
