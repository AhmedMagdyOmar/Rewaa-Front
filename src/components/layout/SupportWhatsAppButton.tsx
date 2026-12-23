"use client";

import { useTranslations } from "next-intl";
import { WhatsAppIcon } from "@/components/ui/phone-link";
import { buildSupportWhatsAppUrl } from "@/lib/support-whatsapp";
import { useIsSupportWhatsAppHidden } from "@/lib/support-whatsapp-visibility";

interface SupportWhatsAppButtonProps {
  /** Known logged-in student: prefills "I'm {name} – {phone}". */
  name?: string;
  phone?: string;
}

/**
 * Floating WhatsApp support bubble, fixed in the bottom corner at the end of the line (left in
 * Arabic, right in English). Hidden while a screen registers
 * itself via `useHideSupportWhatsApp` (in-progress exam attempt).
 */
export function SupportWhatsAppButton({ name, phone }: SupportWhatsAppButtonProps) {
  const t = useTranslations("supportWhatsApp");
  const hidden = useIsSupportWhatsAppHidden();
  if (hidden) return null;

  const message = name && phone ? t("messageUser", { name, phone }) : t("messageGeneric");
  const href = buildSupportWhatsAppUrl(message);
  if (href === "#") return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("label")}
      title={t("label")}
      className="fixed end-4 z-40 flex size-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/25 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 sm:size-14"
      style={{
        bottom:
          "calc(1rem + var(--mobile-bottom-nav-height, 0px) + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <WhatsAppIcon className="size-8" />
    </a>
  );
}
