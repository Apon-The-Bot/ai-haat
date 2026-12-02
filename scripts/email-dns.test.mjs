// Run: node --experimental-strip-types --test scripts/email-dns.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeSpfRecords, analyzeDkimRecords, analyzeDmarcRecords, isValidSelector, domainFromAddress } from "../src/lib/diagnostics/email-dns-core.ts";
import { htmlToPlainText, resolveReplyTo, buildDkimOptions } from "../src/lib/email-hygiene-core.ts";

test("SPF: valid records pass", () => {
  assert.equal(analyzeSpfRecords(["v=spf1 include:_spf.aihaat.shop ~all"]).verdict, "pass");
  assert.equal(analyzeSpfRecords(["v=spf1 -all"]).verdict, "pass");
});

test("SPF: missing record is reported with a recommended value", () => {
  const r = analyzeSpfRecords(["google-site-verification=abc"], "aihaat.shop");
  assert.equal(r.verdict, "missing");
  assert.match(r.recommended, /v=spf1/);
});

test("SPF: two SPF records are a PermError", () => {
  const r = analyzeSpfRecords(["v=spf1 include:a.example ~all", "v=spf1 include:b.example -all"]);
  assert.equal(r.verdict, "fail");
  assert.equal(r.records.length, 2);
});

test("SPF: +all and ?all are unsafe", () => {
  assert.equal(analyzeSpfRecords(["v=spf1 +all"]).verdict, "fail");
  assert.equal(analyzeSpfRecords(["v=spf1 ?all"]).verdict, "fail");
});

test("DKIM: valid key passes, empty p= is a revoked key, missing is reported", () => {
  assert.equal(analyzeDkimRecords(["v=DKIM1; k=rsa; p=MIIBIjAN"], "default").verdict, "pass");
  assert.equal(analyzeDkimRecords(["v=DKIM1; k=rsa; p="], "default").verdict, "fail");
  assert.equal(analyzeDkimRecords([], "hostingermail-a").verdict, "missing");
});

test("DMARC: none warns, quarantine and reject pass, missing is reported", () => {
  assert.equal(analyzeDmarcRecords(["v=DMARC1; p=none; rua=mailto:x@y.z"]).verdict, "warn");
  assert.equal(analyzeDmarcRecords(["v=DMARC1; p=quarantine"]).verdict, "pass");
  assert.equal(analyzeDmarcRecords(["v=DMARC1; p=reject; adkim=s"]).verdict, "pass");
  assert.equal(analyzeDmarcRecords([]).verdict, "missing");
  assert.match(analyzeDmarcRecords([]).recommended, /p=quarantine/);
});

test("selector and sender-domain validation", () => {
  assert.equal(isValidSelector("hostingermail-a"), true);
  assert.equal(isValidSelector("bad selector!"), false);
  assert.equal(isValidSelector(""), false);
  assert.equal(domainFromAddress('"AI Haat" <noreply@AIHaat.shop>'), "aihaat.shop");
  assert.equal(domainFromAddress(undefined), "aihaat.shop");
});

test("htmlToPlainText strips scripts, styles and tags, keeps links and line breaks", () => {
  const html = '<html><head><style>p{color:red}</style></head><body><script>alert(1)</script>'
    + '<h1>Order &amp; Delivery</h1><p>Hello <b>Rahim</b>,<br>Your key is ready.</p>'
    + '<a href="https://aihaat.shop/orders/1">Track order</a></body></html>';
  const text = htmlToPlainText(html);
  assert.ok(!text.includes("alert"));
  assert.ok(!text.includes("color:red"));
  assert.ok(!/<[a-z]/i.test(text));
  assert.ok(text.includes("Order & Delivery"));
  assert.ok(text.includes("Hello Rahim,"));
  assert.ok(text.includes("Your key is ready."));
  assert.ok(text.includes("Track order (https://aihaat.shop/orders/1)"));
});

test("reply-to resolution prefers explicit, then SMTP_REPLY_TO, then the store default", () => {
  assert.equal(resolveReplyTo("a@x.com", {}), "a@x.com");
  assert.equal(resolveReplyTo(undefined, { SMTP_REPLY_TO: "help@aihaat.shop" }), "help@aihaat.shop");
  assert.equal(resolveReplyTo(undefined, {}), "delivery@aihaat.shop");
});

test("DKIM options are only built when all three variables are present, and keys get real newlines", () => {
  assert.equal(buildDkimOptions({ DKIM_DOMAIN: "aihaat.shop", DKIM_SELECTOR: "default" }), null);
  const opts = buildDkimOptions({ DKIM_DOMAIN: "aihaat.shop", DKIM_SELECTOR: "default", DKIM_PRIVATE_KEY: "-----BEGIN-----\\nABC\\n-----END-----" });
  assert.equal(opts.privateKey, "-----BEGIN-----\nABC\n-----END-----");
  assert.equal(opts.keySelector, "default");
});
