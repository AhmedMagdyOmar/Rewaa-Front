export type InvoiceTone = "paid" | "partial" | "review" | "unpaid" | "void";

/** Everything an order invoice shows, already formatted. The on-screen invoice and the PDF both
 *  read it, so they always say the same thing. Amounts are plain numbers with two decimals and
 *  dates are numeric (day/month/year), which keeps them readable inside Arabic text in the PDF. */
export interface OrderInvoice {
  dir: "rtl" | "ltr";
  labels: Record<
    | "platform"
    | "title"
    | "billTo"
    | "details"
    | "invoiceNumber"
    | "orderNumber"
    | "issueDate"
    | "orderDate"
    | "paymentMethod"
    | "items"
    | "course"
    | "price"
    | "discount"
    | "lineTotal"
    | "subtotal"
    | "grandTotal"
    | "paid"
    | "remaining"
    | "payments"
    | "reference"
    | "method"
    | "date"
    | "amount"
    | "status"
    | "thanks"
    | "note"
    | "printedAt",
    string
  >;
  currency: string;
  invoiceNumber: string;
  orderNumber: string;
  issueDate: string;
  orderDate: string;
  paymentMethod?: string;
  status: { label: string; tone: InvoiceTone };
  billTo: { name: string; phone?: string; email?: string };
  items: { title: string; meta?: string; price: string; discount?: string; total: string }[];
  totals: { subtotal: string; discount?: string; total: string; paid: string; remaining?: string };
  payments: {
    reference: string;
    method: string;
    date: string;
    amount: string;
    status: string;
    tone: InvoiceTone;
  }[];
  printedAt: string;
}
