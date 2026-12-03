/**
 * Single source of truth for public support contact details.
 * Set NEXT_PUBLIC_WHATSAPP_NUMBER (e.g. 01XXXXXXXXX or 8801XXXXXXXXX) to publish a phone number.
 * When it is unset, no phone number is published anywhere and links fall back to email.
 */
export const SUPPORT_EMAIL = "support@aihaat.shop";

export function normalizeBdPhoneDigits(raw?: string | null): string | null {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("880") && digits.length === 13) return digits;
  if (digits.startsWith("0") && digits.length === 11) return `88${digits}`;
  if (digits.length === 10 && digits.startsWith("1")) return `880${digits}`;
  return null;
}

/** Digits only, e.g. 8801XXXXXXXXX, or null when no real number is configured. */
export const SUPPORT_PHONE_DIGITS = normalizeBdPhoneDigits(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);

/** E.164 form, e.g. +8801XXXXXXXXX, or null. */
export const SUPPORT_PHONE_E164 = SUPPORT_PHONE_DIGITS ? `+${SUPPORT_PHONE_DIGITS}` : null;

/** WhatsApp chat URL, or a mailto fallback when no number is configured. */
export function supportWhatsAppUrl(text?: string): string {
  if (!SUPPORT_PHONE_DIGITS) {
    return `mailto:${SUPPORT_EMAIL}`;
  }
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${SUPPORT_PHONE_DIGITS}${query}`;
}
