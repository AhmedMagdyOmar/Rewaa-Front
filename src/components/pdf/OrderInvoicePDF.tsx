import { Document, Font, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";

import type { OrderInvoice } from "@/components/dashboard/student/orders/order-invoice-model";
import {
  LOGO_COLORS,
  LOGO_DARK_PATH,
  LOGO_LIGHT_PATH,
  LOGO_TIGHT_VIEWBOX,
} from "@/components/landing/layout/logo-paths";

Font.register({
  family: "IBM Plex Sans Arabic",
  fonts: [
    {
      src: "https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexsansarabic/IBMPlexSansArabic-Regular.ttf",
      fontWeight: 400,
    },
    {
      src: "https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexsansarabic/IBMPlexSansArabic-Medium.ttf",
      fontWeight: 500,
    },
    {
      src: "https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexsansarabic/IBMPlexSansArabic-Bold.ttf",
      fontWeight: 700,
    },
  ],
});

const PRIMARY = "#007fff";
const INK = "#0f172a";
const MUTED = "#64748b";
const LINE = "#e2e8f0";
const SOFT = "#f8fafc";

const TONES: Record<OrderInvoice["status"]["tone"], { bg: string; fg: string; border: string }> = {
  paid: { bg: "#ecfdf5", fg: "#047857", border: "#a7f3d0" },
  partial: { bg: "#eff6ff", fg: "#1d4ed8", border: "#bfdbfe" },
  review: { bg: "#fffbeb", fg: "#b45309", border: "#fde68a" },
  unpaid: { bg: "#fff7ed", fg: "#c2410c", border: "#fed7aa" },
  void: { bg: "#fef2f2", fg: "#b91c1c", border: "#fecaca" },
};

const s = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 72,
    paddingHorizontal: 36,
    fontFamily: "IBM Plex Sans Arabic",
    fontSize: 9,
    color: INK,
    backgroundColor: "#ffffff",
  },
  accent: { height: 4, backgroundColor: PRIMARY, borderRadius: 2, marginBottom: 20 },
  header: { justifyContent: "space-between", alignItems: "flex-start", marginBottom: 22 },
  brand: { alignItems: "center" },
  brandDivider: { width: 1, height: 22, backgroundColor: LINE, marginHorizontal: 10 },
  brandSub: { fontSize: 10, fontWeight: 500, color: MUTED },
  title: { fontSize: 24, fontWeight: 700, color: PRIMARY },
  pill: {
    fontSize: 9,
    fontWeight: 700,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 6,
  },
  boxes: { justifyContent: "space-between", marginBottom: 20 },
  box: {
    width: "48.5%",
    backgroundColor: SOFT,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 8,
    padding: 12,
  },
  boxTitle: { fontSize: 8, fontWeight: 700, color: MUTED, marginBottom: 6 },
  name: { fontSize: 12, fontWeight: 700, marginBottom: 3 },
  small: { fontSize: 9, color: MUTED, marginBottom: 2 },
  kv: { justifyContent: "space-between", marginBottom: 4 },
  kvLabel: { fontSize: 9, color: MUTED },
  kvValue: { fontSize: 9, fontWeight: 500 },
  sectionTitle: { fontSize: 11, fontWeight: 700, marginBottom: 8 },
  table: { borderWidth: 1, borderColor: LINE, borderRadius: 8, marginBottom: 16 },
  th: {
    backgroundColor: "#f1f5f9",
    borderBottomWidth: 1,
    borderColor: LINE,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  thText: { fontSize: 8, fontWeight: 700, color: MUTED },
  tr: { paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 1, borderColor: "#f1f5f9" },
  itemTitle: { fontSize: 10, fontWeight: 700, lineHeight: 1.5 },
  itemMeta: { fontSize: 8, color: MUTED, marginTop: 2 },
  num: { fontSize: 9 },
  totals: { width: "46%", marginBottom: 20 },
  totalRow: { justifyContent: "space-between", paddingVertical: 5, paddingHorizontal: 10 },
  grand: {
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: PRIMARY,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginVertical: 4,
  },
  grandText: { fontSize: 11, fontWeight: 700, color: "#ffffff" },
  footer: {
    position: "absolute",
    left: 36,
    right: 36,
    bottom: 28,
    borderTopWidth: 1,
    borderColor: LINE,
    paddingTop: 10,
    alignItems: "center",
  },
  thanks: { fontSize: 10, fontWeight: 700, marginBottom: 2 },
  note: { fontSize: 8, color: MUTED, marginBottom: 2 },
});

type Direction = "row" | "row-reverse";

function Money({
  value,
  currency,
  row,
  bold,
  color,
}: {
  value: string;
  currency: string;
  row: Direction;
  bold?: boolean;
  color?: string;
}) {
  return (
    <View style={{ flexDirection: row, alignItems: "baseline" }}>
      <Text style={{ fontSize: bold ? 11 : 9, fontWeight: bold ? 700 : 500, color }}>{value}</Text>
      <Text style={{ fontSize: 7, color: color ?? MUTED, marginHorizontal: 2 }}>{currency}</Text>
    </View>
  );
}

function KV({ label, value, row }: { label: string; value: string; row: Direction }) {
  return (
    <View style={{ ...s.kv, flexDirection: row }}>
      <Text style={s.kvLabel}>{label}</Text>
      <Text style={s.kvValue}>{value}</Text>
    </View>
  );
}

/** The order invoice as an A4 PDF. Every value arrives formatted from OrderInvoice; numbers,
 *  dates and amounts stay in their own text runs, apart from Arabic words, so their order is
 *  never mixed up. */
export function OrderInvoicePDF({ invoice }: { invoice: OrderInvoice }) {
  const rtl = invoice.dir === "rtl";
  const row: Direction = rtl ? "row-reverse" : "row";
  // Lets the text engine order mixed Arabic and English words (e.g. a course title) correctly.
  const dir = invoice.dir;
  const start = rtl ? ("right" as const) : ("left" as const);
  const end = rtl ? ("left" as const) : ("right" as const);
  const L = invoice.labels;
  const tone = TONES[invoice.status.tone];

  const cols = { index: "6%", course: "46%", price: "16%", discount: "16%", total: "16%" };
  const payCols = { reference: "28%", method: "26%", date: "16%", amount: "16%", status: "14%" };

  return (
    <Document title={`${L.title} ${invoice.invoiceNumber}`} author="Rewaa">
      <Page size="A4" style={s.page}>
        <View style={s.accent} />

        {/* Brand and title */}
        <View style={{ ...s.header, flexDirection: row }}>
          <View style={{ ...s.brand, flexDirection: row }}>
            <Svg viewBox={LOGO_TIGHT_VIEWBOX} width={45} height={35}>
              <Path d={LOGO_LIGHT_PATH} fill={LOGO_COLORS.light} />
              <Path d={LOGO_DARK_PATH} fill={LOGO_COLORS.dark} />
            </Svg>
            <View style={s.brandDivider} />
            <Text style={s.brandSub}>{L.platform}</Text>
          </View>
          <View style={{ alignItems: rtl ? "flex-start" : "flex-end" }}>
            <Text style={s.title}>{L.title}</Text>
            <Text
              style={{
                ...s.pill,
                backgroundColor: tone.bg,
                color: tone.fg,
                borderColor: tone.border,
              }}
            >
              {invoice.status.label}
            </Text>
          </View>
        </View>

        {/* Billed to / invoice details */}
        <View style={{ ...s.boxes, flexDirection: row }}>
          <View style={s.box}>
            <Text style={{ ...s.boxTitle, textAlign: start }}>{L.billTo}</Text>
            <Text style={{ ...s.name, textAlign: start, direction: dir }}>
              {invoice.billTo.name}
            </Text>
            {invoice.billTo.phone && (
              <Text style={{ ...s.small, textAlign: start }}>{invoice.billTo.phone}</Text>
            )}
            {invoice.billTo.email && (
              <Text style={{ ...s.small, textAlign: start }}>{invoice.billTo.email}</Text>
            )}
          </View>
          <View style={s.box}>
            <Text style={{ ...s.boxTitle, textAlign: start }}>{L.details}</Text>
            <KV row={row} label={L.invoiceNumber} value={invoice.invoiceNumber} />
            {invoice.orderNumber !== invoice.invoiceNumber && (
              <KV row={row} label={L.orderNumber} value={invoice.orderNumber} />
            )}
            <KV row={row} label={L.issueDate} value={invoice.issueDate} />
            <KV row={row} label={L.orderDate} value={invoice.orderDate} />
            {invoice.paymentMethod && (
              <KV row={row} label={L.paymentMethod} value={invoice.paymentMethod} />
            )}
          </View>
        </View>

        {/* Courses */}
        <Text style={{ ...s.sectionTitle, textAlign: start }}>{L.items}</Text>
        <View style={s.table}>
          <View style={{ ...s.th, flexDirection: row }}>
            <Text style={{ ...s.thText, width: cols.index, textAlign: start }}>#</Text>
            <Text style={{ ...s.thText, width: cols.course, textAlign: start }}>{L.course}</Text>
            <Text style={{ ...s.thText, width: cols.price, textAlign: end }}>{L.price}</Text>
            <Text style={{ ...s.thText, width: cols.discount, textAlign: end }}>{L.discount}</Text>
            <Text style={{ ...s.thText, width: cols.total, textAlign: end }}>{L.lineTotal}</Text>
          </View>
          {invoice.items.map((item, i) => (
            <View key={i} style={{ ...s.tr, flexDirection: row }} wrap={false}>
              <Text style={{ ...s.num, width: cols.index, textAlign: start, color: MUTED }}>
                {String(i + 1)}
              </Text>
              <View style={{ width: cols.course, paddingHorizontal: 4 }}>
                <Text style={{ ...s.itemTitle, textAlign: start, direction: dir }}>
                  {item.title}
                </Text>
                {item.meta && (
                  <Text style={{ ...s.itemMeta, textAlign: start, direction: dir }}>
                    {item.meta}
                  </Text>
                )}
              </View>
              <Text style={{ ...s.num, width: cols.price, textAlign: end }}>{item.price}</Text>
              <Text style={{ ...s.num, width: cols.discount, textAlign: end, color: MUTED }}>
                {item.discount ?? "—"}
              </Text>
              <Text style={{ ...s.num, width: cols.total, textAlign: end, fontWeight: 700 }}>
                {item.total}
              </Text>
            </View>
          ))}
        </View>

        {/* Totals, on the end side */}
        <View style={{ ...s.totals, alignSelf: rtl ? "flex-start" : "flex-end" }} wrap={false}>
          <View style={{ ...s.totalRow, flexDirection: row }}>
            <Text style={s.kvLabel}>{L.subtotal}</Text>
            <Money row={row} currency={invoice.currency} value={invoice.totals.subtotal} />
          </View>
          {invoice.totals.discount && (
            <View style={{ ...s.totalRow, flexDirection: row }}>
              <Text style={s.kvLabel}>{L.discount}</Text>
              <Money
                row={row}
                currency={invoice.currency}
                value={`-${invoice.totals.discount}`}
                color="#047857"
              />
            </View>
          )}
          <View style={{ ...s.grand, flexDirection: row }}>
            <Text style={s.grandText}>{L.grandTotal}</Text>
            <Money
              row={row}
              currency={invoice.currency}
              value={invoice.totals.total}
              bold
              color="#ffffff"
            />
          </View>
          <View style={{ ...s.totalRow, flexDirection: row }}>
            <Text style={s.kvLabel}>{L.paid}</Text>
            <Money row={row} currency={invoice.currency} value={invoice.totals.paid} />
          </View>
          {invoice.totals.remaining && (
            <View style={{ ...s.totalRow, flexDirection: row }}>
              <Text style={{ ...s.kvLabel, color: "#c2410c" }}>{L.remaining}</Text>
              <Money
                row={row}
                currency={invoice.currency}
                value={invoice.totals.remaining}
                color="#c2410c"
              />
            </View>
          )}
        </View>

        {/* Payments */}
        {invoice.payments.length > 0 && (
          <View wrap={false}>
            <Text style={{ ...s.sectionTitle, textAlign: start }}>{L.payments}</Text>
            <View style={s.table}>
              <View style={{ ...s.th, flexDirection: row }}>
                <Text style={{ ...s.thText, width: payCols.reference, textAlign: start }}>
                  {L.reference}
                </Text>
                <Text style={{ ...s.thText, width: payCols.method, textAlign: start }}>
                  {L.method}
                </Text>
                <Text style={{ ...s.thText, width: payCols.date, textAlign: start }}>{L.date}</Text>
                <Text style={{ ...s.thText, width: payCols.amount, textAlign: end }}>
                  {L.amount}
                </Text>
                <Text style={{ ...s.thText, width: payCols.status, textAlign: end }}>
                  {L.status}
                </Text>
              </View>
              {invoice.payments.map((p, i) => (
                <View key={i} style={{ ...s.tr, flexDirection: row }}>
                  <Text style={{ ...s.num, width: payCols.reference, textAlign: start }}>
                    {p.reference}
                  </Text>
                  <Text
                    style={{ ...s.num, width: payCols.method, textAlign: start, direction: dir }}
                  >
                    {p.method}
                  </Text>
                  <Text style={{ ...s.num, width: payCols.date, textAlign: start }}>{p.date}</Text>
                  <Text style={{ ...s.num, width: payCols.amount, textAlign: end }}>
                    {p.amount}
                  </Text>
                  <Text
                    style={{
                      ...s.num,
                      width: payCols.status,
                      textAlign: end,
                      fontWeight: 700,
                      color: TONES[p.tone].fg,
                    }}
                  >
                    {p.status}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Footer on every page */}
        <View style={s.footer} fixed>
          <Text style={s.thanks}>{L.thanks}</Text>
          <Text style={{ ...s.note, direction: dir, textAlign: "center" }}>{L.note}</Text>
          <View style={{ flexDirection: row }}>
            <Text style={s.note}>{L.printedAt}</Text>
            <Text style={{ ...s.note, marginHorizontal: 3 }}>{invoice.printedAt}</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}
