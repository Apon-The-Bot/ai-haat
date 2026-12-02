import { prisma } from "@/lib/prisma";
import { resolveProductConfiguration } from "@/lib/commerce/resolver";
import { liveKey, type LiveProductState } from "./abandoned-checkout-core";

export interface LiveCartRequest {
  productId: string;
  variantId: string | null;
}

/** Live price and stock for each requested product or variant. Never uses client-sent or snapshot prices. */
export async function loadLiveCartState(items: LiveCartRequest[]): Promise<Map<string, LiveProductState>> {
  const products = await prisma.product.findMany({
    where: {
      id: { in: Array.from(new Set(items.map((i) => i.productId))) },
      status: "ACTIVE",
      visibility: "PUBLIC",
      archivedAt: null,
    },
    include: { variations: true },
  });
  const map = new Map<string, LiveProductState>();
  for (const item of items) {
    const product = products.find((p) => p.id === item.productId);
    if (!product) continue;
    const variation = item.variantId ? product.variations.find((v) => v.id === item.variantId) : null;
    if (item.variantId && !variation) continue;
    const resolved = resolveProductConfiguration(product, variation ?? null);
    map.set(liveKey(item.productId, item.variantId), {
      available: variation ? variation.inStock !== false : true,
      unitPriceBdt: resolved.priceBDT,
    });
  }
  return map;
}
