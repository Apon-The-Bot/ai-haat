// Run: node --experimental-strip-types --test scripts/analytics-attribution.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseGa4ClientId, parseGa4SessionId, readGa4Identifiers } from "../src/lib/analytics/ga-cookies.ts";
import { isExcludedReferrer, classifyReferrer } from "../src/lib/analytics/referrer-rules.ts";

test("parses GA4 client id from _ga cookie", () => {
  assert.equal(parseGa4ClientId("GA1.1.1234567890.1700000000"), "1234567890.1700000000");
  assert.equal(parseGa4ClientId("garbage"), null);
  assert.equal(parseGa4ClientId(null), null);
});

test("parses GS1 and GS2 session cookies", () => {
  assert.equal(parseGa4SessionId("GS1.1.1700000001.3.1.1700000100.0.0.0"), "1700000001");
  assert.equal(parseGa4SessionId("GS2.1.s1700000002$o5$g1$t1700000200$j60$l0$h0"), "1700000002");
  assert.equal(parseGa4SessionId("GS2.1.x"), null);
});

test("reads identifiers from a full Cookie header", () => {
  const header = "foo=bar; _ga=GA1.1.111.222; _ga_ABC123=GS2.1.s333444555$o1$g1";
  assert.deepEqual(readGa4Identifiers(header, "G-ABC123"), { ga4ClientId: "111.222", ga4SessionId: "333444555" });
  assert.deepEqual(readGa4Identifiers(header, "not-valid"), { ga4ClientId: "111.222", ga4SessionId: null });
});

test("payment gateways and own site never overwrite last-touch", () => {
  assert.equal(isExcludedReferrer("https://securepay.sslcommerz.com/x", "aihaat.shop"), true);
  assert.equal(isExcludedReferrer("https://www.bkash.com/pay", "aihaat.shop"), true);
  assert.equal(isExcludedReferrer("https://aihaat.shop/checkout", "aihaat.shop"), true);
  assert.equal(isExcludedReferrer("https://facebook.com/", "aihaat.shop"), false);
  assert.equal(isExcludedReferrer("https://evilbkash.com.attacker.net/", "aihaat.shop"), false);
});

test("classifies fallback sources", () => {
  assert.deepEqual(classifyReferrer("https://www.google.com/"), { source: "google", medium: "organic" });
  assert.deepEqual(classifyReferrer("https://m.facebook.com/x"), { source: "facebook", medium: "social" });
  assert.deepEqual(classifyReferrer(null), { source: "direct", medium: "none" });
});

// ─── Order attribution wiring ──────────────────────────────────
import { extractOrderAttribution, sanitizeText } from "../src/lib/analytics/order-attribution.ts";
import { buildGa4PurchasePayload } from "../src/lib/analytics/ga4-payload.ts";

const cookieJson = (obj) => `aihaat_last_touch=${encodeURIComponent(JSON.stringify(obj))}`;
const firstJson = (obj) => `aihaat_first_touch=${encodeURIComponent(JSON.stringify(obj))}`;

test("extracts UTM and click ids from payload and cookie", () => {
  const out = extractOrderAttribution({
    cookieHeader: cookieJson({ gclid: "G123", utmSource: "google", utmMedium: "cpc" }),
    payload: { utmCampaign: "launch", utmSource: "google" },
    ga4MeasurementId: "G-ABC123",
  });
  assert.equal(out.utmSource, "google");
  assert.equal(out.utmCampaign, "launch");
  assert.equal(out.gclid, "G123");
  assert.ok(out.attributionData.lastTouch);
});

test("earlier paid click survives a later direct visit (first-touch fallback)", () => {
  const cookieHeader = [
    firstJson({ utmSource: "facebook", utmCampaign: "eid", fbclid: "FB1" }),
    cookieJson({ landingPage: "/shop", timestamp: 1 }),
  ].join("; ");
  const out = extractOrderAttribution({ cookieHeader, payload: {} });
  assert.equal(out.utmSource, "facebook");
  assert.equal(out.utmCampaign, "eid");
  assert.equal(out.fbclid, "FB1");
});

test("gateway-only payload referrer does not replace stored last-touch", () => {
  const cookieHeader = cookieJson({ utmSource: "google", utmMedium: "cpc" });
  const out = extractOrderAttribution({
    cookieHeader,
    payload: { referrer: "https://securepay.sslcommerz.com/return" },
  });
  assert.equal(out.utmSource, "google");
  assert.equal(out.utmMedium, "cpc");
});

test("malformed cookie JSON degrades to null without throwing", () => {
  const out = extractOrderAttribution({ cookieHeader: "aihaat_last_touch=%7Bnot-json", payload: null });
  assert.equal(out.utmSource, null);
  assert.equal(out.attributionData, null);
});

test("strings are stripped of tags and control chars and capped", () => {
  assert.equal(sanitizeText("<script>x</script>ok\u0000"), "xok");
  assert.equal(sanitizeText("a".repeat(500)).length, 120);
  const out = extractOrderAttribution({ payload: { utmSource: "<img src=x onerror=alert(1)>fb" } });
  assert.ok(!out.utmSource.includes("<"));
});

test("GA4 ids come from cookies and invalid payload ids are ignored", () => {
  const cookieHeader = "_ga=GA1.1.111.222; _ga_ABC123=GS2.1.s333444555$o1$g1";
  const out = extractOrderAttribution({
    cookieHeader,
    payload: { ga4ClientId: "evil<script>", ga4SessionId: "not-a-number" },
    ga4MeasurementId: "G-ABC123",
  });
  assert.equal(out.ga4ClientId, "111.222");
  assert.equal(out.ga4SessionId, "333444555");
});

test("GA4 payload uses saved ids first and falls back only when null", () => {
  const base = { orderNumber: "AH1", totalBDT: 500, discountBDT: 0, items: [
    { productId: "p1", variationId: null, productName: "ChatGPT", variationName: "", priceBDT: 500, quantity: 1 },
  ] };
  const saved = buildGa4PurchasePayload({ ...base, ga4ClientId: "111.222", ga4SessionId: "333444555" });
  assert.equal(saved.client_id, "111.222");
  assert.equal(saved.events[0].params.session_id, "333444555");

  const fallback = buildGa4PurchasePayload({ ...base, ga4ClientId: null, ga4SessionId: null });
  assert.match(fallback.client_id, /^\d+\.\d+$/);
  assert.equal(fallback.events[0].params.engagement_time_msec, 100);
});

test("GA4 payload contains no PII fields", () => {
  const payload = buildGa4PurchasePayload({
    orderNumber: "AH2", totalBDT: 100, discountBDT: 0, ga4ClientId: null, ga4SessionId: null,
    items: [{ productId: "p1", variationId: null, productName: "Tool", variationName: "", priceBDT: 100, quantity: 1 }],
  });
  const json = JSON.stringify(payload);
  assert.ok(!/@|customerEmail|customerPhone|customerName|ip_override|user_id/.test(json));
});

// ─── Attribution report aggregation ────────────────────────────
import { aggregateAttribution, periodStart, parsePeriod } from "../src/lib/analytics/attribution-report-core.ts";

test("report groups by source and campaign, counts paid orders and revenue, and computes AOV", () => {
  const rows = [
    { utmSource: "facebook", utmCampaign: "eid", paymentStatus: "VERIFIED", count: 2, revenue: 1000 },
    { utmSource: "facebook", utmCampaign: "eid", paymentStatus: "PENDING", count: 1, revenue: 500 },
    { utmSource: "google", utmCampaign: "cpc", paymentStatus: "VERIFIED", count: 1, revenue: 300 },
    { utmSource: null, utmCampaign: null, paymentStatus: "FAILED", count: 4, revenue: 800 },
  ];
  const { lines, totals } = aggregateAttribution(rows);
  const fb = lines.find((l) => l.source === "facebook");
  assert.equal(fb.totalOrders, 3);
  assert.equal(fb.paidOrders, 2);
  assert.equal(fb.paidRevenueBdt, 1000);
  assert.equal(fb.avgOrderValueBdt, 500);
  const direct = lines.find((l) => l.source === "direct");
  assert.equal(direct.totalOrders, 4);
  assert.equal(direct.paidRevenueBdt, 0);
  assert.equal(direct.avgOrderValueBdt, 0);
  assert.equal(totals.totalOrders, 8);
  assert.equal(totals.paidOrders, 3);
  assert.equal(totals.paidRevenueBdt, 1300);
  assert.equal(totals.avgOrderValueBdt, 433.33);
});

test("lines are sorted by paid revenue, highest first", () => {
  const { lines } = aggregateAttribution([
    { utmSource: "a", utmCampaign: null, paymentStatus: "VERIFIED", count: 1, revenue: 100 },
    { utmSource: "b", utmCampaign: null, paymentStatus: "VERIFIED", count: 1, revenue: 900 },
  ]);
  assert.deepEqual(lines.map((l) => l.source), ["b", "a"]);
});

test("empty input yields zero totals without dividing by zero", () => {
  const { lines, totals } = aggregateAttribution([]);
  assert.deepEqual(lines, []);
  assert.equal(totals.avgOrderValueBdt, 0);
});

test("period start: today begins at Asia/Dhaka midnight, 7d and 30d subtract days, all is unbounded", () => {
  // 2026-12-10 12:00 UTC = 18:00 Dhaka on 10 Dec, so today starts 2026-12-09T18:00Z.
  const now = new Date("2026-12-10T12:00:00Z");
  assert.equal(periodStart("today", now).toISOString(), "2026-12-09T18:00:00.000Z");
  assert.equal(periodStart("7d", now).toISOString(), "2026-12-03T12:00:00.000Z");
  assert.equal(periodStart("30d", now).toISOString(), "2026-11-10T12:00:00.000Z");
  assert.equal(periodStart("all", now), null);
  assert.equal(parsePeriod("bogus"), "30d");
});

// ─── Orders attribution view helpers ───────────────────────────
import { attributionLabel, readTouches, ga4PurchaseStatus } from "../src/lib/analytics/order-attribution-view.ts";

test("attribution label: source / campaign, or direct when there is no source", () => {
  assert.equal(attributionLabel("facebook", "eid"), "facebook / eid");
  assert.equal(attributionLabel("google", null), "google");
  assert.equal(attributionLabel("  ", "x"), "direct");
  assert.equal(attributionLabel(null, null), "direct");
});

test("readTouches tolerates unexpected JSON shapes without throwing", () => {
  assert.deepEqual(readTouches(null), { firstTouch: null, lastTouch: null });
  assert.deepEqual(readTouches("text"), { firstTouch: null, lastTouch: null });
  const t = readTouches({ firstTouch: { utmSource: "fb" }, lastTouch: "bad" });
  assert.equal(t.firstTouch.utmSource, "fb");
  assert.equal(t.lastTouch, null);
});

test("GA4 purchase status: Not sent when empty or invalid, Sent with Dhaka time when set", () => {
  assert.equal(ga4PurchaseStatus(null).sent, false);
  assert.equal(ga4PurchaseStatus("not-a-date").sent, false);
  const sent = ga4PurchaseStatus("2026-12-10T12:00:00Z");
  assert.equal(sent.sent, true);
  assert.match(sent.label, /10 Dec 2026, 18:00 \(Asia\/Dhaka\)/);
});
