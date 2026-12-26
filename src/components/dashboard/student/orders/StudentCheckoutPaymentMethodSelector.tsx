"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Wallet, Building2, KeyRound } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type PaymentTab = "wallet" | "manual" | "code";

interface StudentCheckoutPaymentMethodSelectorProps {
  selectedTab: PaymentTab;
  onSelectTab: (tab: PaymentTab) => void;
  walletBalance: number;
  remainingAmount: number;
  currency: string;
}

export function StudentCheckoutPaymentMethodSelector({
  selectedTab,
  onSelectTab,
  walletBalance,
  remainingAmount,
  currency,
}: StudentCheckoutPaymentMethodSelectorProps) {
  const t = useTranslations("studentOrders.paymentMethods");

  const hasSufficientWallet = walletBalance >= remainingAmount && remainingAmount > 0;

  // Phones/tablets: one card, a row per method with a radio, so long method names never wrap
  // into a cramped tile.
  const options: Array<{
    tab: PaymentTab;
    icon: typeof Wallet;
    title: string;
    hint: React.ReactNode;
  }> = [
    {
      tab: "wallet",
      icon: Wallet,
      title: t("wallet"),
      hint: (
        <>
          <span className="tabular-nums">
            {t("mobile.balance", { amount: `${walletBalance.toFixed(2)} ${currency}` })}
          </span>
          {" · "}
          <span
            className={cn(
              "font-bold",
              hasSufficientWallet
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-amber-600 dark:text-amber-400",
            )}
          >
            {hasSufficientWallet ? t("mobile.enough") : t("mobile.notEnough")}
          </span>
        </>
      ),
    },
    {
      tab: "manual",
      icon: Building2,
      title: t("mobile.manualTitle"),
      hint: t("mobile.manualHint"),
    },
    {
      tab: "code",
      icon: KeyRound,
      title: t("activation_code"),
      hint: t("mobile.codeHint"),
    },
  ];
  const mobileList = (
    <div
      role="radiogroup"
      className="divide-y divide-border/60 rounded-3xl border border-border/60 bg-card px-4 shadow-sm lg:hidden"
    >
      {options.map(({ tab, icon: Icon, title, hint }) => {
        const selected = selectedTab === tab;
        return (
          <button
            key={tab}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelectTab(tab)}
            className="flex w-full items-center gap-3 py-3.5 text-start"
          >
            <span
              className={cn(
                "flex size-11 shrink-0 items-center justify-center rounded-2xl transition-colors",
                selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
              )}
            >
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{title}</span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </span>
            <span
              className={cn(
                "size-5.5 shrink-0 rounded-full border-2 transition-all",
                selected ? "border-[7px] border-primary" : "border-border",
              )}
            />
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {mobileList}
      <div className="grid grid-cols-2 gap-3 w-full max-lg:hidden xl:grid-cols-3">
        {/* Wallet Option */}
        <Card
          onClick={() => onSelectTab("wallet")}
          className={cn(
            "p-4 cursor-pointer transition-all duration-200 border-2 flex items-start gap-3.5 relative max-sm:items-center max-sm:gap-2 max-sm:p-3 max-sm:text-center",
            selectedTab === "wallet"
              ? "border-primary bg-primary/5 shadow-xs"
              : "border-border/60 hover:border-border hover:bg-muted/30",
          )}
        >
          <div
            className={cn(
              "p-2.5 rounded-xl shrink-0 transition-colors",
              selectedTab === "wallet"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            <Wallet className="size-5" />
          </div>

          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 max-sm:flex-col max-sm:gap-1.5">
              <h4 className="font-semibold text-sm text-foreground">{t("wallet")}</h4>
              <span
                className={cn(
                  "text-xs px-2 py-0.5 rounded-full font-medium shrink-0",
                  hasSufficientWallet
                    ? "bg-emerald-500/10 text-emerald-600"
                    : "bg-amber-500/10 text-amber-600",
                )}
              >
                {walletBalance.toFixed(2)} {currency}
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed max-sm:hidden">
              {t("walletSubtitle")}
            </p>
          </div>
        </Card>

        {/* Manual Bank Transfer Option */}
        <Card
          onClick={() => onSelectTab("manual")}
          className={cn(
            "p-4 cursor-pointer transition-all duration-200 border-2 flex items-start gap-3.5 relative max-sm:items-center max-sm:gap-2 max-sm:p-3 max-sm:text-center",
            selectedTab === "manual"
              ? "border-primary bg-primary/5 shadow-xs"
              : "border-border/60 hover:border-border hover:bg-muted/30",
          )}
        >
          <div
            className={cn(
              "p-2.5 rounded-xl shrink-0 transition-colors",
              selectedTab === "manual"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            <Building2 className="size-5" />
          </div>

          <div className="space-y-1 flex-1 min-w-0">
            <h4 className="font-semibold text-sm text-foreground">{t("manual")}</h4>
            <p className="text-xs text-muted-foreground leading-relaxed max-sm:hidden">
              {t("manualSubtitle")}
            </p>
          </div>
        </Card>

        {/* Activation Code Option */}
        <Card
          onClick={() => onSelectTab("code")}
          className={cn(
            "p-4 cursor-pointer transition-all duration-200 border-2 flex items-start gap-3.5 relative max-xl:col-span-2",
            selectedTab === "code"
              ? "border-primary bg-primary/5 shadow-xs"
              : "border-border/60 hover:border-border hover:bg-muted/30",
          )}
        >
          <div
            className={cn(
              "p-2.5 rounded-xl shrink-0 transition-colors",
              selectedTab === "code"
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            <KeyRound className="size-5" />
          </div>

          <div className="space-y-1 flex-1 min-w-0">
            <h4 className="font-semibold text-sm text-foreground">{t("activation_code")}</h4>
            <p className="text-xs text-muted-foreground leading-relaxed">{t("codeSubtitle")}</p>
          </div>
        </Card>
      </div>
    </>
  );
}
