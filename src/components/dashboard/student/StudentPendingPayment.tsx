"use client";

import { useStudentOrders } from "@/hooks/use-student-orders";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { Receipt } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

/**
 * One small reminder that something is still to be paid, whatever the number of orders: a single
 * order goes straight to its payment, several go to the orders page. Nothing when there is none.
 */
export function StudentPendingPayment() {
  const t = useTranslations("studentDashboard.pendingPayment");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { data } = useStudentOrders({ status: "awaiting_payment", per_page: 3 });
  const orders = (data?.orders ?? []).filter((order) => order.status === "awaiting_payment");
  if (orders.length === 0) return null;

  const count = Math.max(orders.length, data?.pagination?.total ?? 0);
  const [order] = orders;
  const single = count === 1;
  const currency =
    !order.currency_code || order.currency_code === "EGP"
      ? tCommon("egp")
      : order.currency_code === "SAR"
        ? tCommon("sar")
        : order.currency_code;
  const amount = Number(order.remaining_amount ?? order.total_amount ?? 0).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });

  // Which course it is for; the generic title when the order does not say.
  const firstTitle = order.items?.[0]?.course_title as Record<string, string> | string | undefined;
  const courseTitle =
    typeof firstTitle === "string"
      ? firstTitle
      : firstTitle?.[locale] || firstTitle?.ar || firstTitle?.en || "";
  const moreCourses = Math.max(0, (order.items?.length ?? 1) - 1);

  return (
    // Laptops, when it is the only card beside the cover: a centred column that fills the height.
    <div className="group/step flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-2.5 shadow-sm sm:p-3.5 xl:only:flex-1 xl:only:flex-col xl:only:justify-center xl:only:gap-4 xl:only:p-6 xl:only:text-center">
      {/* Beside the cover with another card the room goes to the course name. */}
      <span className="flex size-10 shrink-0 sm:size-11 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 xl:hidden xl:group-only/step:flex xl:group-only/step:size-16 xl:group-only/step:rounded-2xl dark:text-amber-400">
        <Receipt className="size-5 xl:group-only/step:size-7" />
      </span>
      <div className="min-w-0 flex-1 xl:group-only/step:flex-none">
        <p className="text-sm leading-snug font-bold text-foreground sm:text-[15px] xl:group-only/step:text-lg">
          {single && courseTitle ? (
            <span className="line-clamp-1 sm:line-clamp-2">
              <bdi>{courseTitle}</bdi>
              {moreCourses > 0 && <> {t("moreCourses", { count: moreCourses })}</>}
            </span>
          ) : (
            t("title", { count })
          )}
        </p>
        <p
          className={cn(
            "mt-0.5 text-xs text-muted-foreground sm:text-sm",
            !single && "xl:hidden xl:group-only/step:block",
          )}
        >
          {single ? (
            <>
              {courseTitle && <>{t("waiting")} · </>}
              <b className="font-bold whitespace-nowrap text-foreground">
                {amount} {currency}
              </b>
            </>
          ) : (
            t("hint")
          )}
        </p>
      </div>
      <Link
        href={single ? `/student-dashboard/orders/${order.id}` : "/student-dashboard/orders"}
        className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none xl:group-only/step:w-full"
      >
        {single ? t("pay") : t("viewOrders")}
      </Link>
    </div>
  );
}
