import { prisma } from "@/lib/prisma";
import { loadProviderAvailabilityMap, resolveProductStockSummary } from "@/lib/commerce/provider-stock";

/**
 * Number of products (any status) that the storefront shows as out of stock.
 * Uses the same live stock rule as the public product list, so the admin count
 * matches what customers see, instead of the stored `inStock` flag.
 */
export async function countLiveOutOfStock(): Promise<number> {
  const [rows, snapshot] = await Promise.all([
    prisma.product.findMany({
      select: {
        inStock: true,
        fulfillmentType: true,
        variations: { select: { id: true, inStock: true, fulfillmentType: true } },
        digitalStocks: { where: { status: "AVAILABLE" }, select: { variationId: true } },
        productSuppliers: {
          where: { isActive: true },
          select: {
            variationId: true,
            supplierSku: true,
            notes: true,
            updatedAt: true,
            supplier: { select: { code: true } },
          },
        },
      },
    }),
    loadProviderAvailabilityMap(),
  ]);

  return rows.filter((p) => !resolveProductStockSummary(p, snapshot).isProdInStock).length;
}
