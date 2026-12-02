import { prisma } from "@/lib/prisma";
import { getProviderPricingSettings, getProviderProductLinks } from "@/lib/provider-pricing";
import { loadProviderAvailabilityMap } from "@/lib/commerce/provider-stock";
import { loadSnapshotPriceMap, rankSupplierCandidates } from "@/lib/commerce/supplier-sourcing";

export interface FulfillmentFallbackResult {
  mode: "auto" | "manual";
  status: "FULFILLED" | "PENDING";
  fallbackReason?: string;
}

/**
 * Executes provider fulfillment for a paid order item.
 * Resolves the cheapest currently in-stock supplier mapping when multiple
 * upstream sellers exist, and logs exact pickup source details on manual fallback.
 */
export async function handleProviderOrderFulfillment(params: {
  orderId: string;
  productId: string;
  variationId?: string | null;
}): Promise<FulfillmentFallbackResult> {
  const { orderId, productId, variationId } = params;
  const mappings = await prisma.productSupplier.findMany({
    where: {
      productId,
      isActive: true,
      ...(variationId ? { OR: [{ variationId }, { variationId: null }] } : {}),
    },
    include: { supplier: { select: { id: true, code: true, name: true, telegram: true } } },
  });

  if (mappings.length > 0) {
    const [snapshotMap, snapshotPriceMap, settings] = await Promise.all([
      loadProviderAvailabilityMap(),
      loadSnapshotPriceMap(),
      getProviderPricingSettings(),
    ]);
    const varSpecific = variationId ? mappings.filter((m) => m.variationId === variationId) : [];
    const { winning } = rankSupplierCandidates({
      mappings: varSpecific.length > 0 ? varSpecific : mappings,
      snapshotMap,
      settings,
      snapshotPriceMap,
    });
    if (winning) {
      if (winning.deliveryMode === "manual") {
        return { mode: "manual", status: "PENDING" };
      }
      const reason = `Provider ${winning.supplierCode} (${winning.telegram || winning.supplierName}) SKU ${winning.supplierSku} ($${winning.costUsd ?? "?"}) auto-fulfillment requires manual pickup/verification.`;
      await prisma.order
        .update({
          where: { id: orderId },
          data: {
            deliveryStatus: "ORDER_PLACED",
            notes: `[Auto-Delivery Fallback -> Manual] ${reason}`,
          },
        })
        .catch(() => {});
      return { mode: "manual", status: "PENDING", fallbackReason: reason };
    }
  }

  const links = await getProviderProductLinks();
  const link = Object.values(links).find((l) => l.productId === productId);

  if (!link || link.deliveryMode === "manual") {
    return { mode: "manual", status: "PENDING" };
  }

  const reason = `Provider ${link.providerId} (${link.providerProductId}) auto-fulfillment requires manual verification.`;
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
