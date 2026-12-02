import { prisma } from "@/lib/prisma";
import { loadProviderAvailabilityMap } from "@/lib/commerce/provider-stock";
import { readAllMetaCatalogOverrides, type MetaCatalogProductOverride } from "@/lib/seo/meta-feed-overrides";

// Single source of truth for which products reach the Meta and Google catalog feeds.
// Both feeds call loadCatalogFeedInputs(), so visibility, stock and price inputs never drift apart.

export const CATALOG_PUBLIC_WHERE = {
  status: "ACTIVE",
  visibility: "PUBLIC",
  archivedAt: null,
  slug: { not: { startsWith: "test-" } },
} as const;

export async function loadCatalogFeedInputs() {
  const [products, draftCount, overrides, providerAvailability] = await Promise.all([
    prisma.product.findMany({
      where: CATALOG_PUBLIC_WHERE,
      include: {
        variations: { orderBy: { sortOrder: "asc" } },
        digitalStocks: { where: { status: "AVAILABLE" }, select: { variationId: true } },
        productSuppliers: {
          where: { isActive: true },
          select: { variationId: true, supplierSku: true, notes: true, updatedAt: true, supplier: { select: { code: true } } },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    prisma.product.count({
      where: {
        slug: { not: { startsWith: "test-" } },
        OR: [{ status: { not: "ACTIVE" } }, { visibility: { not: "PUBLIC" } }, { archivedAt: { not: null } }],
      },
    }),
    readAllMetaCatalogOverrides(),
    loadProviderAvailabilityMap(),
  ]);
  return { products, draftCount, overrides, providerAvailability };
}

/** The existing exclusion flag. The Admin label must say it applies to both catalog feeds. */
export const CATALOG_EXCLUSION_LABEL = "Exclude from Meta & Google Catalog feeds";

export function isCatalogExcluded(override: MetaCatalogProductOverride | { excludeFromMetaFeed?: boolean }): boolean {
  return override.excludeFromMetaFeed === true;
}
