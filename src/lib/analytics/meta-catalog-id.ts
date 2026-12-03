export function getMetaCatalogItemId(
  productId: string,
  variationId?: string | null
): string {
  const cleanProductId = String(productId || "").trim();
  const cleanVariationId = variationId ? String(variationId).trim() : "";
  if (!cleanVariationId || cleanVariationId === "default") {
    return cleanProductId;
  }
  return `${cleanProductId}:${cleanVariationId}`;
}

export function selectDefaultCatalogVariation<
  T extends { id?: string; isDefault?: boolean | null }
>(variations?: T[] | null): T | undefined {
  if (!Array.isArray(variations) || variations.length === 0) return undefined;
  return variations.find((v) => v.isDefault === true) || variations[0];
}

export function getDefaultProductMetaCatalogId(product: {
  id: string;
  variations?: Array<{ id?: string; isDefault?: boolean | null }> | null;
}): string {
  const chosen = selectDefaultCatalogVariation(product.variations);
  return getMetaCatalogItemId(product.id, chosen?.id);
}

export interface CatalogVariationLike {
  id: string;
  name?: string | null;
  priceBDT?: number | null;
  regularPriceBDT?: number | null;
  salePriceBDT?: number | null;
  inStock?: boolean | null;
  isDefault?: boolean | null;
}

export function resolveVariationUnitPrice(
  variation: Pick<CatalogVariationLike, "priceBDT" | "regularPriceBDT" | "salePriceBDT"> | null | undefined,
  fallbackPrice = 99
): number {
  const regular = Number(variation?.regularPriceBDT || variation?.priceBDT || fallbackPrice || 0);
  const sale = Number(variation?.salePriceBDT || 0);
  if (sale > 0 && sale < regular) {
    return sale;
  }
  const resolved = Number(variation?.priceBDT ?? regular);
  return resolved > 0 ? resolved : fallbackPrice;
}

export function buildProductJsonLdOffers(params: {
  productId: string;
  productName: string;
  canonicalUrl: string;
  siteUrl: string;
  inStock: boolean;
  minPriceBDT?: number | null;
  maxPriceBDT?: number | null;
  variations?: CatalogVariationLike[] | null;
}) {
  // Prices are reviewed continuously, so validity rolls 30 days ahead instead of a fixed far-future date.
  const priceValidUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  const seller = {
    "@type": "Organization",
    name: "AI Haat",
    url: params.siteUrl,
  };
  const baseAvailability = params.inStock
    ? "https://schema.org/InStock"
    : "https://schema.org/OutOfStock";
  const variations = Array.isArray(params.variations) ? params.variations : [];
  const variantOffers = (variations.length > 0 ? variations : [null]).map((v) => {
    const unitPrice = resolveVariationUnitPrice(v, params.minPriceBDT || 99);
    const varInStock = params.inStock && (v ? v.inStock !== false : true);
    return {
      "@type": "Offer",
      sku: getMetaCatalogItemId(params.productId, v?.id),
      ...(v?.name ? { name: `${params.productName} - ${v.name}` } : {}),
      url: params.canonicalUrl,
      priceCurrency: "BDT",
      price: unitPrice,
      priceValidUntil,
      itemCondition: "https://schema.org/NewCondition",
      availability: varInStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller,
    };
  });

  return {
    "@type": "AggregateOffer",
    url: params.canonicalUrl,
    priceCurrency: "BDT",
    lowPrice: params.minPriceBDT || 99,
    highPrice: params.maxPriceBDT || params.minPriceBDT || 99,
    offerCount: variations.length || 1,
    priceValidUntil,
    itemCondition: "https://schema.org/NewCondition",
    availability: baseAvailability,
    seller,
    offers: variantOffers,
  };
}
