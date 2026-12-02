import { prisma } from "@/lib/prisma";
import { buildGa4PurchasePayload, isPaidAndActive } from "./ga4-payload";

// Server-side GA4 Measurement Protocol `purchase`.
// Runs only for orders that are already VERIFIED. Never throws into the payment flow.
// Secrets stay server-side: GA4_API_SECRET is read here only and never returned to clients.

const MP_TIMEOUT_MS = 4000;
const MP_ENDPOINT = "https://www.google-analytics.com/mp/collect";
const DEBUG_ENDPOINT = "https://www.google-analytics.com/debug/mp/collect";

interface Ga4Config {
  measurementId: string;
  apiSecret: string;
  debug: boolean;
}

export function getGa4ServerConfig(): Ga4Config | null {
  const measurementId = (process.env.GA4_MEASUREMENT_ID || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "").trim();
  const apiSecret = (process.env.GA4_API_SECRET || "").trim();
  if (!/^G-[A-Z0-9]+$/.test(measurementId) || !apiSecret) return null;
  return { measurementId, apiSecret, debug: process.env.GA4_DEBUG_MODE === "true" };
}

/**
 * Atomically claims the order (ga4PurchaseSentAt) before sending, so retries,
 * webhook replays and page refreshes cannot emit a second purchase.
 * Delivery is at-most-once: a failed request is logged and not retried.
 */
export async function sendGa4Purchase(orderNumber: string): Promise<void> {
  try {
    const config = getGa4ServerConfig();
    if (!config) return;

    const order = await prisma.order.findFirst({
      where: { OR: [{ id: orderNumber }, { orderNumber }] },
      include: { items: true },
    });
    if (!order || !isPaidAndActive(order)) return;

    const claim = await prisma.order.updateMany({
      where: { id: order.id, ga4PurchaseSentAt: null, paymentStatus: "VERIFIED" },
      data: { ga4PurchaseSentAt: new Date() },
    });
    if (claim.count === 0) return;

    const body = buildGa4PurchasePayload(order);
    const url = new URL(config.debug ? DEBUG_ENDPOINT : MP_ENDPOINT);
    url.searchParams.set("measurement_id", config.measurementId);
    url.searchParams.set("api_secret", config.apiSecret);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), MP_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!res.ok) console.warn(`[GA4 MP] purchase rejected with status ${res.status}`);
      else if (config.debug) console.info("[GA4 MP] debug validation:", await res.text());
    } finally {
      clearTimeout(timer);
    }
  } catch {
    console.warn("[GA4 MP] purchase could not be sent");
  }
}
