"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  CheckCircle,
  CreditCard,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PermissionDenied } from "@/components/dashboard/common/permission-denied";
import { usePermissions } from "@/hooks/use-can";
import {
  useCreatePaymentAccount,
  useDeletePaymentAccount,
  usePaymentAccounts,
  useUpdatePaymentAccount,
} from "@/hooks/use-billing";
import { AUTHORITIES, isForbiddenError } from "@/lib/permissions";
import { resolveErrorMessage } from "@/lib/api-utils";
import type { CustomAxiosError } from "@/lib/apiClient";
import type { StorePaymentAccountData } from "@/lib/api/billing-service";
import type { BackendPaymentAccount } from "@/types/api-contracts";
import { PaymentAccountDialog, mapServerErrors } from "./payment-account-dialog";

export function PaymentAccountsSection() {
  const t = useTranslations("settings.paymentAccounts");
  const tCommon = useTranslations("common");

  const { data, isLoading, error } = usePaymentAccounts();
  const { can } = usePermissions();
  const canCreate = can(AUTHORITIES.paymentAccount.create);
  const canUpdate = can(AUTHORITIES.paymentAccount.update);
  const canDelete = can(AUTHORITIES.paymentAccount.delete);

  const createMutation = useCreatePaymentAccount();
  const updateMutation = useUpdatePaymentAccount();
  const deleteMutation = useDeletePaymentAccount();

  const accounts = data ?? [];
  const hasActive = accounts.some((a) => a.is_active);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState<BackendPaymentAccount | null>(null);
  const [serverErrors, setServerErrors] = useState<Partial<Record<string, string>>>({});
  const [accountToDelete, setAccountToDelete] = useState<BackendPaymentAccount | null>(null);

  const displayName = (a: BackendPaymentAccount) =>
    a.account_name?.ar || a.account_name?.en || String(a.id);

  const typeLabel = (type: string) =>
    t.has(`types.${type}` as Parameters<typeof t.has>[0])
      ? t(`types.${type}` as Parameters<typeof t>[0])
      : type;

  const handleError = (err: unknown) => {
    const validation = (err as CustomAxiosError)?.validationErrors;
    if (validation) setServerErrors(mapServerErrors(validation));
    toast.error(resolveErrorMessage(err, tCommon("genericError")));
  };

  const handleSave = async (payload: StorePaymentAccountData) => {
    setServerErrors({});
    try {
      if (accountToEdit) {
        await updateMutation.mutateAsync({ accountId: accountToEdit.id, data: payload });
        toast.success(t("toasts.updated"));
      } else {
        await createMutation.mutateAsync(payload);
        toast.success(t("toasts.created"));
      }
      setDialogOpen(false);
    } catch (err) {
      handleError(err);
    }
  };

  const handleToggle = async (a: BackendPaymentAccount) => {
    // Update validates the full payload, so resend the stored account with is_active flipped.
    const bank = a.bank_details;
    try {
      await updateMutation.mutateAsync({
        accountId: a.id,
        data: {
          type: a.type as StorePaymentAccountData["type"],
          account_name: { ar: a.account_name?.ar ?? "", en: a.account_name?.en ?? "" },
          account_number: a.account_number,
          instapay_username: a.instapay_username ?? null,
          payment_link: a.payment_link ?? null,
          bank_name: bank?.bank_name ?? null,
          account_holder_name: bank?.account_holder_name ?? null,
          iban: bank?.iban ?? null,
          swift_code: bank?.swift_code ?? null,
          branch_name: bank?.branch_name ?? null,
          instructions: { ar: a.instructions?.ar ?? "", en: a.instructions?.en ?? "" },
          is_active: !a.is_active,
        },
      });
      toast.success(a.is_active ? t("toasts.deactivated") : t("toasts.activated"));
    } catch (err) {
      toast.error(resolveErrorMessage(err, tCommon("genericError")));
    }
  };

  const handleConfirmDelete = async () => {
    if (!accountToDelete) return;
    try {
      await deleteMutation.mutateAsync(accountToDelete.id);
      toast.success(t("toasts.deleted"));
      setAccountToDelete(null);
    } catch (err) {
      toast.error(resolveErrorMessage(err, tCommon("genericError")));
    }
  };

  if (isForbiddenError(error)) return <PermissionDenied />;

  const showActions = canUpdate || canDelete;

  return (
    <div className="bg-card border rounded-xl p-5 max-sm:p-4 md:p-6 shadow-xs space-y-5 max-sm:space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-sm:gap-3 border-b pb-4">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <CreditCard className="size-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight">{t("title")}</h2>
            <p className="text-xs text-muted-foreground">{t("subtitle")}</p>
          </div>
        </div>
        {canCreate && (
          <Button
            onClick={() => {
              setAccountToEdit(null);
              setServerErrors({});
              setDialogOpen(true);
            }}
            className="gap-1.5 shrink-0 max-sm:h-10 max-sm:w-full"
          >
            <Plus className="size-4" />
            <span>{t("add")}</span>
          </Button>
        )}
      </div>

      {!isLoading && accounts.length > 0 && !hasActive && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          {t("noActiveWarning")}
        </div>
      )}

      <div className="rounded-lg border overflow-hidden max-lg:-mx-3 max-lg:-my-3">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow className="*:text-start">
              <TableHead>{t("columns.name")}</TableHead>
              <TableHead>{t("columns.type")}</TableHead>
              <TableHead>{t("columns.number")}</TableHead>
              <TableHead className="w-28">{t("columns.status")}</TableHead>
              {showActions && (
                <TableHead className="w-16 text-end">{t("columns.actions")}</TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                  <div className="flex items-center justify-center gap-2">
                    <Loader2 className="size-4 animate-spin text-primary" />
                    <span className="text-xs">{t("loading")}</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : accounts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-40 text-center">
                  <div className="mx-auto max-w-md space-y-1">
                    <p className="text-sm font-semibold">{t("empty.title")}</p>
                    <p className="text-xs text-muted-foreground">{t("empty.description")}</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              accounts.map((a) => (
                <TableRow key={a.id} className="hover:bg-muted/30">
                  <TableCell className="font-medium text-sm">{displayName(a)}</TableCell>
                  <TableCell className="text-sm">{typeLabel(a.type)}</TableCell>
                  <TableCell className="text-xs font-mono" dir="ltr">
                    <span className="block text-start">{a.account_number || "—"}</span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={a.is_active ? "default" : "secondary"}
                      className={
                        a.is_active
                          ? "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 border-emerald-500/30 gap-1 text-[11px]"
                          : "gap-1 text-muted-foreground text-[11px]"
                      }
                    >
                      {a.is_active ? (
                        <CheckCircle className="size-3" />
                      ) : (
                        <XCircle className="size-3" />
                      )}
                      <span>{a.is_active ? t("statusActive") : t("statusInactive")}</span>
                    </Badge>
                  </TableCell>
                  {showActions && (
                    <TableCell className="text-end">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 rounded-md text-muted-foreground hover:text-foreground"
                          >
                            <MoreVertical className="size-4" />
                            <span className="sr-only">{t("columns.actions")}</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          {canUpdate && (
                            <>
                              <DropdownMenuItem
                                onClick={() => {
                                  setAccountToEdit(a);
                                  setServerErrors({});
                                  setDialogOpen(true);
                                }}
                                className="gap-2 cursor-pointer"
                              >
                                <Pencil className="size-4 text-muted-foreground" />
                                <span>{t("actions.edit")}</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleToggle(a)}
                                className="gap-2 cursor-pointer"
                              >
                                {a.is_active ? (
                                  <>
                                    <XCircle className="size-4 text-amber-600" />
                                    <span>{t("actions.deactivate")}</span>
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle className="size-4 text-emerald-600" />
                                    <span>{t("actions.activate")}</span>
                                  </>
                                )}
                              </DropdownMenuItem>
                            </>
                          )}
                          {canDelete && (
                            <>
                              {canUpdate && <DropdownMenuSeparator />}
                              <DropdownMenuItem
                                onClick={() => setAccountToDelete(a)}
                                className="gap-2 cursor-pointer text-destructive focus:text-destructive"
                              >
                                <Trash2 className="size-4" />
                                <span>{t("actions.delete")}</span>
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PaymentAccountDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        accountToEdit={accountToEdit}
        isSaving={createMutation.isPending || updateMutation.isPending}
        serverErrors={serverErrors}
        onClearServerErrors={() => setServerErrors({})}
        onSave={handleSave}
      />

      <Dialog
        open={!!accountToDelete}
        onOpenChange={(o) => {
          if (!o) setAccountToDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("deleteDialog.title")}</DialogTitle>
            <DialogDescription>
              {t("deleteDialog.description", {
                name: accountToDelete ? displayName(accountToDelete) : "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button variant="outline" onClick={() => setAccountToDelete(null)}>
              {t("deleteDialog.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
            >
              {t("deleteDialog.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
