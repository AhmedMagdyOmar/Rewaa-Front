/** The Rewaa drop, drawn in a 22×27 box. */
export const REWAA_DROP_PATH =
  "M11.0333 22.6667C11.3 22.6444 11.5278 22.5389 11.7167 22.35C11.9056 22.1611 12 21.9333 12 21.6667C12 21.3556 11.9 21.1056 11.7 20.9167C11.5 20.7278 11.2444 20.6444 10.9333 20.6667C10.0222 20.7333 9.05556 20.4833 8.03333 19.9167C7.01111 19.35 6.36667 18.3222 6.1 16.8333C6.05556 16.5889 5.93889 16.3889 5.75 16.2333C5.56111 16.0778 5.34444 16 5.1 16C4.78889 16 4.53333 16.1167 4.33333 16.35C4.13333 16.5833 4.06667 16.8556 4.13333 17.1667C4.51111 19.1889 5.4 20.6333 6.8 21.5C8.2 22.3667 9.61111 22.7556 11.0333 22.6667ZM10.6667 26.6667C7.62222 26.6667 5.08333 25.6222 3.05 23.5333C1.01667 21.4444 0 18.8444 0 15.7333C0 13.5111 0.883333 11.0944 2.65 8.48333C4.41667 5.87222 7.08889 3.04444 10.6667 0C14.2444 3.04444 16.9167 5.87222 18.6833 8.48333C20.45 11.0944 21.3333 13.5111 21.3333 15.7333C21.3333 18.8444 20.3167 21.4444 18.2833 23.5333C16.25 25.6222 13.7111 26.6667 10.6667 26.6667ZM10.6667 24C12.9778 24 14.8889 23.2167 16.4 21.65C17.9111 20.0833 18.6667 18.1111 18.6667 15.7333C18.6667 14.1111 17.9944 12.2778 16.65 10.2333C15.3056 8.18889 13.3111 5.95556 10.6667 3.53333C8.02222 5.95556 6.02778 8.18889 4.68333 10.2333C3.33889 12.2778 2.66667 14.1111 2.66667 15.7333C2.66667 18.1111 3.42222 20.0833 4.93333 21.65C6.44444 23.2167 8.35556 24 10.6667 24Z";

export type InvoiceTone = "paid" | "partial" | "review" | "unpaid" | "void";

/** Everything an order invoice shows, already formatted. The on-screen invoice and the PDF both
 *  read it, so they always say the same thing. Amounts are plain numbers with two decimals and
 *  dates are numeric (day/month/year), which keeps them readable inside Arabic text in the PDF. */
export interface OrderInvoice {
  dir: "rtl" | "ltr";
  labels: Record<
    | "brand"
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
