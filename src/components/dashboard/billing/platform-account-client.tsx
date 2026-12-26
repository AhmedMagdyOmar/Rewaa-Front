"use client";

import { ArrowLeft, History, Info, RefreshCw, Users } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";

import { PermissionDenied } from "@/components/dashboard/common/permission-denied";
import { DashboardCard } from "@/components/dashboard/overview/dashboard-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { usePlatformAccount } from "@/hooks/use-billing";
import { isForbiddenError } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import type {
  BackendOwnPlatformAccount,
  BackendPlatformAccountTeacher,
  BackendPlatformSettlement,
} from "@/types/api-contracts";

function balanceTone(balance: number): string {
  if (balance > 0) return "text-emerald-600 dark:text-emerald-400";
  if (balance < 0) return "text-destructive";
  return "text-foreground";
}

function useMoney() {
  const format = useFormatter();
  const t = useTranslations("platformAccount");
  return (value: number) =>
    t("money", { amount: format.number(value, { maximumFractionDigits: 2 }) });
}

function Line({
  label,
  hint,
  value,
  strong = false,
  valueClassName,
}: {
  label: string;
  hint?: string;
  value: string;
  strong?: boolean;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="min-w-0">
        <span className={cn("text-sm text-foreground", strong && "font-bold")}>{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span>}
      </dt>
      <dd
        className={cn(
          "shrink-0 text-sm font-semibold tabular-nums text-foreground",
          strong && "text-base font-bold",
          valueClassName,
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function BalanceCard({ account }: { account: BackendOwnPlatformAccount }) {
  const t = useTranslations("platformAccount");
  const money = useMoney();
  const { balance } = account;
  const state = balance > 0 ? "due" : balance < 0 ? "owed" : "settled";
  // Teachers of one center may have different rates; a single percentage would then be misleading.
  const hasOneRate = new Set(account.teachers.map((line) => line.platform_percentage)).size <= 1;

  return (
    <DashboardCard className="justify-start border-border/80 p-5 shadow-xs max-sm:p-4">
      <p className="text-sm font-medium text-muted-foreground">{t(`balance.${state}`)}</p>
      <p className={cn("mt-1 text-3xl font-bold tabular-nums", balanceTone(balance))}>
        {money(Math.abs(balance))}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{t(`balance.${state}Hint`)}</p>

      <dl className="mt-4 divide-y border-t">
        <Line
          label={t("lines.sales")}
          hint={t("lines.salesHint", { count: account.items_count })}
          value={money(account.gross)}
        />
        <Line
          label={
            hasOneRate
              ? t("lines.platformShareWithRate", { rate: account.platform_percentage })
              : t("lines.platformShare")
          }
          hint={hasOneRate ? undefined : t("lines.differentRates")}
          value={money(account.platform_share)}
        />
        <Line
          label={t("lines.receivedDirectly")}
          hint={t(
            account.has_teachers
              ? "lines.receivedDirectlyHintTeachers"
              : "lines.receivedDirectlyHint",
          )}
          value={money(account.received_directly)}
        />
        <Line
          strong
          label={t(`net.${state}`)}
          hint={t("net.formula")}
          value={money(Math.abs(balance))}
          valueClassName={balanceTone(balance)}
        />
      </dl>
    </DashboardCard>
  );
}

function BalanceCell({ balance }: { balance: number }) {
  const t = useTranslations("platformAccount");
  const money = useMoney();
  return (
    <span className={cn("font-semibold tabular-nums", balanceTone(balance))}>
      {balance < 0
        ? t("teachers.owes", { amount: money(Math.abs(balance)) })
        : balance > 0
          ? t("teachers.due", { amount: money(balance) })
          : money(0)}
    </span>
  );
}

function TeachersCard({ teachers }: { teachers: BackendPlatformAccountTeacher[] }) {
  const t = useTranslations("platformAccount");
  const money = useMoney();

  return (
    <DashboardCard className="justify-start border-border/80 p-5 shadow-xs max-sm:p-4">
      <h2 className="flex items-center gap-2 text-base font-bold">
        <Users className="size-4 text-primary" />
        {t("teachers.title")}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">{t("teachers.description")}</p>
      {teachers.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("teachers.empty")}</p>
      ) : (
        <div className="mt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-start">{t("teachers.name")}</TableHead>
                <TableHead className="text-start">{t("lines.sales")}</TableHead>
                <TableHead className="text-start">{t("lines.platformShare")}</TableHead>
                <TableHead className="text-start">{t("lines.receivedDirectly")}</TableHead>
                <TableHead className="text-start">{t("teachers.net")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {teachers.map((line) => (
                <TableRow key={line.id ?? "none"}>
                  <TableCell className="font-medium">{line.name}</TableCell>
                  <TableCell className="tabular-nums">{money(line.gross)}</TableCell>
                  <TableCell className="tabular-nums">
                    {t("teachers.shareWithRate", {
                      amount: money(line.platform_share),
                      rate: line.platform_percentage,
                    })}
                  </TableCell>
                  <TableCell className="tabular-nums">{money(line.received_directly)}</TableCell>
                  <TableCell>
                    <BalanceCell balance={line.balance} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </DashboardCard>
  );
}

function SettlementsCard({ settlements }: { settlements: BackendPlatformSettlement[] }) {
  const t = useTranslations("platformAccount");
  const format = useFormatter();
  const money = useMoney();

  // The period is a plain day, so it must not shift with the reader's time zone.
  const day = (value: string) =>
    format.dateTime(new Date(value), { dateStyle: "medium", timeZone: "UTC" });
  const period = ({ period_start: from, period_end: to }: BackendPlatformSettlement) => {
    if (from && to)
      return from === to ? day(from) : t("settlements.range", { from: day(from), to: day(to) });
    const only = from ?? to;
    return only ? day(only) : "—";
  };

  return (
    <DashboardCard className="justify-start border-border/80 p-5 shadow-xs max-sm:p-4">
      <h2 className="flex items-center gap-2 text-base font-bold">
        <History className="size-4 text-primary" />
        {t("settlements.title")}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">{t("settlements.description")}</p>
      {settlements.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("settlements.empty")}</p>
      ) : (
        <div className="mt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-start">{t("settlements.date")}</TableHead>
                <TableHead className="text-start">{t("settlements.period")}</TableHead>
                <TableHead className="text-start">{t("lines.sales")}</TableHead>
                <TableHead className="text-start">{t("lines.platformShare")}</TableHead>
                <TableHead className="text-start">{t("lines.receivedDirectly")}</TableHead>
                <TableHead className="text-start">{t("settlements.amount")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {settlements.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">
                    {item.paid_at
                      ? format.dateTime(new Date(item.paid_at), { dateStyle: "medium" })
                      : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{period(item)}</TableCell>
                  <TableCell className="tabular-nums">{money(item.gross)}</TableCell>
                  <TableCell className="tabular-nums">{money(item.platform_share)}</TableCell>
                  <TableCell className="tabular-nums">{money(item.received_directly)}</TableCell>
                  <TableCell>
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        item.amount > 0 && balanceTone(item.amount),
                      )}
                    >
                      {item.amount < 0
                        ? t("settlements.paidByYou", { amount: money(Math.abs(item.amount)) })
                        : item.amount > 0
                          ? t("settlements.paidToYou", { amount: money(item.amount) })
                          : money(0)}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </DashboardCard>
  );
}

export function PlatformAccountClient() {
  const t = useTranslations("platformAccount");
  const money = useMoney();
  const { data: account, isLoading, isFetching, error, refetch } = usePlatformAccount();

  if (isForbiddenError(error)) return <PermissionDenied />;

  return (
    <div className="space-y-6 pb-12 max-sm:space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild variant="outline" size="icon" className="h-9 w-9 rounded-full shrink-0">
            <Link href="/dashboard/billing">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            </Link>
          </Button>
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl max-sm:text-xl font-bold tracking-tight text-foreground">
              {t("title")}
            </h1>
            <p className="text-sm text-muted-foreground">{t("description")}</p>
          </div>
        </div>
        <Button
          variant="outline"
          className="shrink-0 font-semibold max-sm:size-10 max-sm:p-0"
          disabled={isFetching}
          aria-label={t("refresh")}
          onClick={() => refetch()}
        >
          <RefreshCw className={cn("size-3.5", isFetching && "animate-spin")} />
          <span className="max-sm:hidden">{t("refresh")}</span>
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      ) : !account ? (
        <DashboardCard className="items-center gap-4 py-12 text-center">
          <p className="text-sm text-muted-foreground">{t("loadError")}</p>
          <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>
            {t("retry")}
          </Button>
        </DashboardCard>
      ) : account.has_own_account ? (
        <>
          <BalanceCard account={account} />
          {account.has_teachers && <TeachersCard teachers={account.teachers} />}
          <SettlementsCard settlements={account.settlements} />
        </>
      ) : (
        <DashboardCard className="justify-start border-border/80 p-5 shadow-xs max-sm:p-4">
          <p className="text-sm font-medium text-muted-foreground">{t("insideCenter.sales")}</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{money(account.sales.gross)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("lines.salesHint", { count: account.sales.items_count })}
          </p>
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-muted/60 p-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" />
            {account.account_holder
              ? t("insideCenter.note", { name: account.account_holder })
              : t("insideCenter.noteWithoutName")}
          </p>
        </DashboardCard>
      )}
    </div>
  );
}
