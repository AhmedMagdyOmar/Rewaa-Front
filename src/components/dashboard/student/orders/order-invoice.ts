"use client";

import { useAuthStore } from "@/lib/stores/auth-store";
import type { BackendOrder, BackendPayment } from "@/types/api-contracts";
import { useLocale, useTranslations } from "next-intl";
import type { InvoiceTone, OrderInvoice } from "./order-invoice-model";

export type { OrderInvoice } from "./order-invoice-model";

const LABEL_KEYS = [
  "platform",
  "title",
  "billTo",
  "details",
  "invoiceNumber",
  "orderNumber",
  "issueDate",
  "orderDate",
  "paymentMethod",
  "items",
  "course",
  "price",
  "discount",
  "lineTotal",
  "subtotal",
  "grandTotal",
  "paid",
  "remaining",
  "payments",
  "reference",
  "method",
  "date",
  "amount",
  "status",
  "thanks",
  "note",
  "printedAt",
] as const;

const num = (value: number | string | null | undefined) => Number(value ?? 0) || 0;

const amount = (value: number) =>
  value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const numericDate = (iso?: string | null) => {
  if (!iso) return "";
  const date = new Date(iso.includes("T") ? iso : iso.replace(" ", "T"));
  if (isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
};

/** Builds the invoice of a student's order in the current language. */
export function useOrderInvoice(order: BackendOrder | undefined): OrderInvoice | null {
  const locale = useLocale();
  const t = useTranslations("studentOrders.invoice");
  const tStatus = useTranslations("studentOrders.status");
  const tMethods = useTranslations("studentOrders.paymentMethods");
  const tCommon = useTranslations("common");
  const authUser = useAuthStore((s) => s.user);

  if (!order) return null;

  const text = (field?: Record<string, string> | string | null) => {
    if (!field) return "";
    if (typeof field === "string") return field;
    return field[locale] || field.ar || field.en || Object.values(field)[0] || "";
  };
  const methodLabel = (method: string) =>
    method === "wallet" || method === "student_wallet"
      ? tMethods("wallet")
      : tMethods.has(method as Parameters<typeof tMethods.has>[0])
        ? tMethods(method as Parameters<typeof tMethods>[0])
        : tMethods("manual");

  const code = order.currency_code;
  const currency =
    !code || code === "EGP" ? tCommon("egp") : code === "SAR" ? tCommon("sar") : code;

  const total = num(order.total_amount);
  const paid = num(order.paid_amount);
  const remaining = Math.max(0, num(order.remaining_amount ?? total - paid));
  const discount = num(order.discount_amount);
  const subtotal = num(order.subtotal) || total + discount;

  let status: OrderInvoice["status"];
  if (order.status === "paid") status = { label: t("states.paid"), tone: "paid" };
  else if (order.status === "refunded") status = { label: t("states.refunded"), tone: "void" };
  else if (order.status === "cancelled") status = { label: t("states.cancelled"), tone: "void" };
  else if (order.status === "under_review") status = { label: t("states.review"), tone: "review" };
  else if (order.status === "partially_paid" || (paid > 0 && remaining > 0))
    status = { label: t("states.partial"), tone: "partial" };
  else status = { label: t("states.unpaid"), tone: "unpaid" };

  const payments = [...(order.payments ?? [])].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
  const approved = payments.filter((p) => p.status === "approved");
  const paymentTone = (p: BackendPayment): InvoiceTone =>
    p.status === "approved" ? "paid" : p.status === "rejected" ? "void" : "review";
  const paymentStatus = (p: BackendPayment) =>
    tStatus.has(p.status as Parameters<typeof tStatus.has>[0])
      ? tStatus(p.status as Parameters<typeof tStatus>[0])
      : p.status_label || p.status;

  const name =
    order.full_name ||
    order.student?.full_name ||
    [order.student?.first_name, order.student?.family_name].filter(Boolean).join(" ") ||
    authUser?.full_name ||
    t("student");
  const phoneCode = order.phone_code || order.student?.phone_code || "";
  const phoneNumber = order.phone || order.student?.phone || "";
  const phone = phoneNumber
    ? `${phoneCode ? `+${phoneCode.replace(/^\+/, "")} ` : ""}${phoneNumber}`
    : undefined;
  const email = order.email || order.student?.email || authUser?.email || undefined;

  return {
    dir: locale === "ar" ? "rtl" : "ltr",
    labels: Object.fromEntries(LABEL_KEYS.map((k) => [k, t(k)])) as OrderInvoice["labels"],
    currency,
    invoiceNumber: order.invoice_number || order.order_number || `#${order.id}`,
    orderNumber: order.order_number || `#${order.id}`,
    issueDate: numericDate(order.paid_at || approved.at(-1)?.reviewed_at || order.created_at),
    orderDate: numericDate(order.created_at),
    paymentMethod:
      [...new Set(approved.map((p) => methodLabel(p.method)))].join(
        locale === "ar" ? "، " : ", ",
      ) || undefined,
    status,
    billTo: { name, phone, email },
    items: (order.items ?? []).map((item) => {
      const original = num(item.original_price);
      const final = num(item.final_price);
      const itemDiscount = num(item.discount_amount) || Math.max(0, original - final);
      const meta = [item.instructor_name, text(item.educational_stage_name)]
        .filter(Boolean)
        .join(" · ");
      return {
        title: text(item.course_title) || t("courseFallback"),
        meta: meta || undefined,
        price: amount(original || final),
        discount: itemDiscount > 0 ? amount(itemDiscount) : undefined,
        total: amount(final),
      };
    }),
    totals: {
      subtotal: amount(subtotal),
      discount: discount > 0 ? amount(discount) : undefined,
      total: amount(total),
      paid: amount(paid),
      remaining: remaining > 0 ? amount(remaining) : undefined,
    },
    payments: payments.map((p) => ({
      reference: p.payment_number || p.transaction_reference || `#${p.id}`,
      method: methodLabel(p.method),
      date: numericDate(p.created_at),
      amount: amount(num(p.amount)),
      status: paymentStatus(p),
      tone: paymentTone(p),
    })),
    printedAt: numericDate(new Date().toISOString()),
  };
}
