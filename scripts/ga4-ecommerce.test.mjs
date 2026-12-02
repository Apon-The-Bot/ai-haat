// Run: node --experimental-strip-types --test scripts/ga4-ecommerce.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildGa4Item, buildGa4Event, catalogItemId, containsPii, shouldSendClientPurchase, purchaseStorageKey,
} from "../src/lib/analytics/ga4-ecommerce-core.ts";
import { getMetaCatalogItemId } from "../src/lib/analytics/meta-catalog-id.ts";

test("item_id matches the Meta and Google feed rule for every variant shape", () => {
  for (const [p, v] of [["prod1", null], ["prod1", "default"], ["prod1", ""], ["prod1", "var9"]]) {
    assert.equal(catalogItemId(p, v), getMetaCatalogItemId(p, v));
  }
  assert.equal(catalogItemId("prod1", "var9"), "prod1:var9");
});

test("items carry BDT-ready numeric price, brand, and variant only when a real variant exists", () => {
  const plain = buildGa4Item({ productId: "p1", productName: "ChatGPT", priceBdt: 1200.456, category: "AI" });
  assert.equal(plain.item_id, "p1");
  assert.equal(plain.price, 1200.46);
  assert.equal(plain.item_brand, "AI Haat");
  assert.equal(plain.item_category, "AI");
  assert.equal("item_variant" in plain, false);

  const variant = buildGa4Item({ productId: "p1", productName: "ChatGPT", variationId: "v2", variationName: "1 Month", priceBdt: 500, quantity: 2 });
  assert.equal(variant.item_id, "p1:v2");
  assert.equal(variant.item_variant, "1 Month");
  assert.equal(variant.quantity, 2);
});

test("event payloads are always BDT and never carry personal data", () => {
  const ev = buildGa4Event("add_to_cart", { value: 500, items: [buildGa4Item({ productId: "p1", productName: "X", priceBdt: 500 })] });
  assert.equal(ev.params.currency, "BDT");
  assert.equal(containsPii(ev), false);
  assert.equal(containsPii({ items: [{ item_id: "p1" }], customerEmail: "a@b.com" }), true);
  assert.equal(containsPii({ phone: "01712345678" }), true);
  assert.equal(containsPii({ ip_address: "1.2.3.4" }), true);
});

test("client purchase is suppressed when server MP is enabled", () => {
  assert.equal(shouldSendClientPurchase({ serverPurchaseEnabled: true, transactionId: "AH1", alreadySent: false }), false);
});

test("client purchase fires once per transaction when server MP is off", () => {
  const sessionStore = new Map();
  const attempt = (tx) => {
    const key = purchaseStorageKey(tx);
    const send = shouldSendClientPurchase({ serverPurchaseEnabled: false, transactionId: tx, alreadySent: sessionStore.has(key) });
    if (send) sessionStore.set(key, "1");
    return send;
  };
  assert.equal(attempt("AH1"), true);
  assert.equal(attempt("AH1"), false); // page refresh
  assert.equal(attempt("AH2"), true);
  assert.equal(shouldSendClientPurchase({ serverPurchaseEnabled: false, transactionId: "", alreadySent: false }), false);
});
