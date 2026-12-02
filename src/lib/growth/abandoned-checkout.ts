import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { RECOVERY_WINDOW_MS, normalizeBdPhone, normalizeEmail, type RecoveryIdentifiers } from "./abandoned-checkout-core";

export * from "./abandoned-checkout-core";

/**
 * Marks matching active or reminded drafts as recovered once an order exists.
 * Never throws: checkout and payment confirmation must not depend on this.
 */
export async function markAbandonedCheckoutsRecovered(
  input: RecoveryIdentifiers & { orderId: string }
): Promise<number> {
  try {
    const email = normalizeEmail(input.email ?? "");
    const phone = normalizeBdPhone(input.phone ?? "");
    const or = [
      input.recoveryToken ? { recoveryToken: input.recoveryToken } : null,
      input.sessionKey ? { sessionKey: input.sessionKey } : null,
      email ? { customerEmail: email } : null,
      phone ? { customerPhone: phone } : null,
    ].filter(Boolean) as Prisma.AbandonedCheckoutWhereInput[];
    if (or.length === 0) return 0;

    const result = await prisma.abandonedCheckout.updateMany({
      where: {
        status: { in: ["active", "reminded"] },
        updatedAt: { gte: new Date(Date.now() - RECOVERY_WINDOW_MS) },
        OR: or,
      },
      data: { status: "recovered", convertedOrderId: input.orderId, recoveredAt: new Date() },
    });
    return result.count;
  } catch {
    console.warn("[abandoned-checkout] auto-suppression failed");
    return 0;
  }
}

/** Looks up a paid order by id or number and suppresses matching abandoned drafts. Never throws. */
export async function suppressAbandonedCheckoutsForOrder(orderRef: string): Promise<void> {
  try {
    const order = await prisma.order.findFirst({
      where: { OR: [{ id: orderRef }, { orderNumber: orderRef }] },
      select: { id: true, customerEmail: true, customerPhone: true, paymentStatus: true },
    });
    if (!order || order.paymentStatus !== "VERIFIED") return;
    await markAbandonedCheckoutsRecovered({
      orderId: order.id,
      email: order.customerEmail,
      phone: order.customerPhone,
    });
    // Drafts linked to this order via the draft cookie are recovered regardless of email/phone.
    await prisma.abandonedCheckout.updateMany({
      where: { convertedOrderId: order.id, status: { in: ["active", "reminded"] } },
      data: { status: "recovered", recoveredAt: new Date() },
    });
  } catch {
    console.warn("[abandoned-checkout] order suppression failed");
  }
}

/**
 * Links the draft cookie token to the order created from it. Token-based suppression then works
 * even if the customer pays with a different email or phone. Never throws.
 */
export async function linkCheckoutDraftToOrder(token: string | null | undefined, orderId: string): Promise<void> {
  try {
    if (!token || !/^[A-Za-z0-9_-]{32,64}$/.test(token)) return;
    await prisma.abandonedCheckout.updateMany({
      where: { recoveryToken: token, status: { in: ["active", "reminded"] } },
      data: { convertedOrderId: orderId },
    });
  } catch {
    console.warn("[abandoned-checkout] draft link failed");
  }
}
