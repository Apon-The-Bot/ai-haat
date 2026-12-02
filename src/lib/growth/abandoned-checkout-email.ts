// Pure builders for abandonment reminders. No prisma or framework imports.

import { formatDhaka } from "./subscription-core.ts";
import { buildWhatsAppUrl, buildGmailComposeUrl, listUnsubscribeHeaders } from "./subscription-core.ts";

export interface RecoveryLineView {
  title: string;
  quantity: number;
  unitPriceBdt: number;
}

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

const fmtBdt = (n: number) => `৳ ${Math.round(n).toLocaleString("en-US")}`;

export function buildAbandonedCheckoutEmail(input: {
  customerName: string | null;
  items: RecoveryLineView[];
  totalBdt: number;
  recoveryUrl: string;
  unsubscribeUrl: string;
  now: Date;
}): { subject: string; html: string; text: string; headers: Record<string, string> } {
  const name = input.customerName?.trim() || "প্রিয় গ্রাহক";
  const when = formatDhaka(input.now);
  const subject = "আপনার অর্ডারটি এখনো সম্পন্ন হয়নি — AI Haat";
  const lines = input.items.map((i) => `• ${i.title} × ${i.quantity} — ${fmtBdt(i.unitPriceBdt * i.quantity)}`);
  const text = [
    `${name},`,
    "",
    "আপনি আমাদের স্টোরে কিছু প্রোডাক্ট সিলেক্ট করেছিলেন, কিন্তু অর্ডারটি সম্পন্ন হয়নি।",
    "",
    ...lines,
    `মোট: ${fmtBdt(input.totalBdt)}`,
    "",
    `অর্ডার সম্পন্ন করুন: ${input.recoveryUrl}`,
    "",
    `(${when}, Asia/Dhaka)`,
    `রিমাইন্ডার বন্ধ করতে: ${input.unsubscribeUrl}`,
  ].join("\n");
  const html = `<!doctype html><html lang="bn"><body style="font-family:system-ui,sans-serif;color:#1e293b">
<p>${esc(name)},</p>
<p>আপনি আমাদের স্টোরে কিছু প্রোডাক্ট সিলেক্ট করেছিলেন, কিন্তু অর্ডারটি সম্পন্ন হয়নি।</p>
<ul>${input.items.map((i) => `<li>${esc(i.title)} × ${i.quantity} — ${esc(fmtBdt(i.unitPriceBdt * i.quantity))}</li>`).join("")}</ul>
<p><strong>মোট: ${esc(fmtBdt(input.totalBdt))}</strong></p>
<p><a href="${esc(input.recoveryUrl)}" style="display:inline-block;padding:12px 20px;background:#7c3aed;color:#fff;border-radius:10px;text-decoration:none">অর্ডার সম্পন্ন করুন</a></p>
<p style="font-size:12px;color:#64748b">${esc(when)} (Asia/Dhaka)</p>
<p style="font-size:12px"><a href="${esc(input.unsubscribeUrl)}">রিমাইন্ডার বন্ধ করতে এখানে ক্লিক করুন</a></p>
</body></html>`;
  return { subject, html, text, headers: listUnsubscribeHeaders(input.unsubscribeUrl) };
}

export { buildWhatsAppUrl, buildGmailComposeUrl };

/** Admin follow-up message (Bangla, formal-friendly). */
export function buildFollowUpMessage(name: string | null, recoveryUrl: string): string {
  const who = name?.trim() || "প্রিয় গ্রাহক";
  return `assalamu alaikum ${who}, আপনি AI Haat-এ কিছু প্রোডাক্ট সিলেক্ট করেছিলেন কিন্তু অর্ডারটি সম্পন্ন হয়নি। এক ক্লিকে অর্ডার সম্পন্ন করতে এই লিংকে যান: ${recoveryUrl}`;
}

export function buildFollowUpSubject(): string {
  return "আপনার AI Haat অর্ডার সম্পন্ন করুন";
}
