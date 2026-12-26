"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MobileActionBar } from "@/components/ui/mobile-action-bar";
import { KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";

interface StudentActivationCodePayProps {
  /** More than one: the code pays for its own course only. */
  coursesCount: number;
  onEnterCode: () => void;
}

export function StudentActivationCodePay({
  coursesCount,
  onEnterCode,
}: StudentActivationCodePayProps) {
  const t = useTranslations("studentOrders.codePay");

  return (
    <Card className="border-border/60 max-lg:rounded-3xl max-lg:py-0 max-lg:shadow-sm max-lg:ring-0">
      <CardContent className="space-y-5 p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
            <KeyRound className="size-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-foreground">{t("title")}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {coursesCount > 1 ? t("severalCourses") : t("oneCourse")}
            </p>
          </div>
        </div>

        <MobileActionBar spacer={false}>
          <Button
            onClick={onEnterCode}
            className="h-12 flex-1 gap-2 rounded-2xl text-[15px] font-bold shadow-md shadow-primary/25"
          >
            <KeyRound className="size-4" />
            {t("enter")}
          </Button>
        </MobileActionBar>
        <Button
          onClick={onEnterCode}
          className="h-11 w-full gap-2 text-base font-semibold shadow-xs max-lg:hidden"
        >
          <KeyRound className="size-4" />
          {t("enter")}
        </Button>
      </CardContent>
    </Card>
  );
}
