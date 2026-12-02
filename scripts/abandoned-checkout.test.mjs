// Run: node --experimental-strip-types --test scripts/abandoned-checkout.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeBdPhone, normalizeEmail, createUnsubscribeToken, verifyUnsubscribeToken,
  revalidateCartSnapshot, liveKey, matchesForSuppression, generateRecoveryToken, cleanText,
} from "../src/lib/growth/abandoned-checkout-core.ts";

test("normalizeBdPhone accepts valid BD mobile formats", () => {
  assert.equal(normalizeBdPhone("01712345678"), "8801712345678");
  assert.equal(normalizeBdPhone("+8801712345678"), "8801712345678");
  assert.equal(normalizeBdPhone("8801712345678"), "8801712345678");
  assert.equal(normalizeBdPhone("017-1234 5678"), "8801712345678");
  assert.equal(normalizeBdPhone(" +880 1712-345678 "), "8801712345678");
});

test("normalizeBdPhone rejects invalid input", () => {
  assert.equal(normalizeBdPhone("0212345678"), null);
  assert.equal(normalizeBdPhone("0171234567"), null);
  assert.equal(normalizeBdPhone("01012345678"), null);
  assert.equal(normalizeBdPhone("abc"), null);
  assert.equal(normalizeBdPhone(null), null);
});

test("normalizeEmail trims, lowercases and validates", () => {
  assert.equal(normalizeEmail("  Buyer@Example.COM "), "buyer@example.com");
  assert.equal(normalizeEmail("no-at-sign.com"), null);
  assert.equal(normalizeEmail("a b@x.com"), null);
  assert.equal(normalizeEmail(undefined), null);
});

test("recovery tokens are 43-char URL-safe and unique", () => {
  const a = generateRecoveryToken();
  const b = generateRecoveryToken();
  assert.match(a, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(a, b);
});

test("cleanText strips tags and control characters", () => {
  assert.equal(cleanText("<b>Hi</b>\u0000 there", 50), "Hi there");
  assert.equal(cleanText("   ", 10), null);
});

const KEY = "test-secret-0123456789";

test("unsubscribe token verifies when valid and fails when tampered", () => {
  const token = createUnsubscribeToken({ email: "Buyer@Example.com", source: "abandoned_checkout" }, KEY);
  assert.ok(token);
  const ok = verifyUnsubscribeToken(token, KEY);
  assert.deepEqual(ok, { email: "buyer@example.com", phone: null, source: "abandoned_checkout" });

  const [payload, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ e: "victim@example.com", p: null, s: "x" })).toString("base64url");
  assert.equal(verifyUnsubscribeToken(`${forged}.${sig}`, KEY), null);
  assert.equal(verifyUnsubscribeToken(`${payload}.AAAA`, KEY), null);
  assert.equal(verifyUnsubscribeToken(token, "wrong-key-0123456789"), null);
  assert.equal(verifyUnsubscribeToken("garbage", KEY), null);
});

test("no token is issued without a server secret", () => {
  assert.equal(createUnsubscribeToken({ email: "a@b.com" }, null), null);
});

test("recovery re-prices from live data and drops unavailable items", () => {
  const snapshot = [
    { productId: "p1", variantId: null, title: "A", quantity: 2, unitPriceBdt: 100 },
    { productId: "p2", variantId: "v2", title: "B", quantity: 1, unitPriceBdt: 50 },
    { productId: "p3", variantId: null, title: "C", quantity: 1, unitPriceBdt: 10 },
  ];
  const live = new Map([
    [liveKey("p1", null), { available: true, unitPriceBdt: 120 }], // stale snapshot price replaced
    [liveKey("p2", "v2"), { available: false, unitPriceBdt: 50 }], // out of stock
    // p3 missing entirely: unpublished
  ]);
  const { items, skipped } = revalidateCartSnapshot(snapshot, live);
  assert.equal(items.length, 1);
  assert.equal(items[0].unitPriceBdt, 120);
  assert.equal(items[0].quantity, 2);
  assert.deepEqual(skipped.map((s) => s.productId), ["p2", "p3"]);
});

test("quantities are clamped to a sane range", () => {
  const live = new Map([[liveKey("p1", null), { available: true, unitPriceBdt: 5 }]]);
  const { items } = revalidateCartSnapshot([{ productId: "p1", variantId: null, title: "", quantity: 999, unitPriceBdt: 0 }], live);
  assert.equal(items[0].quantity, 20);
});

const now = new Date("2026-12-02T12:00:00Z");
const row = (over = {}) => ({
  recoveryToken: "tok-A", sessionKey: "sess-1", customerEmail: "buyer@example.com",
  customerPhone: "8801712345678", status: "active", updatedAt: new Date(now.getTime() - 60_000), ...over,
});

test("suppression matches by token, session, email or phone within 48h", () => {
  assert.equal(matchesForSuppression(row(), { recoveryToken: "tok-A" }, now), true);
  assert.equal(matchesForSuppression(row(), { sessionKey: "sess-1" }, now), true);
  assert.equal(matchesForSuppression(row(), { email: " BUYER@example.com " }, now), true);
  assert.equal(matchesForSuppression(row(), { phone: "+8801712345678" }, now), true);
  assert.equal(matchesForSuppression(row(), { email: "other@example.com" }, now), false);
});

test("suppression ignores recovered, opted-out and stale rows", () => {
  assert.equal(matchesForSuppression(row({ status: "recovered" }), { recoveryToken: "tok-A" }, now), false);
  assert.equal(matchesForSuppression(row({ status: "opted_out" }), { recoveryToken: "tok-A" }, now), false);
  const old = row({ updatedAt: new Date(now.getTime() - 49 * 3600_000) });
  assert.equal(matchesForSuppression(old, { recoveryToken: "tok-A" }, now), false);
});

// ─── Recovery cookie parsing and draft-token suppression ───────
import { parseRecoveryCartCookie, matchesForSuppression as matchForTok } from "../src/lib/growth/abandoned-checkout-core.ts";

test("recovery cookie parses valid lines and clamps quantities", () => {
  const raw = JSON.stringify([{ productId: "p1", variantId: "v1", quantity: 999 }, { productId: "p2", variantId: null, quantity: 0 }]);
  assert.deepEqual(parseRecoveryCartCookie(raw), [
    { productId: "p1", variantId: "v1", quantity: 20 },
    { productId: "p2", variantId: null, quantity: 1 },
  ]);
});

test("recovery cookie rejects malformed JSON, non-arrays and hostile ids", () => {
  assert.deepEqual(parseRecoveryCartCookie("{not json"), []);
  assert.deepEqual(parseRecoveryCartCookie(JSON.stringify({ productId: "p1" })), []);
  assert.deepEqual(parseRecoveryCartCookie(null), []);
  const hostile = JSON.stringify([{ productId: "<script>", quantity: 1 }, { productId: "ok1", variantId: "x'; DROP", quantity: 2 }]);
  assert.deepEqual(parseRecoveryCartCookie(hostile), [{ productId: "ok1", variantId: null, quantity: 2 }]);
});

test("recovery cookie caps list length", () => {
  const many = JSON.stringify(Array.from({ length: 80 }, (_, i) => ({ productId: `p${i}`, quantity: 1 })));
  assert.equal(parseRecoveryCartCookie(many).length, 30);
});

test("draft token suppresses even when email and phone differ at payment", () => {
  const now = new Date("2026-12-02T12:00:00Z");
  const draft = { recoveryToken: "tok-XYZ", sessionKey: null, customerEmail: "typed@example.com", customerPhone: null, status: "active", updatedAt: now };
  // Payment used a different email, so only the token matches.
  assert.equal(matchForTok(draft, { recoveryToken: "tok-XYZ", email: "other@example.com" }, now), true);
  assert.equal(matchForTok(draft, { recoveryToken: "tok-OTHER", email: "other@example.com" }, now), false);
});
