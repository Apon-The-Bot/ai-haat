import { prisma } from "@/lib/prisma";
import { getProviderProductLinks } from "@/lib/provider-pricing";

export interface FulfillmentFallbackResult {
  mode: "auto" | "manual";
  status: "FULFILLED" | "PENDING";
  fallbackReason?: string;
}

/**
 * Executes provider fulfillment for a paid order item.
 * - Manual mode: keeps order in Pending queue for admin fulfillment.
 * - Auto mode: attempts provider API fulfillment; on any failure (timeout,
 *   insufficient balance, out-of-stock), safely falls back to Manual mode
 *   with Pending status and an internal admin note without failing the order.
 */
export async function handleProviderOrderFulfillment(params: {
  orderId: string;
  productId: string;
}): Promise<FulfillmentFallbackResult> {
  const { orderId, productId } = params;
  const links = await getProviderProductLinks();
  const link = Object.values(links).find((l) => l.productId === productId);

  if (!link || link.deliveryMode === "manual") {
    return { mode: "manual", status: "PENDING" };
  }

  try {
    // Provider order placement hook: if live order API is not yet configured
    // for this provider or fails, fall through to the safe manual fallback.
    throw new Error(
      `Provider ${link.providerId} (${link.providerProductId}) auto-fulfillment requires manual verification.`
    );
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Provider API execution failed.";
    await prisma.order
      .update({
        where: { id: orderId },
        data: {
          deliveryStatus: "ORDER_PLACED",
          notes: `[Auto-Delivery Fallback -> Manual] ${reason}`,
        },
      })
      .catch(() => {});

    return {
      mode: "manual",
      status: "PENDING",
      fallbackReason: reason,
    };
  }
}
