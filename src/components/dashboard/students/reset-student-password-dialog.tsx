"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useResetStudentPassword } from "@/hooks/use-students";
import { getErrorMessage } from "@/lib/api-utils";

interface ResetStudentPasswordDialogProps {
  studentId: number | string;
  studentName: string;
  isOpen: boolean;
  onClose: () => void;
}

export function ResetStudentPasswordDialog({
  isOpen,
  onClose,
  ...rest
}: ResetStudentPasswordDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <ResetStudentPasswordForm onClose={onClose} {...rest} />
      </DialogContent>
    </Dialog>
  );
}

function ResetStudentPasswordForm({
  studentId,
  studentName,
  onClose,
}: Omit<ResetStudentPasswordDialogProps, "isOpen">) {
  const t = useTranslations("studentsPage.resetPasswordDialog");
  const tVal = useTranslations("validation");
  const mutation = useResetStudentPassword();
  const [password, setPassword] = React.useState("");
  const [confirmation, setConfirmation] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 8) {
      setError(tVal("passwordMin8"));
      return;
    }
    if (password !== confirmation) {
      setError(tVal("passwordsDoNotMatch"));
      return;
    }
    setError(null);
    try {
      await mutation.mutateAsync({ studentId, password, passwordConfirmation: confirmation });
      toast.success(t("success"));
      onClose();
    } catch (err) {
      setError(getErrorMessage(err) ?? tVal("passwordMin8"));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{t("resetPasswordTitle")}</DialogTitle>
        <DialogDescription>{t("resetPasswordDesc", { name: studentName })}</DialogDescription>
      </DialogHeader>

      <div className="space-y-2">
        <Label htmlFor="student-new-password">{t("newPassword")}</Label>
        <Input
          id="student-new-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="student-confirm-password">{t("confirmPassword")}</Label>
        <Input
          id="student-confirm-password"
          type="password"
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
        />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      <DialogFooter className="gap-2 sm:gap-0">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? t("saving") : t("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
