import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeBdPhone, normalizeEmail, generateRecoveryToken } from "./abandoned-checkout-core";
import { computeExpiry } from "./subscription-core";
import { isRenewalMatch, type SubRow } from "./renewal-job-core";

const MATCH_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Creates one OrderSubscription per delivered order item whose variation (or product) has a
 * duration. Idempotent: orderItemId is unique, so repeat calls create nothing new. Never throws.
 */
export async function createSubscriptionsForDeliveredOrder(orderRef: string, now: Date = new Date()): Promise<number> {
  let created = 0;
  try {
    const order = await prisma.order.findFirst({
      where: { OR: [{ id: orderRef }, { orderNumber: orderRef }] },
      include: { items: true },
    });
    if (!order) return 0;

    const productIds = Array.from(new Set(order.items.map((i) => i.productId).filter((v): v is string => !!v)));
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, durationDays: true, variations: { select: { id: true, durationDays: true, name: true } } },
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    const email = normalizeEmail(order.customerEmail ?? "");
    const phone = normalizeBdPhone(order.customerPhone ?? "");

    for (const item of order.items) {
      try {
        if (!item.productId) continue;
        const product = byId.get(item.productId);
        if (!product) continue;
        const variation = item.variationId && item.variationId !== "default"
          ? product.variations.find((v) => v.id === item.variationId)
          : undefined;
        const duration = variation?.durationDays ?? product.durationDays ?? null;
        const expiresAt = computeExpiry(now, duration);
        if (!expiresAt || !duration) continue;

        const exists = await prisma.orderSubscription.findUnique({ where: { orderItemId: item.id }, select: { id: true } });
        if (exists) continue;

        await prisma.orderSubscription.create({
          data: {
            orderId: order.id,
            orderItemId: item.id,
            productId: item.productId,
            variantId: variation?.id ?? null,
            userId: order.userId,
            customerName: order.customerName,
            customerEmail: email,
            customerPhone: phone,
            productTitle: product.name,
            variantTitle: variation?.name ?? item.variationName ?? null,
            durationDays: duration,
            startsAt: now,
            expiresAt,
            renewalToken: generateRecoveryToken(),
            status: "active",
          },
        });
        created++;
      } catch (error) {
        // Unique race on orderItemId is a successful no-op; anything else is logged.
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) {
          console.warn("[subscriptions] item not created");
        }
      }
    }
  } catch {
    console.warn("[subscriptions] delivery hook failed");
  }
  return created;
}

/** Links a renewal token (from /renew/[token]) to the new order. Status stays active until payment. */
export async function linkRenewalToOrder(token: string | null | undefined, orderId: string): Promise<void> {
  try {
    if (!token || !/^[A-Za-z0-9_-]{32,64}$/.test(token)) return;
    await prisma.orderSubscription.updateMany({
      where: { renewalToken: token, status: { in: ["active", "expired"] } },
      data: { renewedOrderId: orderId },
    });
  } catch {
    console.warn("[subscriptions] renewal link failed");
  }
}

/**
 * Runs on a verified payment. Marks linked subscriptions and matching same-customer, same-variant
 * subscriptions as renewed so no further expiry reminders are sent. Never throws.
 */
export async function markSubscriptionsRenewedForOrder(orderRef: string, now: Date = new Date()): Promise<number> {
  try {
    const order = await prisma.order.findFirst({
      where: { OR: [{ id: orderRef }, { orderNumber: orderRef }], paymentStatus: "VERIFIED" },
      include: { items: true },
    });
    if (!order) return 0;

    let count = 0;
    const linked = await prisma.orderSubscription.updateMany({
      where: { renewedOrderId: order.id, status: { in: ["active", "expired"] } },
      data: { status: "renewed" },
    });
    count += linked.count;

    const email = normalizeEmail(order.customerEmail ?? "");
    const phone = normalizeBdPhone(order.customerPhone ?? "");
    if (!email && !phone) return count;

    const candidates = await prisma.orderSubscription.findMany({
      where: {
        status: { in: ["active", "expired"] },
        orderId: { not: order.id },
        expiresAt: { gte: new Date(now.getTime() - MATCH_LOOKBACK_MS) },
        OR: [email ? { customerEmail: email } : null, phone ? { customerPhone: phone } : null].filter(Boolean) as object[],
      },
    });

    for (const item of order.items) {
      if (!item.productId) continue;
      const variantId = item.variationId && item.variationId !== "default" ? item.variationId : null;
      for (const sub of candidates) {
        const row: SubRow = sub;
        if (!isRenewalMatch(row, { id: order.id, customerEmail: email, customerPhone: phone, productId: item.productId, variantId }, now)) continue;
        const res = await prisma.orderSubscription.updateMany({
          where: { id: sub.id, status: { in: ["active", "expired"] } },
          data: { status: "renewed", renewedOrderId: order.id },
        });
        count += res.count;
      }
    }
    return count;
  } catch {
    console.warn("[subscriptions] renewal marking failed");
    return 0;
  }
}
