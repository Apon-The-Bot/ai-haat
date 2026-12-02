// Run: node --experimental-strip-types --test scripts/telegram-alert.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { claimAlertSlot, resetAlertCooldownsForTests } from "../src/lib/monitoring/telegram-alert.ts";

test("alert key is suppressed for 15 minutes", () => {
  resetAlertCooldownsForTests();
  const t0 = 1_000_000;
  assert.equal(claimAlertSlot("order:1", t0), true);
  assert.equal(claimAlertSlot("order:1", t0 + 60_000), false);
  assert.equal(claimAlertSlot("order:1", t0 + 15 * 60_000 + 1), true);
  assert.equal(claimAlertSlot("order:2", t0), true);
});

test("tracked keys stay bounded", () => {
  resetAlertCooldownsForTests();
  for (let i = 0; i < 500; i++) claimAlertSlot(`k${i}`, 1);
  // The oldest key was evicted, so it can alert again immediately.
  assert.equal(claimAlertSlot("k0", 2), true);
});
