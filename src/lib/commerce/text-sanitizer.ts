/**
 * Sanitizes supplier product and variation text by stripping emojis
 * and normalizing common foreign-language (Vietnamese) terms into English.
 */
export function stripEmojis(input: string): string {
  return input
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF\uFE0F]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function sanitizeSupplierText(input: string | null | undefined): string {
  if (!input) return "";
  return stripEmojis(input)
    .replace(/\b(\d+)\s*Tháng\b/gi, "$1 Month")
    .replace(/\bTháng\b/gi, "Month")
    .replace(/\b(\d+)\s*Ngày\b/gi, "$1 Days")
    .replace(/\bNgày\b/gi, "Day")
    .replace(/\b(\d+)\s*Năm\b/gi, "$1 Year")
    .replace(/\bNăm\b/gi, "Year")
    .replace(/\b(\d+)\s*Tuần\b/gi, "$1 Week")
    .replace(/\b(\d+)\s*Giờ\b/gi, "$1 Hours")
    .replace(/Full\s*bảo\s*hành/gi, "Full Warranty")
    .replace(/Bảo\s*hành/gi, "Warranty")
    .replace(/Cấp\s*sẵn/gi, "Ready Account")
    .replace(/Chính\s*chủ/gi, "Own Email")
    .replace(/Nâng\s*cấp/gi, "Upgrade")
    .replace(/Tài\s*khoản/gi, "Account")
    .replace(/\s{2,}/g, " ")
    .trim();
}
