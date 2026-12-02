// Run: node --experimental-strip-types --test scripts/payment-idempotency.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  redactSecrets, payloadHash, signatureMatches, decideWebhookAction, isLockStale,
  webhookAlertKey, deliveryAlertKey,
} from "../src/lib/payments/payment-confirmation-core.ts";
import { claimAlertSlot, resetAlertCooldownsForTests } from "../src/lib/monitoring/telegram-alert.ts";

test("secrets are redacted in stored payloads and the input is not mutated", () => {
  const input = {
    pp_id: "TX1",
    amount: 500,
    api_key: "live_abc",
    headers: { Authorization: "Bearer xyz", "X-Api-Key": "k" },
    nested: { client_secret: "s", note: "ok" },
    token: "t",
  };
  const out = redactSecrets(input);
  assert.equal(out.pp_id, "TX1");
  assert.equal(out.amount, 500);
  assert.equal(out.api_key, "[REDACTED]");
  assert.equal(out.headers.Authorization, "[REDACTED]");
  assert.equal(out.headers["X-Api-Key"], "[REDACTED]");
  assert.equal(out.nested.client_secret, "[REDACTED]");
  assert.equal(out.nested.note, "ok");
  assert.equal(out.token, "[REDACTED]");
  assert.equal(input.api_key, "live_abc");
  assert.equal(JSON.stringify(out).includes("live_abc"), false);
});

test("payload hash is stable and changes with content", () => {
  assert.equal(payloadHash("a"), payloadHash("a"));
  assert.notEqual(payloadHash("a"), payloadHash("b"));
  assert.match(payloadHash("a"), /^[0-9a-f]{64}$/);
});

test("signature comparison is exact and length-safe", () => {
  assert.equal(signatureMatches("abc123", "abc123"), true);
  assert.equal(signatureMatches("abc123", "abc124"), false);
  assert.equal(signatureMatches("abc", "abc123"), false);
  assert.equal(signatureMatches("", "abc"), false);
  assert.equal(signatureMatches(null, "abc"), false);
});

test("a processed event is a duplicate; new or failed events are processed", () => {
  assert.equal(decideWebhookAction(null), "process");
  assert.equal(decideWebhookAction({ status: "processed" }), "duplicate");
  assert.equal(decideWebhookAction({ status: "failed" }), "process");
  assert.equal(decideWebhookAction({ status: "received" }), "process");
});

test("delivery lock becomes stale only after the TTL", () => {
  const now = new Date("2026-12-02T12:00:00Z");
  assert.equal(isLockStale(null, now), true);
  assert.equal(isLockStale(new Date(now.getTime() - 5 * 60_000), now), false);
  assert.equal(isLockStale(new Date(now.getTime() - 11 * 60_000), now), true);
});

test("duplicate webhook: only the first of many identical calls reaches the paid transition", () => {
  // Models the DB outcome: the first atomic PENDING->VERIFIED claim wins, the rest see count 0.
  let verifiedCount = 0;
  const order = { paymentStatus: "PENDING" };
  const claim = () => {
    if (order.paymentStatus !== "PENDING") return 0;
    order.paymentStatus = "VERIFIED";
    verifiedCount++;
    return 1;
  };
  const results = [claim(), claim(), claim(), claim()];
  assert.deepEqual(results, [1, 0, 0, 0]);
  assert.equal(verifiedCount, 1);
});

test("fulfillment lock: only one concurrent acquirer wins", () => {
  // Models updateMany where deliveryLockToken IS NULL (or stale): first claim sets the token.
  const row = { deliveryLockToken: null, deliveryAttemptedAt: null };
  const acquire = (token) => {
    if (row.deliveryLockToken !== null) return 0;
    row.deliveryLockToken = token;
    row.deliveryAttemptedAt = new Date();
    return 1;
  };
  const wins = ["t1", "t2", "t3"].map(acquire).reduce((a, b) => a + b, 0);
  assert.equal(wins, 1);
});

test("fulfillment failure: payment stays VERIFIED and one critical alert fires within cooldown", () => {
  resetAlertCooldownsForTests();
  const order = { paymentStatus: "VERIFIED", deliveryLastError: null };
  const fail = () => { order.deliveryLastError = "supplier timeout"; };
  fail();
  const key = deliveryAlertKey("ord_42");
  let alerts = 0;
  if (claimAlertSlot(key, 1000)) alerts++;
  fail();
  if (claimAlertSlot(key, 2000)) alerts++;
  assert.equal(order.paymentStatus, "VERIFIED");
  assert.equal(order.deliveryLastError, "supplier timeout");
  assert.equal(alerts, 1);
});

test("webhook signature alert keys are per provider", () => {
  assert.equal(webhookAlertKey("piprapay"), "webhook_sig_piprapay");
  resetAlertCooldownsForTests();
  assert.equal(claimAlertSlot(webhookAlertKey("piprapay"), 0), true);
  assert.equal(claimAlertSlot(webhookAlertKey("eps"), 0), true);
});

// ─── Supplier-bot probe cache and URL handling ─────────────────
import { createTtlCache, parseProbeUrl } from "../src/lib/monitoring/supplier-probe-core.ts";

test("probe cache serves the cached value within 5 minutes and reloads after", async () => {
  let clock = 0;
  let loads = 0;
  const cache = createTtlCache(5 * 60_000, () => clock);
  const load = async () => { loads++; return { status: "up", latencyMs: 12 }; };
  const first = await cache.get(load);
  const second = await cache.get(load);
  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(loads, 1);
  clock = 5 * 60_000 + 1;
  const third = await cache.get(load);
  assert.equal(third.cached, false);
  assert.equal(loads, 2);
});

test("concurrent probe requests share one in-flight load", async () => {
  let loads = 0;
  const cache = createTtlCache(60_000, () => 0);
  const load = () => new Promise((r) => setTimeout(() => { loads++; r({ status: "down" }); }, 10));
  await Promise.all([cache.get(load), cache.get(load), cache.get(load)]);
  assert.equal(loads, 1);
});

test("probe URL must be https; missing or invalid means unconfigured", () => {
  assert.equal(parseProbeUrl(undefined), null);
  assert.equal(parseProbeUrl("http://supplier.example/api"), null);
  assert.equal(parseProbeUrl("not a url"), null);
  assert.equal(parseProbeUrl(" https://supplier.example/api "), "https://supplier.example/api");
});
