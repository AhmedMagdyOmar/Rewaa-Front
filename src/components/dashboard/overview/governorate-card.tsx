"use client";

import React from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ProgressBar } from "@/components/ui/charts/progress-bar";

interface GovernorateCardProps {
  displayName: string;
  percentage: number;
  count: number;
  isOthers?: boolean;
}

export function GovernorateCard({
  displayName,
  percentage,
  count,
  isOthers = false,
}: GovernorateCardProps) {
  const format = useFormatter();
  const tNav = useTranslations("nav");

  return (
    <div className="rounded-2xl border bg-card p-4 max-sm:p-3.5 sm:max-xl:p-3.5 flex flex-col justify-between gap-3 shadow-sm hover:shadow-md transition-shadow min-w-0">
      <div>
        <div className="flex items-center justify-between text-xs text-muted-foreground font-medium mb-1">
          <span className="font-semibold text-foreground truncate min-w-0">{displayName}</span>
          <span className="text-primary font-bold sm:max-xl:hidden">{percentage}%</span>
        </div>
        {/* Tablets & small laptops (narrow cards): the percentage moves beside the count so the name never truncates. */}
        <div className="text-lg font-bold text-foreground sm:max-xl:flex sm:max-xl:items-baseline sm:max-xl:justify-between sm:max-xl:gap-2">
          {format.number(count)}
          <span className="hidden sm:max-xl:inline text-xs text-primary font-bold">
            {percentage}%
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground">{tNav("students")}</p>
      </div>

      <ProgressBar value={percentage} variant={isOthers ? "neutral" : "default"} />
    </div>
  );
}
