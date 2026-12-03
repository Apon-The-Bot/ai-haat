import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import ts from "typescript";

function loadModule(path, dependencies, fetchMock, envOverrides = {}) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
  }).outputText;
  const module = { exports: {} };
  const requireMock = (name) => {
    if (!Object.hasOwn(dependencies, name)) throw new Error(`Unexpected dependency: ${name}`);
    return dependencies[name];
  };
  new Function("require", "module", "exports", "process", "fetch", code)(
    requireMock, module, module.exports, {
      env: {
        NEXTAUTH_SECRET: "synthetic-test-only",
        PIPRAPAY_BASE_URL: "https://gateway.example.test",
        PIPRAPAY_API_KEY: "synthetic-test-only",
        ...envOverrides,
      },
    }, fetchMock
  );
  return module.exports;
}

let session;
class JsonResponse {
  constructor(body, { status = 200 } = {}) { Object.assign(this, { body, status }); }
  static json(body, options) { return new JsonResponse(body, options); }
}
const server = { NextResponse: JsonResponse };
const nextAuth = { getServerSession: async () => session };
const forbiddenDb = new Proxy({}, { get() { throw new Error("Unexpected database access"); } });
const { GET } = loadModule("../src/app/api/auth/me/route.ts", {
  "next/server": server,
  "next-auth": nextAuth,
  "@/lib/auth": { authOptions: {} },
  "@/lib/prisma": { prisma: forbiddenDb },
  "@/lib/mfa/session": {},
  "@/lib/wallet-db": {},
});
const profile = await GET(new Request("https://example.test/api/auth/me?email=admin@example.test"));
assert.equal(profile.status, 401);

let accountStatusUnavailable = false;
const { requireAuth: requireVerifiedAccount, requireAdmin, requireMfaVerified } = loadModule("../src/lib/auth-guard.ts", {
  "next/server": server,
  "next-auth": nextAuth,
  "./auth": { authOptions: {} },
  "./mfa/session": {},
  "./prisma": { prisma: forbiddenDb },
  "./user-control/user-control-service": {
    getUserEffectiveStatus: async () => {
      if (accountStatusUnavailable) throw new Error("Fixture status lookup unavailable");
      return { status: "ACTIVE" };
    },
  },
});
assert.equal((await requireAdmin()).status, 401);
session = { user: { id: "fixture", email: "admin@example.test", role: "USER" } };
assert.equal((await requireVerifiedAccount()).user.id, "fixture");
accountStatusUnavailable = true;
assert.deepEqual(await requireVerifiedAccount(), new JsonResponse(
  { error: "Unable to verify account status" },
  { status: 503 },
));
accountStatusUnavailable = false;
assert.equal((await requireAdmin()).status, 403);
session.user.role = "ADMIN";
assert.equal((await requireAdmin()).user.id, "fixture");
assert.equal((await requireMfaVerified()).status, 503);

let row = { id: "fixture", role: "USER", security: null };
const { authOptions } = loadModule("../src/lib/auth.ts", {
  "next-auth/providers/google": { default: (options) => options },
  "@/utils/email": {},
  "@/lib/prisma": { prisma: { user: { findFirst: async () => row } } },
});
const staleAdmin = { email: "admin@example.test", role: "ADMIN", id: "fixture" };
assert.equal((await authOptions.callbacks.jwt({ token: staleAdmin })).role, "USER");
row = null;
const missing = await authOptions.callbacks.jwt({ token: staleAdmin });
assert.equal(missing.role, "USER");
assert.equal(missing.id, undefined);
console.log("Auth boundary tests passed.");

const { requireAuth } = loadModule("../src/lib/auth-guard.ts", {
  "next/server": server,
  "next-auth": nextAuth,
  "./auth": { authOptions: {} },
  "./mfa/session": {},
  "./prisma": { prisma: forbiddenDb },
  "./user-control/user-control-service": { getUserEffectiveStatus: async () => ({ status: "ACTIVE" }) },
});
const { safeAuthReturn } = loadModule("../src/lib/security/auth-return.ts", {});
assert.equal(safeAuthReturn("/checkout?coupon=SAVE"), "/checkout?coupon=SAVE");
for (const target of ["https://evil.test", "//evil.test", "/\\evil.test", "/x/..//evil.test", "/login?x=1"]) {
  assert.equal(safeAuthReturn(target), "/", target);
}
const common = {
  "next/server": server,
  "@/lib/auth-guard": {
    requireAuth,
    optionalAuth: async () => (session?.user?.email ? requireAuth() : null),
    requireAdminMfa: async () => JsonResponse.json({}, { status: 401 }),
  },
  "@/lib/security/csrf": { isSameOriginMutation: (request) => request.headers.get("origin") === "https://aihaat.shop" },
  "@/lib/rate-limit": { checkRateLimit: () => ({ allowed: true }), getClientIp: () => "fixture" },
  "@/lib/user-control/user-control-service": { checkFeatureEntitlement: async () => ({ allowed: true }) },
  "@/lib/payments/provider-registry": { getActivePaymentProvider: async () => "PIPRAPAY" },
};
const request = (body, origin = "https://aihaat.shop") => new Request("https://aihaat.shop/api/fixture", {
  method: "POST",
  headers: { origin },
  body: JSON.stringify(body),
});
let order = { id: "fixture-order", orderNumber: "AH-FIXTURE", userId: "other", totalBDT: 100, paymentStatus: "PENDING" };
let gatewayCalls = 0;
const epsModule = "@/lib/payments/eps/initialize-attempt";
const payment = loadModule("../src/app/api/payment/create/route.ts", {
  ...common,
  "node:crypto": await import("node:crypto"),
  "@/lib/prisma": { prisma: { order: { findFirst: async () => order } } },
  [epsModule]: { initializeEpsAttempt: () => assert.fail("Legacy flow called EPS") },
}, async (_url, options) => {
  gatewayCalls++;
  const payload = JSON.parse(options.body);
  assert.deepEqual(payload.metadata, { orderId: "AH-FIXTURE", userId: "fixture", email: "buyer@example.test" });
  assert.equal(payload.amount, "100.00");
  return { json: async () => ({ pp_url: "https://gateway.example.test/checkout" }) };
});
let createdOrder;
const orders = loadModule("../src/app/api/orders/route.ts", {
  ...common,
  crypto: await import("node:crypto"),
  "@/lib/prisma": { prisma: {
    $transaction: async (run) => run({ order: { create: async ({ data }) => { createdOrder = data; } } }),
  } },
  "@/lib/orders-db": { saveOrder: () => {} },
  "@/utils/telegram": { sendNewOrderTelegramAlert: async () => {} },
  "@/lib/whatsapp/order-alerts": { sendNewOrderWhatsAppAlert: async () => {} },
  "@/lib/commerce/pricing": { calculateOrderQuote: async () => ({
    isValid: true, quote: { items: [], totalBDT: 100, subtotalBDT: 100, discountBDT: 0 },
  }) },
  "@/lib/audit-logger": {},
  "@/lib/gifting/product-gifting": {},
  "@/lib/analytics/meta-consent": { consentId: () => null },
  "@/lib/analytics/order-attribution": { extractOrderAttribution: () => ({}) },
  "@/lib/analytics/server": {},
  "@/lib/commerce/abandoned-cart": { markCartConverted: async () => {} },
  "@/lib/commerce/affiliates": { attributeOrderToAffiliate: async () => {} },
  "@/lib/commerce/order-sourcing": { resolveOrderItemsSourcing: async () => new Map() },
  "@/lib/growth/abandoned-checkout": { linkCheckoutDraftToOrder: async () => {} },
  "@/lib/growth/subscriptions": { linkRenewalToOrder: async () => {} },
  "@/lib/loyalty/coins": { awardCoinsForOrder: async () => {} },
  "@/lib/notifications": { NOTIFICATION_EVENTS: {}, dispatchNotificationEvent: async () => {} },
});
const gifts = loadModule("../src/app/api/gift/claim/[token]/route.ts", {
  ...common, "@/lib/gifting/product-gifting": {},
});
const delivery = loadModule("../src/app/api/admin/deliver/route.ts", {
  ...common, "@/utils/email": {}, "@/lib/prisma": { prisma: forbiddenDb }, "@/lib/mfa/crypto": {},
  "@/lib/growth/subscriptions": { syncDeliveredSubscriptionsForOrder: async () => {} },
});
const checkout = loadModule("../src/app/checkout/page.tsx", {
  ...common,
  react: { default: { createElement: () => "checkout fixture" } },
  "@/components/checkout/CheckoutPageClient": {},
  "next/navigation": { redirect: (destination) => { throw new Error(destination); } },
});
const giftCards = loadModule("../src/app/api/gift-cards/create/route.ts", {
  ...common,
  "@/lib/prisma": { prisma: forbiddenDb },
  "@/lib/gifting/gift-cards": {
    createGiftCard: async (params) => {
      assert.equal(params.purchasedByUserId, "fixture");
      assert.equal(params.senderEmail, "buyer@example.test");
      return params.amountBDT <= 100 ? { code: "fixture" } : null;
    },
  },
});
session = undefined;
await assert.rejects(() => checkout.default({ searchParams: Promise.resolve({ coupon: "SAVE", renewal: "true" }) }),
  { message: "/login?callbackUrl=%2Fcheckout%3Fcoupon%3DSAVE%26renewal%3Dtrue" });
// Guest checkout: no session is allowed, but an email is required and guests cannot renew or pay for account orders.
assert.equal((await orders.POST(request({}))).status, 400);
assert.equal((await payment.POST(request({ orderId: order.id }))).status, 404);
assert.equal((await orders.POST(request({ customerEmail: "guest@example.test", customerName: "Guest", customerPhone: "01700000000", items: [{}], isRenewal: true, renewedFromOrderId: "x" }))).status, 401);
assert.equal((await orders.POST(request({ customerEmail: "guest@example.test", customerName: "Guest", customerPhone: "01700000000", items: [{}] }))).status, 200);
assert.equal(createdOrder.userId, null);
assert.equal(createdOrder.customerEmail, "guest@example.test");
assert.equal(gatewayCalls, 0);
assert.equal((await delivery.POST(request({}))).status, 401);
assert.equal((await giftCards.POST(request({ amountBDT: 50 }))).status, 401);
assert.equal((await gifts.GET(request({}), { params: Promise.resolve({ token: "fixture" }) })).status, 401);
assert.equal((await gifts.POST(request({}), { params: Promise.resolve({ token: "fixture" }) })).status, 401);
assert.equal(gatewayCalls, 0);

session = { user: { id: "fixture", role: "USER", email: "buyer@example.test" } };
assert.equal(await checkout.default({ searchParams: Promise.resolve({}) }), "checkout fixture");
assert.equal((await giftCards.POST(request({ amountBDT: 150 }))).status, 409);
assert.equal((await giftCards.POST(request({ amountBDT: 50, purchasedByUserId: "spoofed" }))).status, 200);
assert.equal((await payment.POST(request({ orderId: order.id }, "https://evil.test"))).status, 403);
assert.equal((await payment.POST(request({ orderId: order.id }))).status, 404);
order.userId = null;
assert.equal((await payment.POST(request({ orderId: order.id }))).status, 404);
assert.equal(gatewayCalls, 0);
order.userId = session.user.id;
const spoofed = { customerEmail: "other@example.test", metadata: { userId: "other", orderId: "other" } };
assert.equal((await orders.POST(request({ ...spoofed, customerName: "Fixture", customerPhone: "01700000000", items: [{}] }))).status, 200);
assert.equal(createdOrder.userId, session.user.id);
assert.equal(createdOrder.customerEmail, session.user.email);
assert.equal((await payment.POST(request({ ...spoofed, orderId: order.id, amount: 1 }))).status, 200);
assert.equal(gatewayCalls, 1);

let epsCalls = 0;
const epsPayment = loadModule("../src/app/api/payment/create/route.ts", {
  ...common,
  "@/lib/payments/provider-registry": { getActivePaymentProvider: async () => "EPS" },
  "node:crypto": await import("node:crypto"),
  "@/lib/prisma": { prisma: { order: { findFirst: async () => order } } },
  [epsModule]: { initializeEpsAttempt: async (params) => {
    epsCalls++;
    assert.equal(params.userId, "fixture");
    assert.equal(params.reference, "AH-FIXTURE");
    assert.equal(params.purpose, "ORDER");
    assert.equal(params.payment.totalAmount, 100);
    assert.equal(params.payment.customerEmail, "buyer@example.test");
    assert.equal(params.payment.transactionTypeId, 1);
    return { merchantTransactionId: "12345678901234", redirectUrl: "https://sandboxpg.eps.com.bd/checkout" };
  } },
}, () => assert.fail("EPS flow called legacy provider"), {
  EPS_PAYMENT_ENABLED: "true", EPS_MODE: "sandbox",
  EPS_SANDBOX_STORE_ID: "fixture-store", EPS_SANDBOX_MERCHANT_ID: "fixture-merchant",
  PIPRAPAY_BASE_URL: "", PIPRAPAY_API_KEY: "",
});
assert.equal((await epsPayment.POST(request({ orderId: order.id }))).status, 400);
assert.equal(epsCalls, 0);
const epsCheckout = await epsPayment.POST(request({
  ...spoofed, orderId: order.id, amount: 1,
  billing: { name: "Fixture", phone: "01700000000", address: "Test address", city: "Dhaka", state: "Dhaka", postcode: "1205" },
}));
assert.equal(epsCheckout.status, 200);
assert.equal(epsCheckout.body.pp_id, "12345678901234");
assert.equal(epsCalls, 1);

const epsId = "12345678901234";
let epsAttempt = { merchantTransactionId: epsId, userId: "fixture", purpose: "ORDER", state: "PENDING" };
let epsFinalizeCalls = 0;
const epsVerification = loadModule("../src/app/api/payment/eps/wallet/verify/route.ts", {
  ...common,
  "@/lib/prisma": { prisma: { epsPaymentAttempt: { findFirst: async ({ where }) => {
    return where.userId === epsAttempt.userId && where.merchantTransactionId === epsAttempt.merchantTransactionId
      ? epsAttempt : null;
  } } } },
  "@/lib/payments/eps/finalize-wallet": { finalizeEpsWallet: () => assert.fail("Order routed to wallet") },
  "@/lib/payments/eps/finalize-order": { finalizeEpsOrder: async (id, userId) => {
    assert.equal(id, epsId);
    assert.equal(userId, "fixture");
    epsFinalizeCalls++;
    return false;
  } },
});
const verifyRequest = (origin = "https://aihaat.shop") => new Request(
  `https://aihaat.shop/api/payment/eps/wallet/verify?merchantTransactionId=${epsId}`,
  { method: "POST", headers: { origin } },
);
const originalSession = session;
session = undefined;
// Guests cannot verify an attempt that belongs to an account: it looks like "not found".
assert.equal((await epsVerification.POST(verifyRequest())).status, 404);
assert.equal(epsFinalizeCalls, 0);
session = originalSession;
assert.equal((await epsVerification.POST(verifyRequest("https://evil.test"))).status, 403);
epsAttempt.userId = "another-user";
assert.equal((await epsVerification.POST(verifyRequest())).status, 404);
assert.equal(epsFinalizeCalls, 0);
epsAttempt.userId = "fixture";
const unconfirmed = await epsVerification.POST(verifyRequest());
assert.equal(unconfirmed.status, 202);
assert.deepEqual(unconfirmed.body, { status: "PENDING", purpose: "ORDER" });
epsAttempt.state = "FINALIZED";
const completed = await epsVerification.POST(verifyRequest());
assert.equal(completed.status, 200);
assert.deepEqual(completed.body, { status: "FINALIZED", purpose: "ORDER" });
assert.equal(epsFinalizeCalls, 1);

const { Prisma } = await import("@prisma/client");
let recentEpsMfa = false;
let adminEpsState = "PENDING";
let adminEpsAudits = 0;
const adminActor = { user: { id: "fixture-admin", email: "admin@example.test" } };
const adminEps = loadModule("../src/app/api/admin/eps-payments/reconcile/route.ts", {
  ...common,
  "@prisma/client": { Prisma },
  "@/lib/auth-guard": {
    requireAdminMfa: async () => adminActor,
    requireRecentMfa: async () => recentEpsMfa ? adminActor : JsonResponse.json({ code: "STEP_UP_REQUIRED" }, { status: 403 }),
  },
  "@/lib/audit-logger": { logAdminAudit: async () => { adminEpsAudits++; } },
  "@/lib/prisma": { prisma: { epsPaymentAttempt: {
    findUnique: async () => ({ state: adminEpsState, purpose: "ORDER", userId: "fixture" }),
  } } },
  "@/lib/payments/eps/finalize-wallet": { finalizeEpsWallet: () => assert.fail("Order routed to wallet") },
  "@/lib/payments/eps/finalize-order": { finalizeEpsOrder: async () => {
    if (adminEpsState === "PENDING") {
      throw new Prisma.PrismaClientKnownRequestError("Fixture settlement conflict", {
        code: "P2002", clientVersion: "fixture", meta: { target: "eps_payment_attempts_settlementTransactionId_key" },
      });
    }
    assert.fail("Terminal attempt was reprocessed");
  } },
});
const adminEpsRequest = new Request(`https://aihaat.shop/api/admin/eps-payments/reconcile?id=${epsId}`, {
  method: "POST", headers: { origin: "https://aihaat.shop" },
});
assert.equal((await adminEps.POST(adminEpsRequest)).status, 403);
assert.equal(adminEpsAudits, 0);
recentEpsMfa = true;
const adminConflict = await adminEps.POST(adminEpsRequest);
assert.equal(adminConflict.status, 409);
assert.deepEqual(adminConflict.body, { status: "REFERENCE_CONFLICT" });
assert.equal(adminEpsAudits, 1);
adminEpsState = "REVIEW_REQUIRED";
assert.deepEqual((await adminEps.POST(adminEpsRequest)).body, { status: "REVIEW_REQUIRED" });
adminEpsState = "FINALIZED";
assert.deepEqual((await adminEps.POST(adminEpsRequest)).body, { status: "FINALIZED" });
assert.equal(adminEpsAudits, 1);
const epsCronCandidates = [
  { merchantTransactionId: epsId, userId: "fixture", state: "PENDING", purpose: "ORDER", updatedAt: new Date(0) },
  { merchantTransactionId: "12345678901235", userId: "other", state: "PENDING", purpose: "WALLET_TOPUP", updatedAt: new Date(0) },
];
let epsCronQueries = 0;
const epsCron = loadModule("../src/app/api/cron/eps-reconcile/route.ts", {
  ...common,
  "@/lib/cron-auth": { isCronAuthorized: (req) => req.headers.get("authorization") === "Bearer fixture-cron" },
  "@/lib/prisma": { prisma: { epsPaymentAttempt: {
    findMany: async ({ where, take }) => {
      epsCronQueries++;
      assert.equal(where.mode, "sandbox");
      assert.equal(take, 2);
      return epsCronCandidates;
    },
    updateMany: async ({ where }) => {
      assert.equal(where.updatedAt.getTime(), 0);
      return { count: Number(where.merchantTransactionId === epsId) };
    },
  } } },
  "@/lib/payments/eps/finalize-order": { finalizeEpsOrder: async (id, owner) => {
    assert.equal(id, epsId);
    assert.equal(owner, "fixture");
    return true;
  } },
  "@/lib/payments/eps/finalize-wallet": { finalizeEpsWallet: () => assert.fail("Unclaimed attempt was processed") },
}, undefined, { EPS_MODE: "sandbox", EPS_PAYMENT_ENABLED: "false" });
assert.equal((await epsCron.POST(new Request("https://aihaat.shop/api/cron/eps-reconcile", { method: "POST" }))).status, 401);
assert.equal(epsCronQueries, 0);
const cronResult = await epsCron.POST(new Request("https://aihaat.shop/api/cron/eps-reconcile", {
  method: "POST", headers: { authorization: "Bearer fixture-cron" },
}));
assert.deepEqual(cronResult.body, { checked: 1, finalized: 1, errors: 0 });
assert.equal(epsCronQueries, 1);

let storedAttempt;
const attemptsByKey = new Map();
let providerInitializations = 0;
let finishInitialization;
let signalInitialization;
const initializationStarted = new Promise((resolve) => { signalInitialization = resolve; });
const initializationResult = new Promise((resolve) => { finishInitialization = resolve; });
const epsCheckoutOrigin = "https://sandboxpg.eps.com.bd";
const epsInitializer = loadModule("../src/lib/payments/eps/initialize-attempt.ts", {
  "node:crypto": await import("node:crypto"),
  "@prisma/client": { Prisma },
  "@/lib/prisma": { prisma: { epsPaymentAttempt: {
    create: async ({ data }) => {
      if (attemptsByKey.has(data.initiationKey)) {
        throw new Prisma.PrismaClientKnownRequestError("Duplicate order", { code: "P2002", clientVersion: "fixture" });
      }
      storedAttempt = { ...data, state: "INITIALIZING" };
      attemptsByKey.set(data.initiationKey, storedAttempt);
    },
    findUnique: async ({ where }) => attemptsByKey.get(where.initiationKey),
    updateMany: async ({ where, data }) => {
      if (storedAttempt.merchantTransactionId !== where.merchantTransactionId || storedAttempt.state !== where.state) {
        return { count: 0 };
      }
      Object.assign(storedAttempt, data);
      return { count: 1 };
    },
  } } },
  "./transactions": { createEpsTransactions: () => ({ initialize: async () => {
    providerInitializations++;
    signalInitialization();
    return initializationResult;
  } }) },
}, undefined, {
  EPS_PAYMENT_ENABLED: "true", EPS_MODE: "sandbox", EPS_SANDBOX_CHECKOUT_ORIGIN: epsCheckoutOrigin,
  EPS_SANDBOX_USERNAME: "fixture-user", EPS_SANDBOX_PASSWORD: "fixture-password", EPS_SANDBOX_HASH_KEY: "fixture-key",
});
const initInput = {
  reference: "AH-FIXTURE", userId: "fixture", purpose: "ORDER",
  payment: { totalAmount: 100, storeId: "fixture-store" },
  returnUrl: (id) => `https://aihaat.shop/payment/eps/wallet?merchantTransactionId=${id}`,
};
const firstInitialization = epsInitializer.initializeEpsAttempt(initInput);
await initializationStarted;
await assert.rejects(epsInitializer.initializeEpsAttempt(initInput), /already exists/);
finishInitialization({ TransactionId: "eps-fixture", RedirectURL: `${epsCheckoutOrigin}/checkout` });
const firstCheckout = await firstInitialization;
assert.deepEqual(await epsInitializer.initializeEpsAttempt(initInput), firstCheckout);
await assert.rejects(epsInitializer.initializeEpsAttempt({ ...initInput, userId: "other" }), /already exists/);
await assert.rejects(epsInitializer.initializeEpsAttempt({ ...initInput, payment: { ...initInput.payment, totalAmount: 110 } }), /already exists/);
assert.equal(providerInitializations, 1);
const walletInput = { ...initInput, reference: "WT-fixture", purpose: "WALLET_TOPUP" };
const walletCheckout = await epsInitializer.initializeEpsAttempt(walletInput);
assert.deepEqual(await epsInitializer.initializeEpsAttempt(walletInput), walletCheckout);
await assert.rejects(epsInitializer.initializeEpsAttempt({
  ...walletInput, payment: { ...walletInput.payment, totalAmount: 110 },
}), /already exists/);
const otherWalletCheckout = await epsInitializer.initializeEpsAttempt({ ...walletInput, userId: "other" });
assert.notEqual(otherWalletCheckout.merchantTransactionId, walletCheckout.merchantTransactionId);
assert.equal(providerInitializations, 3);

let epsOrderState = "PENDING";
let epsAttemptState = "PENDING";
let orderFulfillments = 0;
let failEpsNotification = false;
const epsTimeline = [];
const epsOrderFinalizer = loadModule("../src/lib/payments/eps/finalize-order.ts", {
  "@prisma/client": { Prisma },
  "@/lib/analytics/server": { trackServerPurchase: async () => {} },
  "@/lib/payments/payment-confirmation": { runLockedFulfillment: async () => { orderFulfillments++; } },
  "@/lib/commerce/affiliates": { processPaidOrderCommission: async () => {} },
  "@/lib/loyalty/coins": { awardCoinsForOrder: async () => {} },
  "@/lib/notifications": { NOTIFICATION_EVENTS: {}, dispatchNotificationEvent: () => {
    if (failEpsNotification) throw new Error("Fixture notification failure");
  } },
  "./verify-attempt": { verifyEpsAttempt: async () => ({
    attempt: { purpose: "ORDER", mode: "sandbox", reference: "AH-FIXTURE" },
    providerId: "eps-fixture", amountBDT: new Prisma.Decimal(100),
  }) },
  "@/lib/prisma": { prisma: {
    orderTimelineEvent: { create: async ({ data }) => { epsTimeline.push(data); } },
    $transaction: async (run) => run({
    epsPaymentAttempt: {
      updateMany: async ({ where, data }) => {
        if (!where.state.in.includes(epsAttemptState)) return { count: 0 };
        epsAttemptState = data.state;
        return { count: 1 };
      },
      update: async ({ data }) => { epsAttemptState = data.state; },
    },
    order: {
      findUnique: async () => ({
        id: "fixture-order", userId: "fixture", orderNumber: "AH-FIXTURE", totalBDT: 100,
        customerEmail: "buyer@example.test", _count: { items: 1 },
      }),
      updateMany: async ({ where, data }) => {
        if (where.paymentStatus !== epsOrderState) return { count: 0 };
        epsOrderState = data.paymentStatus;
        return { count: 1 };
      },
    },
    orderTimelineEvent: { create: async ({ data }) => { epsTimeline.push(data); } },
  }) } },
});
assert.equal(await epsOrderFinalizer.finalizeEpsOrder(epsId, "fixture"), true);
assert.equal(await epsOrderFinalizer.finalizeEpsOrder(epsId, "fixture"), false);
assert.equal(epsAttemptState, "FINALIZED");
assert.equal(epsOrderState, "VERIFIED");
assert.equal(orderFulfillments, 1);
epsAttemptState = "PENDING";
assert.equal(await epsOrderFinalizer.finalizeEpsOrder(epsId, "fixture"), false);
assert.equal(epsAttemptState, "REVIEW_REQUIRED");
assert.equal(epsOrderState, "VERIFIED");
assert.equal(orderFulfillments, 1);
epsOrderState = "PENDING";
epsAttemptState = "PENDING";
failEpsNotification = true;
assert.equal(await epsOrderFinalizer.finalizeEpsOrder(epsId, "fixture"), true);
assert.equal(epsOrderState, "VERIFIED");
assert.equal(epsAttemptState, "FINALIZED");
assert.equal(epsTimeline.at(-1)?.status, "POST_PAYMENT_REVIEW");
assert.match(epsTimeline.at(-1)?.note, /notification/);
assert.equal(orderFulfillments, 2);

let verificationMetadata;
let fulfillmentCalls = 0;
const webhook = loadModule("../src/app/api/payment/webhook/route.ts", {
  ...common,
  "@/lib/analytics/server": { trackServerPurchase: async () => {} },
  "@/lib/payments/payment-confirmation": {
    runLockedFulfillment: async () => { fulfillmentCalls++; },
    recordWebhookEvent: async () => ({ decision: "new", eventId: "evt-fixture" }),
    markWebhookEvent: async () => {},
  },
  "@/lib/payments/payment-confirmation-core": { webhookAlertKey: (p, id) => `${p}:${id}` },
  "@/lib/monitoring/telegram-alert": { sendCriticalAlert: async () => {} },
  "@/lib/rate-limit": { checkRateLimit: () => ({ allowed: true }) },
  "@/lib/prisma": { prisma: {
    order: {
      findFirst: async ({ where }) => where.id?.not ? null : order,
      updateMany: async ({ where, data }) => {
        if (order.paymentStatus !== where.paymentStatus) return { count: 0 };
        order = { ...order, ...data };
        return { count: 1 };
      },
    },
    orderTimelineEvent: { create: async () => {} },
  } },
  "@/lib/orders-db": { updateOrderStatus: () => {} },
  "@/lib/wallet-db": {},
  "@/lib/commerce/inventory": { tryAutoFulfillOrder: async () => { fulfillmentCalls++; } },
  "@/lib/notifications": { NOTIFICATION_EVENTS: {}, dispatchNotificationEvent: async () => {} },
  "@/lib/commerce/affiliates": { processPaidOrderCommission: async () => {} },
  "@/lib/loyalty/coins": { awardCoinsForOrder: async () => {} },
}, async () => ({
  ok: true,
  json: async () => ({ status: "completed", amount: 100, metadata: verificationMetadata }),
}));
session = undefined;
const webhookRequest = () => request({ pp_id: "fixture-ref", metadata: { orderId: order.orderNumber, userId: "spoofed" } });
assert.equal((await webhook.POST(webhookRequest())).status, 400);
assert.equal(fulfillmentCalls, 0);
verificationMetadata = { orderId: order.orderNumber, userId: "fixture" };
assert.equal((await webhook.POST(webhookRequest())).status, 200);
assert.equal((await webhook.POST(webhookRequest())).status, 200);
assert.equal(order.paymentStatus, "VERIFIED");
assert.equal(fulfillmentCalls, 1);
console.log("Purchase boundary tests passed.");

// Compare the notification feed against the real list handler with the same data.
const fixtureTime = new Date("2025-07-01T09:30:00Z");
const pollOrders = Array.from({ length: 30 }, (_, index) => ({
  id: `internal-${index}`,
  orderNumber: `AH-${index}`,
  userId: index % 3 === 0 ? null : index % 3 === 1 ? "buyer" : "other",
  customerEmail: "buyer@example.test", // A linked order must never match by email alone.
  customerName: "Fixture Buyer", customerPhone: "01700000000",
  paymentMethod: "gateway", paymentStatus: "VERIFIED",
  deliveryStatus: index % 2 === 0 ? "DELIVERED" : "ORDER_PLACED",
  totalBDT: 100, subtotalBDT: 100, discountBDT: 0,
  items: [{ id: `item-${index}`, productName: "Fixture Subscription", quantity: 1, priceBDT: 100 }],
  deliveredKeys: [], notes: "Fixture notes",
  createdAt: fixtureTime, updatedAt: fixtureTime,
}));
const matchesOwner = (row, where) => !where.OR || where.OR.some((condition) =>
  Object.entries(condition).every(([key, value]) => row[key] === value));
let pollQueries = [];
let pollDatabaseOffline = false;
const pollPrisma = { order: {
  count: async ({ where }) => {
    pollQueries.push("count");
    return pollOrders.filter((row) => matchesOwner(row, where)).length;
  },
  findMany: async ({ where, select, include, take, orderBy }) => {
    pollQueries.push(select ? "projection" : "full list");
    assert.deepEqual(orderBy, { createdAt: "desc" });
    if (pollDatabaseOffline) throw new Error("Fixture: database offline");
    const rows = pollOrders.filter((row) => matchesOwner(row, where)).slice(0, take);
    if (include) return rows;
    return rows.map((row) => Object.fromEntries(Object.keys(select).filter((field) => select[field])
      .map((field) => [field, row[field]])));
  },
} };
const pollDeps = {
  "@/lib/prisma": { prisma: pollPrisma },
  "@/lib/orders-db": { getAllOrders: () => pollOrders },
};
const listForPoll = loadModule("../src/app/api/orders/route.ts", {
  ...common, ...pollDeps,
  crypto: await import("node:crypto"),
  "@/utils/telegram": {}, "@/lib/whatsapp/order-alerts": {}, "@/lib/commerce/pricing": {}, "@/lib/audit-logger": {},
  "@/lib/gifting/product-gifting": {}, "@/lib/analytics/meta-consent": {}, "@/lib/analytics/server": {},
  "@/lib/analytics/order-attribution": { extractOrderAttribution: () => ({}) },
  "@/lib/commerce/abandoned-cart": { markCartConverted: async () => {} },
  "@/lib/commerce/order-sourcing": { resolveOrderItemsSourcing: async () => new Map() },
  "@/lib/notifications": { NOTIFICATION_EVENTS: {}, dispatchNotificationEvent: async () => {} },
});
const pollService = loadModule("../src/lib/commerce/order-notification-feed.ts", pollDeps);
const pollFeed = loadModule("../src/app/api/orders/notification-feed/route.ts", {
  ...common, "@/lib/commerce/order-notification-feed": pollService,
});
assert.equal((await pollFeed.GET()).status, 401);
assert.deepEqual(pollQueries, []);
for (const role of ["USER", "ADMIN"]) {
  session = { user: { id: "buyer", role, email: "buyer@example.test" } };
  const listRequest = new Request("https://example.test/api/orders");
  const before = (await listForPoll.GET(listRequest)).body;
  const after = (await pollFeed.GET()).body;
  assert.deepEqual(pollQueries.splice(0), ["count", "full list", "projection"]);
  assert.equal(after.orders.length, role === "ADMIN" ? 25 : 20);
  assert.deepEqual(after.orders, before.orders.map((row) => ({
    id: row.orderNumber || row.id, delivered: row.deliveryStatus === "Delivered",
    ...(role === "ADMIN" && {
      customerName: row.customerName, totalBDT: row.totalBDT, paymentMethod: row.paymentMethod,
    }),
  })));
  const raw = [before, after].map((body) => Buffer.from(JSON.stringify(body)));
  console.log(`${role} poll bytes: ${raw[0].length} -> ${raw[1].length}; gzip: ${gzipSync(raw[0]).length} -> ${gzipSync(raw[1]).length}`);
}
session = { user: { id: "buyer", role: "USER", email: "buyer@example.test" } };
pollDatabaseOffline = true;
try {
  const fallback = (await pollFeed.GET()).body;
  assert.deepEqual(fallback.orders, pollOrders.filter((row) => row.userId !== "other").map((row) => ({
    id: row.orderNumber, delivered: row.deliveryStatus === "DELIVERED",
  })));
} finally {
  pollDatabaseOffline = false;
}
console.log("Order notification feed boundary, parity and fallback checks passed.");
