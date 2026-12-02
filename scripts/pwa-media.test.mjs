// Run: node --experimental-strip-types --test scripts/pwa-media.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decideUpload, targetSize, safeOutputName, MAX_BYTES } from "../src/lib/media/image-optimize-core.ts";
import { classifyRequest, staleCacheNames, CACHE_NAME, BYPASS_PREFIXES, PRECACHE_URLS, isStaticPath } from "../src/lib/pwa/sw-rules-core.ts";

// ─── Image upload policy ──────────────────────────────────────

test("upload MIME validation: rasters optimise, vector/animated pass through, others reject", () => {
  assert.equal(decideUpload({ mime: "image/jpeg", bytes: 1000, kind: "product" }).action, "optimize");
  assert.equal(decideUpload({ mime: "image/PNG", bytes: 1000, kind: "banner" }).action, "optimize");
  assert.equal(decideUpload({ mime: "image/webp", bytes: 1000, kind: "avatar" }).action, "optimize");
  assert.equal(decideUpload({ mime: "image/svg+xml", bytes: 1000, kind: "generic" }).action, "passthrough");
  assert.equal(decideUpload({ mime: "image/gif", bytes: 1000, kind: "generic" }).action, "passthrough");
  assert.equal(decideUpload({ mime: "application/pdf", bytes: 1000, kind: "generic" }).action, "reject");
  assert.equal(decideUpload({ mime: "text/html", bytes: 1000, kind: "generic" }).action, "reject");
});

test("size limits: empty and oversized files are rejected", () => {
  assert.equal(decideUpload({ mime: "image/png", bytes: 0, kind: "product" }).action, "reject");
  assert.equal(decideUpload({ mime: "image/png", bytes: MAX_BYTES, kind: "product" }).action, "optimize");
  assert.equal(decideUpload({ mime: "image/png", bytes: MAX_BYTES + 1, kind: "product" }).action, "reject");
});

test("target edge depends on use: banners 1200px, product images 800px", () => {
  const banner = decideUpload({ mime: "image/jpeg", bytes: 1, kind: "banner" });
  const product = decideUpload({ mime: "image/jpeg", bytes: 1, kind: "product" });
  assert.equal(banner.targetEdge, 1200);
  assert.equal(product.targetEdge, 800);
  assert.equal(banner.outputExt, "webp");
});

test("downscale only: large images shrink, small images are never enlarged", () => {
  assert.deepEqual(targetSize(2400, 1200, 1200), { width: 1200, height: 600 });
  assert.deepEqual(targetSize(600, 300, 800), { width: 600, height: 300 });
  assert.deepEqual(targetSize(1000, 4000, 800), { width: 200, height: 800 });
});

test("output names are safe: ASCII, no path parts, single extension", () => {
  assert.equal(safeOutputName("../../evil Name (1).PNG", "webp"), "evil-name-1.webp");
  assert.equal(safeOutputName("C:\\Users\\x\\Logo.jpg", "webp"), "logo.webp");
  assert.equal(safeOutputName("", "webp", "product"), "product.webp");
});

// ─── Service worker cache policy ──────────────────────────────

const req = (method, pathname, mode = "cors", sameOrigin = true) => ({ method, pathname, mode, sameOrigin });

test("bypass: APIs, admin, checkout, cart, orders, feeds, OG and renew are never cached", () => {
  for (const p of ["/api/orders", "/api/admin/orders", "/admin", "/admin/renewals", "/checkout", "/checkout/recover/abc", "/cart", "/orders/123", "/feed/google.xml", "/og/product/x.png", "/renew/tok", "/unsubscribe/marketing", "/payment/webhook", "/webhook/pp", "/account"]) {
    assert.equal(classifyRequest(req("GET", p, "navigate")), "bypass", p);
    assert.equal(classifyRequest(req("GET", p, "cors")), "bypass", p);
  }
});

test("bypass: every non-GET request, even to a static-looking path", () => {
  assert.equal(classifyRequest(req("POST", "/icons/icon-192.png")), "bypass");
  assert.equal(classifyRequest(req("PUT", "/product/x")), "bypass");
  assert.equal(classifyRequest(req("DELETE", "/api/x")), "bypass");
});

test("cross-origin requests are left to the network", () => {
  assert.equal(classifyRequest(req("GET", "/_next/static/a.js", "no-cors", false)), "passthrough");
});

test("static assets are cache-first", () => {
  assert.equal(classifyRequest(req("GET", "/_next/static/chunks/app.js", "no-cors")), "static");
  assert.equal(classifyRequest(req("GET", "/icons/icon-512.png", "no-cors")), "static");
  assert.equal(classifyRequest(req("GET", "/fonts/hind.woff2", "cors")), "static");
  assert.equal(isStaticPath("/images/banner.webp"), true);
});

test("storefront navigations are network-first (classified as navigation)", () => {
  assert.equal(classifyRequest(req("GET", "/shop", "navigate")), "navigation");
  assert.equal(classifyRequest(req("GET", "/product/chatgpt-plus", "navigate")), "navigation");
  assert.equal(classifyRequest(req("GET", "/", "navigate")), "navigation");
});

test("cache name is versioned and activate removes older aihaat caches only", () => {
  assert.equal(CACHE_NAME, "aihaat-static-v1");
  assert.deepEqual(staleCacheNames(["aihaat-static-v0", "aihaat-static-v1", "other-cache"]), ["aihaat-static-v0"]);
});

test("precache is limited to the offline page and brand icons", () => {
  assert.deepEqual([...PRECACHE_URLS].sort(), ["/apple-touch-icon.png", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png", "/offline"]);
});

test("public/sw.js mirrors the rules core exactly (no drift)", () => {
  const sw = readFileSync("public/sw.js", "utf8");
  const listOf = (name) => {
    const m = new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`).exec(sw);
    assert.ok(m, `sw.js is missing ${name}`);
    return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  };
  assert.deepEqual(listOf("BYPASS_PREFIXES"), [...BYPASS_PREFIXES]);
  assert.deepEqual(listOf("PRECACHE_URLS"), [...PRECACHE_URLS]);
  assert.match(sw, new RegExp(`const CACHE_NAME = "${CACHE_NAME}"`));
});
