"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Download, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";
import { toast } from "sonner";
import {
  LOGO_COLORS,
  LOGO_DARK_PATH,
  LOGO_LIGHT_PATH,
  LOGO_TIGHT_VIEWBOX,
} from "@/components/landing/layout/logo-paths";
import type { InvoiceTone, OrderInvoice } from "./order-invoice-model";

// Fixed colours (as in the PDF): the paper stays light in dark mode, so theme colours would fade.
const TONE_CLASS: Record<InvoiceTone, string> = {
  paid: "bg-[#ecfdf5] text-[#047857] ring-[#a7f3d0]",
  partial: "bg-[#eff6ff] text-[#1d4ed8] ring-[#bfdbfe]",
  review: "bg-[#fffbeb] text-[#b45309] ring-[#fde68a]",
  unpaid: "bg-[#fff7ed] text-[#c2410c] ring-[#fed7aa]",
  void: "bg-[#fef2f2] text-[#b91c1c] ring-[#fecaca]",
};

interface OrderInvoiceDialogProps {
  invoice: OrderInvoice;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** A student's order invoice: a paper-like preview (light in both themes, as it prints) with a
 *  button that downloads the same invoice as a PDF. */
export function OrderInvoiceDialog({ invoice, open, onOpenChange }: OrderInvoiceDialogProps) {
  const t = useTranslations("studentOrders.invoice");
  const [downloading, setDownloading] = React.useState(false);
  const L = invoice.labels;

  const download = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      // The PDF library is large, so it loads only when the student downloads.
      const [{ pdf }, { OrderInvoicePDF }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("@/components/pdf/OrderInvoicePDF"),
      ]);
      const blob = await pdf(<OrderInvoicePDF invoice={invoice} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `invoice-${invoice.invoiceNumber.replace(/[^\w-]+/g, "")}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("Failed to generate the invoice PDF:", error);
      toast.error(t("downloadError"));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
      >
        <DialogTitle className="sr-only">
          {L.title} {invoice.invoiceNumber}
        </DialogTitle>

        <div className="flex-1 overflow-y-auto bg-muted/50 p-2 sm:p-5">
          <article
            dir={invoice.dir}
            className="theme-fixed overflow-hidden rounded-lg bg-[#fff] text-slate-900 shadow-sm ring-1 ring-slate-200"
          >
            <div className="h-1 bg-[#007fff]" />
            <div className="space-y-5 p-4 sm:space-y-6 sm:p-8">
              {/* Brand and title */}
              <header className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <svg
                    viewBox={LOGO_TIGHT_VIEWBOX}
                    className="h-11 w-auto shrink-0"
                    role="img"
                    aria-label="رواء"
                  >
                    <path d={LOGO_LIGHT_PATH} fill={LOGO_COLORS.light} />
                    <path d={LOGO_DARK_PATH} fill={LOGO_COLORS.dark} />
                  </svg>
                  <p className="border-s border-slate-200 ps-3 text-xs font-semibold text-slate-500">
                    {L.platform}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <p className="text-2xl font-extrabold leading-none text-[#007fff]">{L.title}</p>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1",
                      TONE_CLASS[invoice.status.tone],
                    )}
                  >
                    {invoice.status.label}
                  </span>
                </div>
              </header>

              {/* Billed to / invoice details */}
              <div className="grid gap-3 sm:grid-cols-2">
                <section className="rounded-lg bg-slate-50 p-3.5 ring-1 ring-slate-200">
                  <p className="mb-1.5 text-[11px] font-bold text-slate-500">{L.billTo}</p>
                  <p className="font-bold">{invoice.billTo.name}</p>
                  {invoice.billTo.phone && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span dir="ltr">{invoice.billTo.phone}</span>
                    </p>
                  )}
                  {invoice.billTo.email && (
                    <p className="mt-0.5 break-all text-xs text-slate-500">
                      {invoice.billTo.email}
                    </p>
                  )}
                </section>
                <section className="space-y-1.5 rounded-lg bg-slate-50 p-3.5 text-xs ring-1 ring-slate-200">
                  <p className="text-[11px] font-bold text-slate-500">{L.details}</p>
                  <Row label={L.invoiceNumber}>
                    <span dir="ltr">{invoice.invoiceNumber}</span>
                  </Row>
                  {invoice.orderNumber !== invoice.invoiceNumber && (
                    <Row label={L.orderNumber}>
                      <span dir="ltr">{invoice.orderNumber}</span>
                    </Row>
                  )}
                  <Row label={L.issueDate}>
                    <span dir="ltr">{invoice.issueDate}</span>
                  </Row>
                  <Row label={L.orderDate}>
                    <span dir="ltr">{invoice.orderDate}</span>
                  </Row>
                  {invoice.paymentMethod && (
                    <Row label={L.paymentMethod}>{invoice.paymentMethod}</Row>
                  )}
                </section>
              </div>

              {/* Courses */}
              <section>
                <h3 className="mb-2 text-sm font-bold">{L.items}</h3>
                <div className="overflow-hidden rounded-lg ring-1 ring-slate-200">
                  <div className="flex justify-between bg-slate-100 px-3.5 py-2 text-[11px] font-bold text-slate-500">
                    <span>{L.course}</span>
                    <span>{L.lineTotal}</span>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {invoice.items.map((item, i) => (
                      <li key={i} className="flex items-start justify-between gap-3 px-3.5 py-3">
                        <div className="flex min-w-0 gap-2.5">
                          <span className="mt-0.5 text-xs tabular-nums text-slate-400">
                            {i + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold leading-snug">{item.title}</p>
                            {item.meta && (
                              <p className="mt-0.5 text-[11px] text-slate-500">{item.meta}</p>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0 text-end text-sm">
                          {item.discount && (
                            <p className="text-[11px] text-slate-400 line-through">
                              <Money currency={invoice.currency} value={item.price} />
                            </p>
                          )}
                          <Money
                            currency={invoice.currency}
                            value={item.total}
                            className="font-bold"
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              {/* Totals */}
              <section className="space-y-1 text-sm sm:ms-auto sm:w-72">
                <Row label={L.subtotal}>
                  <Money currency={invoice.currency} value={invoice.totals.subtotal} />
                </Row>
                {invoice.totals.discount && (
                  <Row label={L.discount}>
                    <Money
                      currency={invoice.currency}
                      value={`-${invoice.totals.discount}`}
                      className="text-[#047857]"
                    />
                  </Row>
                )}
                <div className="my-2 flex items-center justify-between rounded-md bg-[#007fff] px-3 py-2 font-bold text-white">
                  <span>{L.grandTotal}</span>
                  <Money
                    currency={invoice.currency}
                    value={invoice.totals.total}
                    className="text-base"
                  />
                </div>
                <Row label={L.paid}>
                  <Money currency={invoice.currency} value={invoice.totals.paid} />
                </Row>
                {invoice.totals.remaining && (
                  <Row label={L.remaining}>
                    <Money
                      currency={invoice.currency}
                      value={invoice.totals.remaining}
                      className="font-bold text-[#c2410c]"
                    />
                  </Row>
                )}
              </section>

              {/* Payments */}
              {invoice.payments.length > 0 && (
                <section>
                  <h3 className="mb-2 text-sm font-bold">{L.payments}</h3>
                  <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg ring-1 ring-slate-200">
                    {invoice.payments.map((p, i) => (
                      <li key={i} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{p.method}</p>
                          <p className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] text-slate-500">
                            <span dir="ltr">{p.reference}</span>
                            <span dir="ltr">{p.date}</span>
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <Money
                            currency={invoice.currency}
                            value={p.amount}
                            className="text-sm font-bold"
                          />
                          <span
                            className={cn(
                              "rounded-full px-2 py-px text-[10px] font-bold ring-1",
                              TONE_CLASS[p.tone],
                            )}
                          >
                            {p.status}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <footer className="border-t border-slate-200 pt-4 text-center">
                <p className="text-sm font-bold">{L.thanks}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{L.note}</p>
              </footer>
            </div>
          </article>
        </div>

        <div className="flex gap-2 border-t bg-popover p-3">
          <Button className="flex-1 gap-2 sm:flex-none" onClick={download} disabled={downloading}>
            {downloading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            {downloading ? t("downloading") : t("download")}
          </Button>
          <Button variant="outline" className="sm:ms-auto" onClick={() => onOpenChange(false)}>
            {t("close")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Money({
  value,
  currency,
  className,
}: {
  value: string;
  currency: string;
  className?: string;
}) {
  return (
    <span className={cn("whitespace-nowrap tabular-nums", className)}>
      <span dir="ltr">{value}</span> {currency}
    </span>
  );
}

function Row({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3", className)}>
      <span className="text-slate-500">{label}</span>
      <span className="text-end font-medium">{children}</span>
    </div>
  );
}
