// Run: node --experimental-strip-types --test scripts/abandoned-checkout-job.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAbandonedCheckoutEmail, buildFollowUpMessage } from "../src/lib/growth/abandoned-checkout-email.ts";
import { buildWhatsAppUrl, buildGmailComposeUrl } from "../src/lib/growth/subscription-core.ts";
import { decideEligibility, claimWhere } from "../src/lib/growth/abandoned-checkout-job-core.ts";

const email = buildAbandonedCheckoutEmail({
  customerName: "রহিম <x>",
  items: [{ title: "ChatGPT Plus", quantity: 2, unitPriceBdt: 1200 }],
  totalBdt: 2400,
  recoveryUrl: "https://aihaat.shop/checkout/recover/tok_ABC",
  unsubscribeUrl: "https://aihaat.shop/unsubscribe/marketing?token=t",
  now: new Date("2026-12-01T20:00:00Z"),
});

test("email has HTML and plain text with the Bangla CTA and recovery link", () => {
  assert.match(email.html, /অর্ডার সম্পন্ন করুন/);
  assert.ok(email.text.includes("https://aihaat.shop/checkout/recover/tok_ABC"));
  assert.ok(email.html.includes("রহিম &lt;x&gt;"));
  assert.ok(!email.html.includes("<x>"));
});

test("email uses Asia/Dhaka time and RFC 8058 headers", () => {
  assert.match(email.text, /02 Dec 2026, 02:00 \(BST\)/);
  assert.equal(email.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.equal(email.headers["List-Unsubscribe"], "<https://aihaat.shop/unsubscribe/marketing?token=t>");
});

test("email defaults the greeting when no name is known", () => {
  const e = buildAbandonedCheckoutEmail({ customerName: null, items: [], totalBdt: 0, recoveryUrl: "u", unsubscribeUrl: "v", now: new Date() });
  assert.match(e.text, /^প্রিয় গ্রাহক,/);
});

test("WhatsApp and Gmail links encode Bangla text and the recovery URL", () => {
  const msg = buildFollowUpMessage("রহিম", "https://aihaat.shop/checkout/recover/tok_ABC");
  const wa = new URL(buildWhatsAppUrl("8801712345678", msg));
  assert.equal(wa.hostname, "wa.me");
  assert.equal(wa.pathname, "/8801712345678");
  assert.equal(wa.searchParams.get("text"), msg);
  const gm = new URL(buildGmailComposeUrl("a@b.com", "বিষয়", msg));
  assert.equal(gm.searchParams.get("body"), msg);
});

const base = {
  status: "active", convertedOrderId: null, remindedAt: null, reminderCount: 0,
  customerEmail: "a@b.com", customerPhone: null, expiresAt: new Date("2026-12-05T00:00:00Z"),
  updatedAt: new Date("2026-12-01T10:00:00Z"),
};
const now = new Date("2026-12-01T11:00:00Z");

test("drafts linked to an order are never eligible", () => {
  assert.equal(decideEligibility({ ...base, convertedOrderId: "ord_1" }, now, 20).action, "skip");
});

test("only active, unreminded drafts older than the delay are eligible", () => {
  assert.equal(decideEligibility(base, now, 20).action, "candidate");
  assert.equal(decideEligibility({ ...base, updatedAt: new Date("2026-12-01T10:55:00Z") }, now, 20).action, "skip");
  assert.equal(decideEligibility({ ...base, reminderCount: 1 }, now, 20).action, "skip");
  assert.equal(decideEligibility({ ...base, customerEmail: null, customerPhone: null }, now, 20).action, "skip");
});

test("opted-out contacts are suppressed before any claim", () => {
  const d = decideEligibility(base, now, 20, { optedOut: true });
  assert.equal(d.action, "opt_out");
});

test("an existing recent paid order suppresses the reminder", () => {
  const d = decideEligibility(base, now, 20, { hasRecentOrder: true });
  assert.equal(d.action, "auto_recover");
});

test("claim predicate enforces at-most-once", () => {
  const where = claimWhere("row_1");
  assert.deepEqual(where, { id: "row_1", status: "active", convertedOrderId: null, remindedAt: null, reminderCount: 0 });
});
