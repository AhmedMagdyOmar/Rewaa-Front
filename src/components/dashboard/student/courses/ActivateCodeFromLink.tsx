"use client";

import { StudentRedeemCodeDialog } from "@/components/dashboard/student/courses/StudentRedeemCodeDialog";
import { ACTIVATION_CODE_PARAM } from "@/lib/activation-code";
import { useSearchParams } from "next/navigation";
import * as React from "react";

/**
 * Opens the activation dialog with the code filled in when the page was reached from the link in the
 * WhatsApp message or in the QR. The student still confirms: opening a link never uses up a code.
 */
export function ActivateCodeFromLink() {
  const param = useSearchParams().get(ACTIVATION_CODE_PARAM)?.slice(0, 64) ?? null;
  const [lastParam, setLastParam] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [open, setOpen] = React.useState(false);

  if (param !== lastParam) {
    setLastParam(param);
    if (param) {
      setCode(param);
      setOpen(true);
    }
  }

  // Out of the address bar, so that a refresh or the back button does not ask again.
  React.useEffect(() => {
    if (!param) return;
    const url = new URL(window.location.href);
    url.searchParams.delete(ACTIVATION_CODE_PARAM);
    window.history.replaceState(null, "", url);
  }, [param]);

  return code ? (
    <StudentRedeemCodeDialog open={open} onOpenChange={setOpen} defaultCode={code} />
  ) : null;
}
