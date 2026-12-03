import type { Product } from "@/types";

export interface LiveVariationEntry {
  id: string;
  priceBDT: number;
  regularPriceBDT: number | null;
  salePriceBDT: number | null;
  inStock: boolean;
  stockCount: number | null;
}

export interface LivePriceStockEntry {
  id: string;
  minPriceBDT: number;
  maxPriceBDT: number;
  regularPriceBDT: number | null;
  salePriceBDT: number | null;
  inStock: boolean;
  stockCount: number | null;
  variations: LiveVariationEntry[];
}

export type LivePriceStockMap = ReadonlyMap<string, LivePriceStockEntry>;

/**
 * Overlays live server price and stock onto a product. Everything else (copy, images,
 * variation names) stays as rendered. Returns the same object when nothing changed,
 * so React does not re-render needlessly.
 */
export function applyLivePriceStock<T extends Product>(product: T, live: LivePriceStockMap): T {
  const entry = live.get(product.id);
  if (!entry) return product;

  let changed =
    product.minPriceBDT !== entry.minPriceBDT ||
    product.maxPriceBDT !== entry.maxPriceBDT ||
    (product.inStock !== false) !== entry.inStock ||
    (entry.stockCount !== null && product.stockCount !== entry.stockCount);

  const liveVariations = new Map(entry.variations.map((v) => [v.id, v]));
  const variations = product.variations?.map((v) => {
    const lv = liveVariations.get(v.id);
    if (!lv) return v;
    const stockCount = lv.stockCount ?? v.stockCount;
    if (
      v.priceBDT === lv.priceBDT &&
      (v.inStock !== false) === lv.inStock &&
      v.stockCount === stockCount &&
      (v.regularPriceBDT ?? null) === lv.regularPriceBDT &&
      (v.salePriceBDT ?? null) === lv.salePriceBDT
    ) {
      return v;
    }
    changed = true;
    return {
      ...v,
      priceBDT: lv.priceBDT,
      regularPriceBDT: lv.regularPriceBDT,
      salePriceBDT: lv.salePriceBDT,
      inStock: lv.inStock,
      stockCount,
      availableStockCount: stockCount,
    };
  });

  if (!changed) return product;

  const stockCount = entry.stockCount ?? product.stockCount;
  return {
    ...product,
    minPriceBDT: entry.minPriceBDT,
    maxPriceBDT: entry.maxPriceBDT,
    regularPriceBDT: entry.regularPriceBDT,
    salePriceBDT: entry.salePriceBDT,
    inStock: entry.inStock,
    stockCount,
    availableStockCount: stockCount,
    digitalStock: stockCount,
    ...(variations ? { variations } : {}),
  };
}
