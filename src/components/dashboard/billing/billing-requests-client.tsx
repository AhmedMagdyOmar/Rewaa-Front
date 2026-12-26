"use client";

import { resolveErrorMessage } from "@/lib/api-utils";
import { PermissionDenied } from "@/components/dashboard/common/permission-denied";
import { isForbiddenError } from "@/lib/permissions";
import { StudentInvoiceModal } from "@/components/dashboard/students/student-invoice-modal";
import type { Student, StudentTransaction } from "@/types/student";

import { DashboardCard } from "@/components/dashboard/overview/dashboard-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhoneLink, WhatsAppIcon } from "@/components/ui/phone-link";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApprovePayment, usePaymentsList, useRejectPayment } from "@/hooks/use-billing";
import type { BackendPayment, BackendPaymentStatus } from "@/types/api-contracts";
import {
  ArrowUpDown,
  BarChart3,
  Barcode,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  Loader2,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { RequestDetailsModal } from "./request-details-modal";

export function BillingRequestsClient() {
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const t = useTranslations("billingRequestsPage");

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Read URL query params
  const searchQuery = searchParams.get("search") || "";
  const statusTab = (searchParams.get("status") as "all" | BackendPaymentStatus) || "all";
  const sortBy =
    (searchParams.get("sort") as "newest" | "oldest" | "amountDesc" | "amountAsc") || "newest";

  const isFilterActive = Boolean(searchQuery.trim()) || statusTab !== "all" || sortBy !== "newest";

  const updateUrlParams = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (
        value === null ||
        value === "" ||
        (key === "status" && value === "all") ||
        (key === "sort" && value === "newest")
      ) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    });
    const queryString = params.toString();
    router.push(queryString ? `${pathname}?${queryString}` : pathname, {
      scroll: false,
    });
  };

  const handleResetFilters = () => {
    updateUrlParams({
      search: null,
      status: null,
      sort: null,
    });
  };

  // Queries & Mutations
  const {
    data: paymentsData,
    isLoading,
    isFetching,
    refetch,
    error,
  } = usePaymentsList({
    search: searchQuery.trim() || undefined,
    status: statusTab !== "all" ? statusTab : undefined,
    sort:
      sortBy === "oldest"
        ? "oldest"
        : sortBy === "amountDesc"
          ? "amount_desc"
          : sortBy === "amountAsc"
            ? "amount_asc"
            : "latest",
    per_page: 50,
  });

  const approvePaymentMutation = useApprovePayment();
  const rejectPaymentMutation = useRejectPayment();

  const payments: BackendPayment[] = useMemo(
    () => paymentsData?.payments ?? [],
    [paymentsData?.payments],
  );

  const [selectedPayment, setSelectedPayment] = useState<BackendPayment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Compute stat counts from backend status_counts or filtered payments list
  const stats = useMemo(() => {
    const backendCounts = paymentsData?.status_counts;

    const totalPayments =
      backendCounts?.approved_total !== undefined
        ? Number(backendCounts.approved_total)
        : payments
            .filter((p) => p.status === "approved")
            .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const pendingCount =
      backendCounts?.pending !== undefined
        ? backendCounts.pending
        : payments.filter((p) => p.status === "pending").length;

    const acceptedCount =
      backendCounts?.approved !== undefined
        ? backendCounts.approved
        : payments.filter((p) => p.status === "approved").length;

    const rejectedCount =
      backendCounts?.rejected !== undefined
        ? backendCounts.rejected
        : payments.filter((p) => p.status === "rejected").length;

    return {
      totalPayments,
      pendingCount,
      acceptedCount,
      rejectedCount,
    };
  }, [payments, paymentsData?.status_counts]);

  // Format payment method helper
  const formatPaymentMethod = (method?: string) => {
    if (!method) return t("methods.other");
    const m = method.toLowerCase();
    if (m === "activation_code" || m.includes("activation")) return t("methods.activation_code");
    if (m === "student_wallet" || m === "wallet") return t("methods.student_wallet");
    if (m === "manual_transfer" || m === "manual") return t("methods.manual_transfer");
    if (m.includes("insta")) return t("methods.instapay");
    if (m.includes("voda") || m.includes("cash")) return t("methods.vodafone_cash");
    if (m.includes("card") || m.includes("credit") || m.includes("stripe") || m.includes("paymob"))
      return t("methods.credit_card");
    if (m.includes("fawry")) return t("methods.fawry");
    if (m.includes("bank")) return t("methods.bank_transfer");
    return method;
  };

  // Invoice modal state
  const [generatedInvoiceData, setGeneratedInvoiceData] = useState<{
    student: Student;
    transaction: StudentTransaction;
  } | null>(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);

  const handleViewInvoice = (payment: BackendPayment) => {
    const studentName =
      payment.full_name ||
      payment.student?.full_name ||
      [payment.student?.first_name, payment.student?.father_name, payment.student?.family_name]
        .filter(Boolean)
        .join(" ") ||
      "Student";

    const primaryItem = payment.order?.items?.[0];
    const courseTitle =
      primaryItem?.course_title?.[locale] ||
      primaryItem?.course_title?.ar ||
      primaryItem?.course_title?.en ||
      payment.order?.order_number ||
      "Course Subscription";

    const studentPhone = payment.submitted_phone || payment.phone || payment.student?.phone || "";

    const studentGrade =
      primaryItem?.educational_stage_name?.[locale] ||
      primaryItem?.educational_stage_name?.ar ||
      payment.student?.educational_stage?.name?.[locale] ||
      payment.student?.educational_stage?.name?.ar ||
      "-";

    const studentObj: Student = {
      id: String(payment.student_id || payment.student?.id || payment.id),
      firstName: studentName,
      lastName: "",
      phoneNumber: studentPhone,
      parentPhoneNumber: studentPhone,
      gender: "male",
      email: payment.email || payment.student?.email || "student@example.com",
      country: locale === "ar" ? "مصر" : "Egypt",
      state: locale === "ar" ? "القاهرة" : "Cairo",
      grade: studentGrade,
    };

    const transactionObj: StudentTransaction = {
      id: String(payment.id),
      studentId: String(payment.student_id),
      type: "deposit",
      amount: Number(payment.amount || 0),
      notes: `${locale === "ar" ? "اشتراك في دورة:" : "Course Subscription:"} ${courseTitle}`,
      createdAt: payment.created_at || new Date().toISOString(),
    };

    setGeneratedInvoiceData({ student: studentObj, transaction: transactionObj });
    setIsInvoiceModalOpen(true);
  };

  // Handle Accept / Reject actions
  const handleAccept = async (id: string | number) => {
    const targetPayment = payments.find((p) => String(p.id) === String(id));
    if (!targetPayment) return;

    try {
      await approvePaymentMutation.mutateAsync(id);
      toast.success(t("approveSuccess"));
      handleViewInvoice(targetPayment);
    } catch (err: unknown) {
      const errorMsg = resolveErrorMessage(err, tCommon("genericError"));
      toast.error(errorMsg);
    }
  };

  const handleReject = async (id: string | number, reason: string) => {
    try {
      await rejectPaymentMutation.mutateAsync({
        paymentId: id,
        data: { rejection_reason: reason },
      });
      toast.success(t("rejectSuccess"));
    } catch (err: unknown) {
      const errorMsg = resolveErrorMessage(err, tCommon("genericError"));
      toast.error(errorMsg);
    }
  };

  if (isForbiddenError(error)) return <PermissionDenied />;

  return (
    <div className="space-y-6 max-sm:space-y-4">
      {/* SECTION 1: PAGE HEADER & TITLE */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl max-sm:text-xl font-bold tracking-tight text-foreground">
            {t("title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("description")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:grid max-sm:grid-cols-2">
          <Button
            variant="outline"
            className="font-semibold max-sm:h-10"
            disabled={isFetching}
            onClick={async () => {
              await refetch();
              toast.success(
                locale === "ar"
                  ? "تم تحديث طلبات الاشتراك والمدفوعات"
                  : "Subscription requests refreshed",
              );
            }}
          >
            <RefreshCw className={`size-3.5 me-1.5 ${isFetching ? "animate-spin" : ""}`} />
            {locale === "ar" ? "تحديث" : "Refresh"}
          </Button>
          <Button asChild variant="outline" className="font-semibold max-sm:h-10">
            <Link href={`/${locale}/dashboard/courses/codes`}>
              <Barcode className="size-3.5 me-1.5" />
              {t("actions.codeGroups")}
            </Link>
          </Button>
          <Button asChild variant="outline" className="font-semibold max-sm:col-span-2 max-sm:h-10">
            <Link href="/dashboard/billing/account">
              <Wallet className="size-3.5 me-1.5" />
              {t("actions.platformAccount")}
            </Link>
          </Button>
          <Button
            asChild
            className="font-semibold max-sm:order-first max-sm:col-span-2 max-sm:h-10"
          >
            <Link href="/dashboard/billing/report">
              <BarChart3 className="size-3.5 me-1.5" />
              {t("actions.viewFinancialReport")}
            </Link>
          </Button>
        </div>
      </div>

      {/* SECTION 2: 4 STAT CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-sm:gap-3">
        <DashboardCard className="border-border/80 p-5 max-sm:p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {t("stats.totalPayments")}
            </span>
            <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <CreditCard className="size-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl max-sm:text-xl font-black text-foreground">
              {stats.totalPayments}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                {locale === "ar" ? "ج" : "EGP"}
              </span>
            </span>
          </div>
        </DashboardCard>

        <DashboardCard className="border-border/80 p-5 max-sm:p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {t("stats.pendingRequests")}
            </span>
            <div className="size-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Clock className="size-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl max-sm:text-xl font-black text-foreground">
              {stats.pendingCount}
            </span>
          </div>
        </DashboardCard>

        <DashboardCard className="border-border/80 p-5 max-sm:p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {t("stats.acceptedRequests")}
            </span>
            <div className="size-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="size-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl max-sm:text-xl font-black text-foreground">
              {stats.acceptedCount}
            </span>
          </div>
        </DashboardCard>

        <DashboardCard className="border-border/80 p-5 max-sm:p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {t("stats.rejectedRequests")}
            </span>
            <div className="size-9 rounded-xl bg-red-500/10 text-red-600 flex items-center justify-center">
              <XCircle className="size-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl max-sm:text-xl font-black text-foreground">
              {stats.rejectedCount}
            </span>
          </div>
        </DashboardCard>
      </div>

      {/* SECTION 3: FILTER & SEARCH BAR */}
      <DashboardCard className="p-4 max-sm:p-3 border-border/80 shadow-xs">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 max-sm:gap-3">
          <div className="relative flex-1 max-md:w-full">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              placeholder={t("filters.searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => updateUrlParams({ search: e.target.value })}
              className="ps-9 pe-8 h-9 max-sm:h-10 text-xs"
            />
            {searchQuery && (
              <button
                onClick={() => updateUrlParams({ search: null })}
                className="absolute inset-e-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 w-full md:w-auto">
            {isFilterActive && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="size-3.5 me-1.5" />
                {t("filters.resetFilters")}
              </Button>
            )}

            <Tabs
              value={statusTab}
              onValueChange={(val) => updateUrlParams({ status: val })}
              className="w-full sm:w-auto"
            >
              <TabsList className="h-9 bg-muted/60 max-sm:grid max-sm:w-full max-sm:grid-cols-4">
                <TabsTrigger value="pending" className="text-xs font-medium h-9">
                  {t("filters.tabs.pending")}
                </TabsTrigger>
                <TabsTrigger value="approved" className="text-xs font-medium h-9">
                  {t("filters.tabs.accepted")}
                </TabsTrigger>
                <TabsTrigger value="rejected" className="text-xs font-medium h-9">
                  {t("filters.tabs.rejected")}
                </TabsTrigger>
                <TabsTrigger value="all" className="text-xs font-medium h-9">
                  {t("filters.tabs.all")}
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Select value={sortBy} onValueChange={(v) => updateUrlParams({ sort: v })}>
              <SelectTrigger className="h-9 max-sm:h-10 text-xs w-full sm:w-44 shrink-0">
                <div className="flex items-center gap-2">
                  <ArrowUpDown className="size-3.5 text-muted-foreground" />
                  <SelectValue placeholder={t("filters.sort.label")} />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest" className="text-xs">
                  {t("filters.sort.newest")}
                </SelectItem>
                <SelectItem value="oldest" className="text-xs">
                  {t("filters.sort.oldest")}
                </SelectItem>
                <SelectItem value="amountDesc" className="text-xs">
                  {t("filters.sort.amountDesc")}
                </SelectItem>
                <SelectItem value="amountAsc" className="text-xs">
                  {t("filters.sort.amountAsc")}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </DashboardCard>

      {/* SECTION 4: BILLING REQUESTS TABLE */}
      <DashboardCard className="p-0 overflow-hidden border-border/80 shadow-xs max-lg:overflow-visible max-lg:rounded-none max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none">
        <div className="overflow-x-auto">
          <Table className="lg:max-xl:[&_td]:px-1.5 lg:max-xl:[&_th]:px-1.5">
            <TableHeader>
              <TableRow className="bg-muted/40 *:rtl:text-start">
                <TableHead className="text-xs font-bold">
                  {t("table.columns.studentFullName")}
                </TableHead>
                <TableHead className="text-xs font-bold">
                  {t("table.columns.studentPhoneNumber")}
                </TableHead>
                <TableHead className="text-xs font-bold lg:max-xl:hidden">
                  {t("table.columns.grade")}
                </TableHead>
                <TableHead className="text-xs font-bold">{t("table.columns.amount")}</TableHead>
                <TableHead className="text-xs font-bold">
                  {t("table.columns.paymentMethod")}
                </TableHead>
                <TableHead className="text-xs font-bold">{t("table.columns.course")}</TableHead>
                <TableHead className="text-xs font-bold">{t("table.columns.status")}</TableHead>
                <TableHead className="text-xs font-bold text-end">
                  {t("table.columns.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-48 text-center">
                    <div className="flex flex-col items-center justify-center text-muted-foreground space-y-2">
                      <Loader2 className="size-8 animate-spin text-primary" />
                      <p className="font-semibold text-sm">
                        {locale === "ar"
                          ? "جارٍ تحميل طلبات الفواتير..."
                          : "Loading billing requests..."}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : payments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-48 text-center">
                    <div className="flex flex-col items-center justify-center text-muted-foreground space-y-2">
                      <Receipt className="size-10 text-muted-foreground/50" />
                      <p className="font-semibold text-sm">{t("table.empty.title")}</p>
                      <p className="text-xs">{t("table.empty.description")}</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                payments.map((payment) => {
                  const statusBadgeVariant =
                    payment.status === "pending"
                      ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                      : payment.status === "approved"
                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                        : "bg-red-500/10 text-red-600 border-red-500/20";

                  const studentName =
                    payment.full_name ||
                    payment.student?.full_name ||
                    [
                      payment.student?.first_name,
                      payment.student?.father_name,
                      payment.student?.family_name,
                    ]
                      .filter(Boolean)
                      .join(" ") ||
                    "-";

                  const studentPhone =
                    payment.submitted_phone || payment.phone || payment.student?.phone || "-";

                  const firstItem = payment.order?.items?.[0];
                  const courseTitle =
                    firstItem?.course_title?.[locale] ||
                    firstItem?.course_title?.ar ||
                    firstItem?.course_title?.en ||
                    "-";

                  const stageName =
                    firstItem?.educational_stage_name?.[locale] ||
                    firstItem?.educational_stage_name?.ar ||
                    payment.student?.educational_stage?.name?.[locale] ||
                    payment.student?.educational_stage?.name?.ar ||
                    "-";

                  const displayStatus = payment.status === "approved" ? "accepted" : payment.status;

                  return (
                    <TableRow
                      key={payment.id}
                      className="hover:bg-muted/30 transition-colors max-lg:grid-flow-row-dense"
                    >
                      <TableCell className="text-xs font-bold text-foreground">
                        {studentName}
                      </TableCell>

                      <TableCell className="text-xs text-muted-foreground font-mono">
                        {studentPhone !== "-" ? (
                          <PhoneLink
                            phone={studentPhone}
                            className="inline-flex items-center gap-1.5 text-xs text-foreground font-medium w-fit hover:text-emerald-600 transition-colors"
                          >
                            <span className="flex items-center justify-center size-4 rounded bg-emerald-500/10 text-emerald-600 shrink-0">
                              <WhatsAppIcon className="size-3" />
                            </span>
                            <span dir="ltr" className="tracking-tight">
                              {studentPhone}
                            </span>
                          </PhoneLink>
                        ) : (
                          "-"
                        )}
                      </TableCell>

                      <TableCell className="text-xs text-muted-foreground max-sm:col-span-2 lg:max-xl:hidden">
                        {stageName}
                      </TableCell>

                      <TableCell className="text-xs font-extrabold text-primary">
                        {payment.amount} {payment.currency_code || (locale === "ar" ? "ج" : "EGP")}
                      </TableCell>

                      <TableCell className="text-xs font-medium text-foreground">
                        <Badge variant="secondary" className="text-[11px] font-medium">
                          {formatPaymentMethod(payment.method)}
                        </Badge>
                      </TableCell>

                      <TableCell
                        dir="auto"
                        className="text-xs font-medium text-foreground max-w-50 truncate max-lg:col-span-full sm:max-lg:col-span-1"
                        title={courseTitle}
                      >
                        {courseTitle}
                      </TableCell>

                      <TableCell className="text-xs">
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-medium ${statusBadgeVariant}`}
                        >
                          {t(`status.${displayStatus}` as Parameters<typeof t>[0])}
                        </Badge>
                      </TableCell>

                      <TableCell className="text-start">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 rounded-lg"
                          onClick={() => {
                            setSelectedPayment(payment);
                            setIsModalOpen(true);
                          }}
                          title={t("table.viewDetails")}
                        >
                          <Eye className="size-4 text-muted-foreground hover:text-foreground" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </DashboardCard>

      {/* Details Modal */}
      <RequestDetailsModal
        payment={selectedPayment}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onAccept={handleAccept}
        onReject={handleReject}
        onViewInvoice={handleViewInvoice}
      />

      {/* Generated Printable Student Invoice Modal */}
      {generatedInvoiceData && (
        <StudentInvoiceModal
          student={generatedInvoiceData.student}
          transaction={generatedInvoiceData.transaction}
          isOpen={isInvoiceModalOpen}
          onClose={() => setIsInvoiceModalOpen(false)}
        />
      )}
    </div>
  );
}
