// Pure subscription and renewal helpers. No prisma or framework imports, so they run in node --test.

export const DAY_MS = 24 * 60 * 60 * 1000;
export const DHAKA_TZ = "Asia/Dhaka";

/** expiresAt = startsAt + durationDays. Returns null for non-expiring products (null or non-positive duration). */
export function computeExpiry(startsAt: Date, durationDays: number | null | undefined): Date | null {
  if (!durationDays || !Number.isFinite(durationDays) || durationDays <= 0) return null;
  return new Date(startsAt.getTime() + Math.trunc(durationDays) * DAY_MS);
}

const dhakaDateParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: DHAKA_TZ, year: "numeric", month: "2-digit", day: "2-digit",
});
const dhakaTimeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: DHAKA_TZ, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
});

/** Calendar date in Asia/Dhaka as YYYY-MM-DD. */
export function dhakaDateKey(date: Date): string {
  return dhakaDateParts.format(date);
}

/** Human-readable expiry in Asia/Dhaka, e.g. "02 Dec 2026, 14:30 (Asia/Dhaka)". */
export function formatDhaka(date: Date): string {
  return `${dhakaTimeFormat.format(date)} (BST)`;
}

export type ReminderWindow = "pre" | "due" | "expired" | "none";

/**
 * Classifies an active subscription for the reminder job.
 * pre: expires within leadDays (and not yet expired). due: within 24h either side of expiry. expired: more than 24h past.
 */
export function classifyReminderWindow(expiresAt: Date, now: Date, leadDays: number): ReminderWindow {
  const delta = expiresAt.getTime() - now.getTime();
  if (delta < -DAY_MS) return "expired";
  if (Math.abs(delta) <= DAY_MS) return "due";
  if (delta > 0 && delta <= leadDays * DAY_MS) return "pre";
  return "none";
}

/** Badge text such as "2d left", "Today", or "Expired 1d ago". */
export function countdownLabel(expiresAt: Date, now: Date): { label: string; tone: "warn" | "urgent" | "expired" | "ok" } {
  const delta = expiresAt.getTime() - now.getTime();
  if (delta < -DAY_MS) {
    return { label: `Expired ${Math.floor(-delta / DAY_MS)}d ago`, tone: "expired" };
  }
  if (delta < 0) return { label: "Expired today", tone: "expired" };
  if (dhakaDateKey(expiresAt) === dhakaDateKey(now)) return { label: "Today", tone: "urgent" };
  const days = Math.ceil(delta / DAY_MS);
  return { label: `${days}d left`, tone: days <= 3 ? "warn" : "ok" };
}

/** RFC 8058 headers for non-transactional mail. */
export function listUnsubscribeHeaders(url: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${url}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Coupon offered in renewal reminders. Must exist and be active in the coupons table (see scripts/seed-coupons.mjs). */
export const RENEWAL_COUPON_CODE = "RENEW10";

/** Bangla renewal reminder with HTML and plain-text bodies. Dates are in Asia/Dhaka. */
export function buildRenewalEmail(input: {
  customerName: string | null;
  productTitle: string;
  expiresAt: Date;
  renewUrl: string;
  unsubscribeUrl: string;
  couponCode?: string | null;
}): { subject: string; html: string; text: string } {
  const name = input.customerName?.trim() || "গ্রাহক";
  const when = formatDhaka(input.expiresAt);
  const subject = `${input.productTitle} — মেয়াদ শেষ হওয়ার আগে রিনিউ করুন`;
  const text = [
    `আসসালামু আলাইকুম ${name},`,
    "",
    `আপনার "${input.productTitle}" প্ল্যানের মেয়াদ ${when} তারিখে শেষ হবে।`,
    "নিরবচ্ছিন্ন সেবা পেতে এক ক্লিকে রিনিউ করুন:",
    input.renewUrl,
    ...(input.couponCode ? ["", `রিনিউ করলে কুপন কোড ${input.couponCode} ব্যবহার করে ১০% ছাড় পান।`] : []),
    "",
    "ধন্যবাদ,",
    "AI Haat",
    "",
    `রিমাইন্ডার বন্ধ করতে: ${input.unsubscribeUrl}`,
  ].join("\n");
  const html = `<!doctype html><html lang="bn"><body style="font-family:system-ui,sans-serif;color:#1e293b">
<p>আসসালামু আলাইকুম ${escapeHtml(name)},</p>
<p>আপনার <strong>${escapeHtml(input.productTitle)}</strong> প্ল্যানের মেয়াদ <strong>${escapeHtml(when)}</strong> তারিখে শেষ হবে।</p>
${input.couponCode ? `<p>রিনিউ করলে কুপন কোড <strong>${escapeHtml(input.couponCode)}</strong> ব্যবহার করে ১০% ছাড় পান।</p>` : ""}
<p><a href="${escapeHtml(input.renewUrl)}" style="display:inline-block;padding:12px 20px;background:#7c3aed;color:#fff;border-radius:10px;text-decoration:none">এক ক্লিকে রিনিউ করুন</a></p>
<p>ধন্যবাদ,<br>AI Haat</p>
<p style="font-size:12px;color:#64748b"><a href="${escapeHtml(input.unsubscribeUrl)}">রিমাইন্ডার বন্ধ করতে এখানে ক্লিক করুন</a></p>
</body></html>`;
  return { subject, html, text };
}

/** wa.me link with a URL-encoded message. Phone must already be normalised to 8801XXXXXXXXX. */
export function buildWhatsAppUrl(phone8801: string, message: string): string {
  return `https://wa.me/${phone8801}?text=${encodeURIComponent(message)}`;
}

/** Gmail compose link with encoded subject and body. */
export function buildGmailComposeUrl(to: string, subject: string, body: string): string {
  const params = new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

/** Admin tab predicates (Prisma-shaped, built without a prisma import). */
export const RENEWAL_TABS = ["expiring_3d", "expiring_today", "expired_7d", "renewed", "active"] as const;
export type RenewalTab = (typeof RENEWAL_TABS)[number];

/** Last instant of the Asia/Dhaka calendar day containing `now`. */
export function endOfDhakaDay(now: Date): Date {
  return new Date(`${dhakaDateKey(now)}T23:59:59+06:00`);
}

export function renewalTabWhere(tab: RenewalTab, now: Date) {
  const day = 24 * 60 * 60 * 1000;
  switch (tab) {
    case "expiring_3d":
      return { status: "active", expiresAt: { gt: now, lte: new Date(now.getTime() + 3 * day) } };
    case "expiring_today":
      return { status: "active", expiresAt: { gt: now, lte: endOfDhakaDay(now) } };
    case "expired_7d":
      return { status: { in: ["active", "expired"] }, expiresAt: { lte: now, gte: new Date(now.getTime() - 7 * day) } };
    case "renewed":
      return { status: "renewed" };
    case "active":
    default:
      return { status: "active" };
  }
}

/** Bangla renewal follow-up for admin WhatsApp and Gmail actions. Dates are Asia/Dhaka. */
export function buildRenewalFollowUpMessage(input: {
  customerName: string | null;
  productTitle: string;
  expiresAt: Date;
  renewUrl: string;
}): string {
  const name = input.customerName?.trim() || "প্রিয় গ্রাহক";
  return `আসসালামু আলাইকুম ${name}, আপনার "${input.productTitle}" প্ল্যানের মেয়াদ ${formatDhaka(input.expiresAt)} তারিখে শেষ হবে। নিরবচ্ছিন্ন সেবা পেতে এক ক্লিকে রিনিউ করুন: ${input.renewUrl} — AI Haat`;
}
