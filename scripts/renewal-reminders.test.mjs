// Run: node --experimental-strip-types --test scripts/renewal-reminders.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeExpiry, dhakaDateKey, formatDhaka, classifyReminderWindow, countdownLabel,
  listUnsubscribeHeaders, buildRenewalEmail, buildWhatsAppUrl, buildGmailComposeUrl, DAY_MS,
} from "../src/lib/growth/subscription-core.ts";

test("expiry = startsAt + durationDays; null means non-expiring", () => {
  const start = new Date("2026-12-01T00:00:00Z");
  assert.equal(computeExpiry(start, 30).toISOString(), "2026-12-31T00:00:00.000Z");
  assert.equal(computeExpiry(start, null), null);
  assert.equal(computeExpiry(start, 0), null);
});

test("Asia/Dhaka date is used for calendar and display", () => {
  // 2026-12-01 20:00 UTC is already 2026-12-02 02:00 in Dhaka (UTC+6, no DST).
  const d = new Date("2026-12-01T20:00:00Z");
  assert.equal(dhakaDateKey(d), "2026-12-02");
  assert.match(formatDhaka(d), /02 Dec 2026, 02:00 \(BST\)/);
});

test("reminder windows: pre-expiry, expiry day, expired", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  assert.equal(classifyReminderWindow(new Date(now.getTime() + 2 * DAY_MS), now, 3), "pre");
  assert.equal(classifyReminderWindow(new Date(now.getTime() + 5 * DAY_MS), now, 3), "none");
  assert.equal(classifyReminderWindow(new Date(now.getTime() + 3600_000), now, 3), "due");
  assert.equal(classifyReminderWindow(new Date(now.getTime() - 3 * DAY_MS), now, 3), "expired");
});

test("countdown badges", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  assert.equal(countdownLabel(new Date(now.getTime() + 2 * DAY_MS + 1000), now).label, "3d left");
  assert.equal(countdownLabel(new Date(now.getTime() - 3 * DAY_MS), now).label, "Expired 3d ago");
});

test("renewal email has HTML, plain text, and escaped product name", () => {
  const mail = buildRenewalEmail({
    customerName: "Rahim <b>",
    productTitle: "ChatGPT <Plus>",
    expiresAt: new Date("2026-12-12T00:00:00Z"),
    renewUrl: "https://aihaat.shop/renew/tok123",
    unsubscribeUrl: "https://aihaat.shop/unsubscribe/marketing?token=abc",
  });
  assert.match(mail.html, /এক ক্লিকে রিনিউ করুন/);
  assert.match(mail.text, /https:\/\/aihaat\.shop\/renew\/tok123/);
  assert.ok(!mail.html.includes("<Plus>"));
  assert.ok(mail.html.includes("ChatGPT &lt;Plus&gt;"));
  assert.match(mail.subject, /ChatGPT <Plus>/);
});

test("RFC 8058 one-click headers", () => {
  const h = listUnsubscribeHeaders("https://aihaat.shop/unsubscribe/marketing?token=x");
  assert.equal(h["List-Unsubscribe"], "<https://aihaat.shop/unsubscribe/marketing?token=x>");
  assert.equal(h["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
});

test("WhatsApp and Gmail URLs encode Bangla text safely", () => {
  const wa = buildWhatsAppUrl("8801712345678", "নবায়ন: https://aihaat.shop/renew/a&b");
  assert.ok(wa.startsWith("https://wa.me/8801712345678?text="));
  assert.ok(!wa.includes(" "));
  assert.equal(new URL(wa).searchParams.get("text"), "নবায়ন: https://aihaat.shop/renew/a&b");
  const gm = buildGmailComposeUrl("a@b.com", "বিষয় & টেস্ট", "লাইন ১\nলাইন ২");
  const u = new URL(gm);
  assert.equal(u.searchParams.get("su"), "বিষয় & টেস্ট");
  assert.equal(u.searchParams.get("body"), "লাইন ১\nলাইন ২");
});

// ─── Renewal engine: decisions, claims, and renewal matching ───
import {
  reminderKind, preClaimWhere, dueClaimWhere, isRenewalMatch, webhookEventFor,
} from "../src/lib/growth/renewal-job-core.ts";
import { computeExpiry as expiryFor } from "../src/lib/growth/subscription-core.ts";

const NOW = new Date("2026-12-10T12:00:00Z");
const subRow = (over = {}) => ({
  id: "sub_1", status: "active", orderId: "ord_old", productId: "p1", variantId: "v1",
  customerEmail: "buyer@example.com", customerPhone: "8801712345678",
  expiresAt: new Date(NOW.getTime() + 2 * DAY_MS), reminderPreSentAt: null, reminderDueSentAt: null,
  renewedOrderId: null, ...over,
});

test("expiry for a delivered item uses startsAt + duration (30 days)", () => {
  assert.equal(expiryFor(new Date("2026-12-01T00:00:00Z"), 30).toISOString(), "2026-12-31T00:00:00.000Z");
});

test("pre-expiry reminder fires inside the lead window, once", () => {
  assert.equal(reminderKind(subRow(), NOW, 3, false), "pre");
  assert.equal(reminderKind(subRow({ reminderPreSentAt: NOW }), NOW, 3, false), "skip");
});

test("expiry-day reminder fires within 24h of expiry, once", () => {
  const due = subRow({ expiresAt: new Date(NOW.getTime() + 3600_000) });
  assert.equal(reminderKind(due, NOW, 3, false), "due");
  assert.equal(reminderKind({ ...due, reminderDueSentAt: NOW }, NOW, 3, false), "skip");
});

test("opted-out customers and non-active subscriptions are never reminded", () => {
  assert.equal(reminderKind(subRow(), NOW, 3, true), "skip");
  assert.equal(reminderKind(subRow({ status: "renewed" }), NOW, 3, false), "skip");
  assert.equal(reminderKind(subRow({ status: "cancelled" }), NOW, 3, false), "skip");
});

test("atomic claim predicates only match rows not yet claimed", () => {
  assert.deepEqual(preClaimWhere("s1"), { id: "s1", status: "active", reminderPreSentAt: null });
  assert.deepEqual(dueClaimWhere("s1"), { id: "s1", status: "active", reminderDueSentAt: null });
});

test("renewal match: same customer, same variant, new order", () => {
  const order = { id: "ord_new", customerEmail: "buyer@example.com", customerPhone: null, productId: "p1", variantId: "v1" };
  assert.equal(isRenewalMatch(subRow(), order, NOW), true);
  assert.equal(isRenewalMatch(subRow(), { ...order, variantId: "v2" }, NOW), false);
  assert.equal(isRenewalMatch(subRow(), { ...order, customerEmail: "other@example.com" }, NOW), false);
  assert.equal(isRenewalMatch(subRow(), { ...order, id: "ord_old" }, NOW), false);
  assert.equal(isRenewalMatch(subRow({ status: "cancelled" }), order, NOW), false);
});

test("renewal match: lapsed subscriptions count only within 7 days of expiry", () => {
  const order = { id: "ord_new", customerEmail: "buyer@example.com", customerPhone: null, productId: "p1", variantId: "v1" };
  const recentlyLapsed = subRow({ status: "expired", expiresAt: new Date(NOW.getTime() - 3 * DAY_MS) });
  const longLapsed = subRow({ status: "expired", expiresAt: new Date(NOW.getTime() - 10 * DAY_MS) });
  assert.equal(isRenewalMatch(recentlyLapsed, order, NOW), true);
  assert.equal(isRenewalMatch(longLapsed, order, NOW), false);
});

test("webhook event names match the spec", () => {
  assert.equal(webhookEventFor("pre"), "subscription.expiring_soon");
  assert.equal(webhookEventFor("due"), "subscription.expiring_soon");
  assert.equal(webhookEventFor("expired"), "subscription.expired");
});

// ─── Admin renewal tabs, follow-up message, and Dhaka day bounds ───
import { renewalTabWhere, endOfDhakaDay, buildRenewalFollowUpMessage, RENEWAL_TABS } from "../src/lib/growth/subscription-core.ts";

test("every admin tab has a predicate and the tab set matches the spec", () => {
  assert.deepEqual([...RENEWAL_TABS], ["expiring_3d", "expiring_today", "expired_7d", "renewed", "active"]);
  const now = new Date("2026-12-10T12:00:00Z");
  for (const t of RENEWAL_TABS) assert.ok(renewalTabWhere(t, now));
  assert.equal(renewalTabWhere("renewed", now).status, "renewed");
  const soon = renewalTabWhere("expiring_3d", now);
  assert.equal(soon.expiresAt.lte.getTime() - now.getTime(), 3 * DAY_MS);
});

test("'expiring today' ends at the last instant of the Asia/Dhaka day", () => {
  // 2026-12-10 12:00 UTC = 18:00 Dhaka on 10 Dec. Day ends 23:59:59 Dhaka = 17:59:59 UTC.
  assert.equal(endOfDhakaDay(new Date("2026-12-10T12:00:00Z")).toISOString(), "2026-12-10T17:59:59.000Z");
});

test("renewal follow-up message is Bangla, includes the Dhaka expiry and the link", () => {
  const msg = buildRenewalFollowUpMessage({
    customerName: "রহিম", productTitle: "ChatGPT Plus", expiresAt: new Date("2026-12-12T00:00:00Z"),
    renewUrl: "https://aihaat.shop/renew/tok",
  });
  assert.match(msg, /ChatGPT Plus/);
  assert.match(msg, /12 Dec 2026, 06:00 \(BST\)/);
  assert.ok(msg.includes("https://aihaat.shop/renew/tok"));
});

// ─── Unified growth settings and duration validation ───
import {
  GROWTH_DEFAULTS, applyGrowthPatch, clampInt, maskSecret, mergeWebhookSecret, cleanWebhookUrl, toPublicGrowthSettings,
} from "../src/lib/growth/growth-settings-core.ts";
import { parseDurationDays } from "../src/lib/growth/duration-days.ts";

test("growth settings clamp numeric ranges and keep defaults for bad input", () => {
  assert.equal(clampInt(1, 5, 1440, 20), 5);
  assert.equal(clampInt(99999, 5, 1440, 20), 1440);
  assert.equal(clampInt("abc", 5, 1440, 20), 20);
  const { settings, errors } = applyGrowthPatch(GROWTH_DEFAULTS, { abandonedDelayMins: 1, renewalLeadDays: 400 });
  assert.equal(settings.abandonedDelayMins, 5);
  assert.equal(settings.renewalLeadDays, 30);
  assert.deepEqual(errors, []);
});

test("webhook URL must be https; invalid input reports an error and is not stored", () => {
  assert.deepEqual(cleanWebhookUrl("http://hook.example/x").error, "Webhook URL must use https");
  assert.equal(cleanWebhookUrl("https://hook.example/x").value, "https://hook.example/x");
  const { settings, errors } = applyGrowthPatch(GROWTH_DEFAULTS, { growthWebhookUrl: "http://bad.example" });
  assert.equal(settings.growthWebhookUrl, null);
  assert.equal(errors.length, 1);
});

test("secrets are masked for responses and blank input preserves the stored secret", () => {
  assert.equal(maskSecret("supersecret1234"), "••••••1234");
  assert.equal(maskSecret(null), null);
  assert.equal(mergeWebhookSecret("", false, "stored"), "stored");
  assert.equal(mergeWebhookSecret(undefined, false, "stored"), "stored");
  assert.equal(mergeWebhookSecret("new-secret", false, "stored"), "new-secret");
  assert.equal(mergeWebhookSecret("", true, "stored"), null);
  const pub = toPublicGrowthSettings({ ...GROWTH_DEFAULTS, growthWebhookSecret: "supersecret1234" });
  assert.equal("growthWebhookSecret" in pub, false);
  assert.equal(pub.growthWebhookSecretMasked, "••••••1234");
  assert.equal(JSON.stringify(pub).includes("supersecret"), false);
});

test("email toggles suppress dispatch without changing the state", () => {
  const off = applyGrowthPatch(GROWTH_DEFAULTS, { abandonedEmailsEnabled: "false", renewalEmailsEnabled: false }).settings;
  assert.equal(off.abandonedEmailsEnabled, false);
  assert.equal(off.renewalEmailsEnabled, false);
  // The job guard is: emailReady = toggle && smtp && email && token. With toggle off, nothing is sent.
  const emailReady = (toggle, smtp, email, token) => toggle && smtp && !!email && !!token;
  assert.equal(emailReady(off.abandonedEmailsEnabled, true, "a@b.com", "t"), false);
  assert.equal(emailReady(GROWTH_DEFAULTS.abandonedEmailsEnabled, true, "a@b.com", "t"), true);
});

test("duration days accept 1..3650 integers or null, and reject everything else", () => {
  assert.equal(parseDurationDays(30), 30);
  assert.equal(parseDurationDays("90"), 90);
  assert.equal(parseDurationDays(null), null);
  assert.equal(parseDurationDays(""), null);
  assert.equal(parseDurationDays(0), null);
  assert.equal(parseDurationDays(-5), null);
  assert.equal(parseDurationDays(30.5), null);
  assert.equal(parseDurationDays(9999), null);
});
