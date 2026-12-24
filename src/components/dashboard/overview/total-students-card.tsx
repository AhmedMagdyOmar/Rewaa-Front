"use client";

import React from "react";
import { useFormatter, useTranslations } from "next-intl";
import { GraduationCap } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardCard } from "./dashboard-card";
import { StatTile } from "./stat-tile";
import { DashboardCardHeader } from "./dashboard-card-header";

export interface StudentsStatsData {
  total: number;
  activeToday?: number;
  active_today?: number;
  newToday?: number;
  new_today?: number;
}

interface TotalStudentsCardProps {
  students?: StudentsStatsData;
  isLoading?: boolean;
}

export function TotalStudentsCard({ students, isLoading = false }: TotalStudentsCardProps) {
  const format = useFormatter();
  const t = useTranslations("dashboard");

  const total = students?.total ?? 0;
  const activeToday = students?.active_today ?? students?.activeToday ?? 0;
  const newToday = students?.new_today ?? students?.newToday ?? 0;

  return (
    <DashboardCard className="lg:col-span-5 h-64 max-sm:h-auto max-sm:gap-3 max-sm:p-4 sm:max-xl:h-auto sm:max-xl:justify-start lg:max-xl:col-span-1">
      <DashboardCardHeader
        icon={<GraduationCap className="size-5 text-primary" />}
        title={t("totalStudents")}
        action={{
          label: t("manageStudents"),
          href: "/dashboard/students",
        }}
      />
      {/* Tablets & small laptops: total on the start, the two daily tiles beside it (one compact row). */}
      <div className="max-sm:contents xl:contents sm:max-xl:grid sm:max-xl:grid-cols-3 sm:max-xl:items-center sm:max-xl:gap-4">
        <div className="text-3xl lg:text-4xl font-bold tracking-tight text-foreground -mt-4 sm:max-xl:mt-0 sm:max-xl:text-4xl">
          {isLoading ? <Skeleton className="h-9 w-32" /> : format.number(total)}
        </div>

        <Separator className="my-2 sm:max-xl:hidden" />

        <div className="grid grid-cols-2 gap-4 sm:max-xl:col-span-2">
          <StatTile
            variant="compact"
            label={t("activeToday")}
            value={isLoading ? <Skeleton className="h-6 w-16" /> : format.number(activeToday)}
            valueClassName="text-emerald-600"
          />

          <StatTile
            variant="compact"
            label={t("newAccountsToday")}
            value={isLoading ? <Skeleton className="h-6 w-16" /> : format.number(newToday)}
            valueClassName="text-primary"
          />
        </div>
      </div>
    </DashboardCard>
  );
}
