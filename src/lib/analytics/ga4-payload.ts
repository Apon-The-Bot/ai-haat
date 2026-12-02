// Pure GA4 Measurement Protocol payload helpers. No prisma import, so it is unit-testable.
// Contains no email, phone, name, address or IP.

import { createHash } from "node:crypto";

/** Deterministic, non-PII client id used when the browser's _ga cookie is unavailable. */
export function fallbackGa4ClientId(orderNumber: string): string {
  const hex = createHash("sha256").update(`aihaat-ga4-client:${orderNumber}`).digest("hex");
  return `${parseInt(hex.slice(0, 8), 16) % 1_000_000_000}.${parseInt(hex.slice(8, 16), 16) % 1_000_000_000}`;
}

function safeSessionId(raw: string | null | undefined, orderNumber: string): string {
  if (raw && /^\d{6,12}$/.test(raw)) return raw;
  const hex = createHash("sha256").update(`aihaat-ga4-session:${orderNumber}`).digest("hex");
  return String(parseInt(hex.slice(0, 9), 16) % 1_000_000_000);
}

export function isPaidAndActive(order: { paymentStatus: string; deliveryStatus: string; totalBDT: number }): boolean {
  return order.paymentStatus === "VERIFIED" && order.deliveryStatus !== "CANCELLED" &&
    Number.isFinite(order.totalBDT) && order.totalBDT > 0;
}

/** Pure payload builder. Contains no email, phone, name, address, or IP. */
export function buildGa4PurchasePayload(order: {
  orderNumber: string;
  totalBDT: number;
  discountBDT: number;
  ga4ClientId: string | null;
  ga4SessionId: string | null;
  items: Array<{ productId?: string | null; variationId?: string | null; productName: string; variationName: string; priceBDT: number; quantity: number }>;
  coupon?: string | null;
}) {
  const items = order.items.filter((i) => i.productId).map((item) => {
    const variation = item.variationId && item.variationId !== "default" ? item.variationId : null;
    return {
      item_id: variation ? `${item.productId}:${variation}` : String(item.productId),
      item_name: item.productName.slice(0, 100),
      item_brand: "AI Haat",
      ...(variation && item.variationName ? { item_variant: item.variationName.slice(0, 100) } : {}),
      price: Math.round(item.priceBDT * 100) / 100,
      quantity: item.quantity,
    };
  });
  const sessionId = safeSessionId(order.ga4SessionId, order.orderNumber);
  return {
    client_id: order.ga4ClientId || fallbackGa4ClientId(order.orderNumber),
    events: [
      {
        name: "purchase",
        params: {
          transaction_id: order.orderNumber,
          currency: "BDT",
          value: Math.round(order.totalBDT * 100) / 100,
          ...(order.discountBDT > 0 ? { discount: Math.round(order.discountBDT * 100) / 100 } : {}),
          ...(order.coupon ? { coupon: order.coupon.slice(0, 100) } : {}),
          items,
          session_id: sessionId,
          engagement_time_msec: 100,
        },
      },
    ],
  };
}

