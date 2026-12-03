import type { Product, Variation } from "@/types";

/**
 * Slim a catalogue product down to what listing UI (cards, shelves, hero,
 * quick checkout, cart) actually reads. Long descriptions, reviews, specs and
 * per-plan descriptions are only shown on the product page, so dropping them
 * keeps the serialized props of listing pages small on mobile networks.
 */
export function toCardProduct(product: Product): Product {
  return {
    ...product,
    descriptionBangla: "",
    descriptionEnglish: "",
    features: [],
    reviews: [],
    specifications: null,
    seoTitle: null,
    seoDescription: null,
    seoKeywords: null,
    suppliers: undefined,
    variations: (product.variations || []).map(
      (variation): Variation => ({ ...variation, description: null })
    ),
  };
}

export function toCardProducts(products: Product[]): Product[] {
  return products.map(toCardProduct);
}
