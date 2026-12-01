import { prisma } from "@/lib/prisma";

export interface ProviderStockEntry {
  inStock: boolean;
  stockCount: number;
  updatedAtMs?: number;
}

export type ProviderAvailabilityMap = Map<string, ProviderStockEntry>;

export interface SupplierMappingInput {
  variationId: string | null;
  supplierSku?: string | null;
  notes?: string | null;
  updatedAt?: Date | string | null;
  supplier?: { code: string } | null;
}

export interface ProductStockInput {
  inStock: boolean;
  fulfillmentType: string;
  digitalStocks?: Array<{ variationId: string | null }>;
  variations?: Array<{ id: string; inStock: boolean; fulfillmentType?: string | null }>;
  productSuppliers?: SupplierMappingInput[];
}

export function parseProviderAvailability(availability?: string | null): ProviderStockEntry {
  const raw = (availability || "").trim();
  const lower = raw.toLowerCase();
  if (!raw || lower === "unknown" || lower === "out of stock" || lower === "out_of_stock" || lower === "0") {
    return { inStock: false, stockCount: 0 };
  }
  if (lower === "unlimited" || lower === "in stock" || lower === "in_stock") {
    return { inStock: true, stockCount: 999 };
  }
  if (/^\d+$/.test(raw)) {
    const parsed = Number.parseInt(raw, 10);
    return { inStock: parsed > 0, stockCount: parsed };
  }
  return { inStock: false, stockCount: 0 };
}

export function parseSupplierNotesStock(notes?: string | null): ProviderStockEntry | null {
  if (!notes) return null;
  try {
    const parsed = JSON.parse(notes) as { stock?: unknown; stockUnlimited?: unknown };
    if (parsed?.stockUnlimited === true) return { inStock: true, stockCount: 999 };
    if (typeof parsed?.stock === "number" && Number.isFinite(parsed.stock)) {
      const count = Math.max(0, Math.floor(parsed.stock));
      return { inStock: count > 0, stockCount: count };
    }
  } catch {
    // Ignore non-JSON supplier notes
  }
  return null;
}

export async function loadProviderAvailabilityMap(): Promise<ProviderAvailabilityMap> {
  const map: ProviderAvailabilityMap = new Map();
  try {
    const snapshots = await prisma.providerCatalogSnapshot.findMany({
      select: { providerId: true, products: true, fetchedAt: true },
    });
    for (const snapshot of snapshots) {
      if (!Array.isArray(snapshot.products)) continue;
      const prefix = snapshot.providerId.toUpperCase();
      const updatedAtMs = snapshot.fetchedAt ? snapshot.fetchedAt.getTime() : 0;
      for (const rawItem of snapshot.products) {
        if (!rawItem || typeof rawItem !== "object") continue;
        const item = rawItem as { id?: unknown; availability?: string | null };
        if (item.id === undefined || item.id === null) continue;
        const parsed = parseProviderAvailability(item.availability);
        map.set(`${prefix}:${String(item.id)}`, { ...parsed, updatedAtMs });
      }
    }
  } catch {
    // Fall back to supplier notes / DB flags if snapshots table is unavailable
  }
  return map;
}

export function resolveSupplierMappingStock(
  mapping: SupplierMappingInput,
  snapshotMap: ProviderAvailabilityMap
): ProviderStockEntry {
  const code = mapping.supplier?.code?.trim().toUpperCase();
  const sku = mapping.supplierSku?.trim();
  const snapshotHit = code && sku ? snapshotMap.get(`${code}:${sku}`) : undefined;
  const notesHit = parseSupplierNotesStock(mapping.notes);
  const mappingUpdatedAtMs = mapping.updatedAt ? new Date(mapping.updatedAt).getTime() : 0;

  if (snapshotHit && (snapshotHit.updatedAtMs ?? 0) >= mappingUpdatedAtMs) {
    return snapshotHit;
  }
  if (notesHit) return notesHit;
  if (snapshotHit) return snapshotHit;
  return { inStock: false, stockCount: 0 };
}

function getBestSupplierStock(
  mappings: SupplierMappingInput[],
  snapshotMap: ProviderAvailabilityMap
): number {
  let best = 0;
  for (const mapping of mappings) {
    const resolved = resolveSupplierMappingStock(mapping, snapshotMap);
    if (resolved.stockCount > best) best = resolved.stockCount;
  }
  return best;
}

export function resolveProductStockSummary(
  product: ProductStockInput,
  snapshotMap: ProviderAvailabilityMap
) {
  const localStocks = product.digitalStocks ?? [];
  const localByVariation = new Map<string, number>();
  let localShared = 0;
  for (const row of localStocks) {
    if (!row.variationId) localShared++;
    else localByVariation.set(row.variationId, (localByVariation.get(row.variationId) ?? 0) + 1);
  }

  const activeSuppliers = product.productSuppliers ?? [];
  const hasProviderSupply = activeSuppliers.length > 0;
  const productLevelSuppliers = activeSuppliers.filter((s) => !s.variationId);
  const variationStockMap = new Map<string, ProviderStockEntry>();

  let totalProviderCount = 0;
  for (const variation of product.variations ?? []) {
    const localCount = localShared + (localByVariation.get(variation.id) ?? 0);
    const matched = activeSuppliers.filter((s) => s.variationId === variation.id);
    const effectiveSuppliers = matched.length > 0 ? matched : productLevelSuppliers;
    const providerCount =
      effectiveSuppliers.length > 0 && variation.inStock
        ? getBestSupplierStock(effectiveSuppliers, snapshotMap)
        : 0;
    totalProviderCount += providerCount;

    const vIsAuto = (variation.fulfillmentType || product.fulfillmentType) === "AUTO_STOCK";
    const totalVarStock = localCount + providerCount;
    const isVarInStock = vIsAuto
      ? effectiveSuppliers.length > 0
        ? localCount > 0 || (variation.inStock && providerCount > 0)
        : localCount > 0
      : variation.inStock;

    variationStockMap.set(variation.id, {
      inStock: isVarInStock,
      stockCount: vIsAuto ? totalVarStock : variation.inStock ? Math.max(1, totalVarStock) : 0,
    });
  }

  if ((product.variations?.length ?? 0) === 0 && hasProviderSupply && product.inStock) {
    totalProviderCount = getBestSupplierStock(activeSuppliers, snapshotMap);
  }

  const totalLocalCount = localStocks.length;
  const totalAvailableStock = totalLocalCount + totalProviderCount;
  const isAutoStock = product.fulfillmentType === "AUTO_STOCK";
  const hasVariations = (product.variations?.length ?? 0) > 0;
  const isAnyVarInStock = hasVariations
    ? Array.from(variationStockMap.values()).some((entry) => entry.inStock)
    : isAutoStock
      ? hasProviderSupply
        ? totalLocalCount > 0 || (product.inStock && totalProviderCount > 0)
        : totalLocalCount > 0
      : product.inStock;

  let isProdInStock: boolean;
  if (isAutoStock && !hasProviderSupply) {
    isProdInStock = totalLocalCount > 0 && isAnyVarInStock;
  } else if (hasProviderSupply) {
    isProdInStock =
      (totalLocalCount > 0 || (product.inStock && totalProviderCount > 0)) && isAnyVarInStock;
  } else {
    isProdInStock = product.inStock && isAnyVarInStock;
  }

  return {
    totalAvailableStock,
    totalLocalCount,
    totalProviderCount,
    hasProviderSupply,
    isProdInStock,
    variationStockMap,
  };
}
