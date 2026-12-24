import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Wallet,
  ArrowDownRight,
  ArrowUpRight,
  ShoppingBag,
  Compass,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { StudentWalletData } from "@/lib/api/student-wallet-service";
import type { BackendWalletTransaction } from "@/types/api-contracts";
import { Link as LocaleLink } from "@/i18n/routing";

interface StudentWalletBalanceCardProps {
  wallet: StudentWalletData | undefined;
  isLoadingWallet: boolean;
  transactions: BackendWalletTransaction[];
  isLoadingTransactions: boolean;
  /** False when the student has more transactions than the ones the totals were added up from. */
  hasAllTransactions: boolean;
}

export function StudentWalletBalanceCard({
  wallet,
  isLoadingWallet,
  transactions,
  isLoadingTransactions,
  hasAllTransactions,
}: StudentWalletBalanceCardProps) {
  const t = useTranslations("studentDashboard.wallet");
  const tm = useTranslations("studentDashboard.wallet.mobile");
  const tCommon = useTranslations("common");

  const balance = Number(wallet?.balance ?? 0);
  const currency = wallet?.currency_code || "EGP";
  const isActive = wallet?.is_active !== false;

  // Calculate quick metrics from live transactions ledger
  const totalCredits = transactions
    .filter((tx) => tx.direction === "credit")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const totalDebits = transactions
    .filter((tx) => tx.direction === "debit")
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  // How much of everything ever added to the wallet has been spent.
  const spentShare =
    totalCredits > 0 ? Math.min(100, Math.round((totalDebits / totalCredits) * 100)) : 0;

  // ── Phones/tablets ──────────────────────────────────────────────────────────
  const fmt = (value: number) =>
    value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const currencyLabel =
    currency === "EGP" ? tCommon("egp") : currency === "SAR" ? tCommon("sar") : currency;
  const mobileHero = (
    <div className="theme-fixed relative overflow-hidden rounded-3xl bg-linear-to-br from-emerald-600 via-emerald-700 to-teal-800 p-5 text-white shadow-lg lg:hidden">
      <div className="pointer-events-none absolute -end-16 -top-16 size-48 rounded-full bg-white/10" />
      <div className="relative flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-medium text-emerald-50">
          <Wallet className="size-4" />
          {t("availableBalance")}
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            isActive ? "bg-white/15 text-white" : "bg-amber-400/25 text-amber-50"
          }`}
        >
          {isActive ? <CheckCircle2 className="size-3" /> : <ShieldAlert className="size-3" />}
          {isActive ? t("statusActive") : t("statusInactive")}
        </span>
      </div>
      <div className="relative mt-3 flex items-baseline gap-2">
        {isLoadingWallet ? (
          <Skeleton className="h-11 w-44 rounded-xl bg-white/20" />
        ) : (
          <>
            <span className="text-4xl font-black tracking-tight tabular-nums">{fmt(balance)}</span>
            <span className="text-base font-bold text-emerald-100">{currencyLabel}</span>
          </>
        )}
      </div>
      <div className="relative mt-4 grid grid-cols-2 gap-2">
        {(
          [
            { label: tm("credits"), value: totalCredits, sign: "+", icon: ArrowDownRight },
            { label: tm("debits"), value: totalDebits, sign: "-", icon: ArrowUpRight },
          ] as const
        ).map(({ label, value, sign, icon: Icon }) => (
          <div key={label} className="rounded-2xl bg-white/10 p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-50/85">
              <Icon className="size-3.5" />
              {label}
            </p>
            {isLoadingTransactions ? (
              <Skeleton className="mt-1.5 h-4 w-20 bg-white/20" />
            ) : (
              <p className="mt-1 text-sm font-bold">
                <bdi dir="ltr" className="tabular-nums">
                  {sign}
                  {fmt(value)}
                </bdi>{" "}
                <span className="text-[11px] font-medium text-emerald-50/85">{currencyLabel}</span>
              </p>
            )}
          </div>
        ))}
      </div>
      <div className="relative mt-3 grid grid-cols-2 gap-2">
        <LocaleLink
          href="/student-dashboard/courses/explore"
          className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-white text-sm font-bold text-emerald-700"
        >
          <Compass className="size-4" />
          {tm("explore")}
        </LocaleLink>
        <LocaleLink
          href="/student-dashboard/orders"
          className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-white/15 text-sm font-bold text-white"
        >
          <ShoppingBag className="size-4" />
          {tm("orders")}
        </LocaleLink>
      </div>
    </div>
  );

  return (
    <>
      {mobileHero}
      {/* Desktop: the balance, then money in and money out, as one row of figures. */}
      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)] gap-4 max-lg:hidden xl:gap-5">
        <section className="theme-fixed relative flex min-h-44 flex-col justify-between overflow-hidden rounded-2xl bg-linear-to-br from-emerald-600 via-emerald-700 to-teal-800 p-5 text-white shadow-lg shadow-emerald-900/20 xl:p-6">
          <div className="pointer-events-none absolute -end-14 -top-20 size-56 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -end-4 -bottom-24 size-44 rounded-full bg-white/5" />
          <div className="relative flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-semibold text-emerald-50">
              <Wallet className="size-4.5" />
              {t("availableBalance")}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                isActive ? "bg-white/15 text-white" : "bg-amber-400/25 text-amber-50"
              }`}
            >
              {isActive ? <CheckCircle2 className="size-3" /> : <ShieldAlert className="size-3" />}
              {isActive ? t("statusActive") : t("statusInactive")}
            </span>
          </div>
          <div className="relative">
            {isLoadingWallet ? (
              <Skeleton className="h-12 w-52 rounded-xl bg-white/20" />
            ) : (
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-4xl leading-none font-black tracking-tight tabular-nums xl:text-5xl">
                  {fmt(balance)}
                </span>
                <span className="text-lg font-bold text-emerald-100">{currencyLabel}</span>
              </p>
            )}
            {!isLoadingTransactions && hasAllTransactions && totalCredits > 0 && (
              <div className="mt-5">
                <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-emerald-50"
                    style={{ width: `${spentShare}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-emerald-50/90">
                  {t("spentShare", { percent: spentShare })}
                </p>
              </div>
            )}
          </div>
        </section>

        {(
          [
            {
              label: tm("credits"),
              value: totalCredits,
              count: transactions.filter((tx) => tx.direction === "credit").length,
              sign: "+",
              icon: ArrowDownRight,
              tile: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
              amount: "text-emerald-600 dark:text-emerald-400",
            },
            {
              label: tm("debits"),
              value: totalDebits,
              count: transactions.filter((tx) => tx.direction === "debit").length,
              sign: "-",
              icon: ArrowUpRight,
              tile: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
              amount: "text-rose-600 dark:text-rose-400",
            },
          ] as const
        ).map(({ label, value, count, sign, icon: Icon, tile, amount }) => (
          <section
            key={label}
            className="flex flex-col justify-between rounded-2xl border border-border/60 bg-card p-5 shadow-xs xl:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-muted-foreground">{label}</h2>
              <span className={`flex size-10 items-center justify-center rounded-xl ${tile}`}>
                <Icon className="size-5" />
              </span>
            </div>
            {isLoadingTransactions ? (
              <Skeleton className="h-8 w-28" />
            ) : (
              <div>
                <p className={`flex flex-wrap items-baseline gap-x-1.5 ${amount}`}>
                  <bdi
                    dir="ltr"
                    className="text-xl leading-tight font-extrabold tabular-nums xl:text-[1.75rem]"
                  >
                    {value > 0 && sign}
                    {fmt(value)}
                  </bdi>
                  <span className="text-xs font-semibold text-muted-foreground">
                    {currencyLabel}
                  </span>
                </p>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {hasAllTransactions
                    ? t("transactionsCount", { count })
                    : t("latestOnly", { count: transactions.length })}
                </p>
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
