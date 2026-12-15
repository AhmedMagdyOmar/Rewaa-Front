import { getWhatsAppUrl } from "@/components/ui/phone-link";
import { SUPPORT_WHATSAPP_PHONE } from "@/config/nav-config";

/**
 * Builds the support WhatsApp deep link with a prefilled message:
 * `https://wa.me/<digits>?text=<encoded message>`.
 * The (localized) message text lives in messages/{ar,en}.json under `supportWhatsApp`.
 */
export function buildSupportWhatsAppUrl(message?: string): string {
  const base = getWhatsAppUrl(SUPPORT_WHATSAPP_PHONE);
  if (base === "#") return base;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
