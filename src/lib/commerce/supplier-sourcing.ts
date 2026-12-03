import { prisma } from "@/lib/prisma";
import { loadProviderAvailabilityMap, resolveSupplierMappingStock, type ProviderAvailabilityMap } from "@/lib/commerce/provider-stock";
import {
  calculateSellingPrice,
  getEffectivePricingRule,
  getProviderPricingSettings,
  makeProviderLinkKey,
  resolveProviderCostUsd,
  type ProviderPricingSettings,
} from "@/lib/provider-pricing";
import { PROVIDER_BOT_HANDLES } from "@/lib/provider-pricing-shared";
import { invalidateMetaCatalogCache } from "@/lib/seo/meta-feed";
import { notifyWaitingCustomersForProduct } from "@/lib/commerce/stock-waitlist";

export interface RankedSupplierCandidate {
  mappingId: string;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  telegram: string | null;
  supplierSku: string;
  costUsd: number | null;
  costBdt: number;
  sellingPriceBdt: number | null;
  inStock: boolean;
  stockCount: number;
  deliveryMode: "auto" | "manual";
  isPreferred: boolean;
}

export function parseSupplierNotesMeta(notes?: string | null): {
  providerId?: string;
  providerProductId?: string;
  deliveryMode?: "auto" | "manual";
} {
  if (!notes) return {};
  try {
    const parsed = JSON.parse(notes) as {
      providerId?: string;
      providerProductId?: string;
      deliveryMode?: string;
    };
    return {
      providerId: typeof parsed.providerId === "string" ? parsed.providerId : undefined,
      providerProductId: typeof parsed.providerProductId === "string" ? parsed.providerProductId : undefined,
      deliveryMode: parsed.deliveryMode === "manual" ? "manual" : "auto",
    };
  } catch {
    return {};
  }
}

export function rankSupplierCandidates(params: {
  mappings: Array<{
    id: string;
    variationId: string | null;
    supplierId: string;
    supplierSku: string | null;
    defaultCost: number | null;
    currency: string;
    isPreferred: boolean;
    isActive: boolean;
    notes: string | null;
    updatedAt: Date;
    supplier: { id: string; code: string; name: string; telegram: string | null };
  }>;
  snapshotMap: ProviderAvailabilityMap;
  settings: ProviderPricingSettings;
  snapshotPriceMap?: Map<string, number | null>;
}): { winning: RankedSupplierCandidate | null; candidates: RankedSupplierCandidate[] } {
  const active = params.mappings.filter((m) => m.isActive);
  if (active.length === 0) return { winning: null, candidates: [] };

  const candidates: RankedSupplierCandidate[] = active.map((m) => {
    const code = m.supplier.code.trim().toUpperCase();
    const sku = (m.supplierSku || "").trim();
    const stock = resolveSupplierMappingStock(m, params.snapshotMap);
    const notesMeta = parseSupplierNotesMeta(m.notes);
    const snapCostUsd = params.snapshotPriceMap?.get(makeProviderLinkKey(code, sku)) ?? null;
    const rawDefault = m.defaultCost !== null && m.defaultCost !== undefined ? Number(m.defaultCost) : null;
    const cur = (m.currency || "USD").toUpperCase();
    const costUsd = snapCostUsd ?? (cur === "USD" || cur === "USDT" ? rawDefault : null);
    const rule = getEffectivePricingRule(params.settings, code);
    const costBdtFallback = cur === "BDT" && rawDefault !== null ? rawDefault : null;
    const calc = calculateSellingPrice({ costUsd, costBdtFallback, rule, pricingMode: "auto" });
    const costBdt = calc.baseCostBdt ?? (costUsd !== null ? costUsd * rule.usdToBdt : 0);
    const handle = m.supplier.telegram || (PROVIDER_BOT_HANDLES[code] ? `@${PROVIDER_BOT_HANDLES[code]}` : null);

    return {
      mappingId: m.id,
      supplierId: m.supplierId,
      supplierCode: code,
      supplierName: m.supplier.name,
      telegram: handle,
      supplierSku: sku,
      costUsd,
      costBdt,
      sellingPriceBdt: calc.sellingPriceBdt,
      inStock: stock.inStock,
      stockCount: stock.stockCount,
      deliveryMode: notesMeta.deliveryMode || "auto",
      isPreferred: m.isPreferred,
    };
  });

  candidates.sort((a, b) => {
    if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
    const aCost = a.costBdt > 0 ? a.costBdt : Number.MAX_SAFE_INTEGER;
    const bCost = b.costBdt > 0 ? b.costBdt : Number.MAX_SAFE_INTEGER;
    if (aCost !== bCost) return aCost - bCost;
    if (a.isPreferred !== b.isPreferred) return a.isPreferred ? -1 : 1;
    if (a.deliveryMode !== b.deliveryMode) return a.deliveryMode === "auto" ? -1 : 1;
    return a.supplierCode.localeCompare(b.supplierCode);
  });

  return { winning: candidates[0] || null, candidates };
}

export async function loadSnapshotPriceMap(): Promise<Map<string, number | null>> {
  const priceMap = new Map<string, number | null>();
  const snapshots = await prisma.providerCatalogSnapshot.findMany({
    select: { providerId: true, products: true },
  });
  for (const snap of snapshots) {
    if (!Array.isArray(snap.products)) continue;
    const code = snap.providerId.toUpperCase();
    for (const raw of snap.products) {
      const row = raw as { id?: unknown; original?: unknown; currency?: unknown };
      if (row?.id == null) continue;
      const usd = resolveProviderCostUsd({
        providerId: code,
        currency: typeof row.currency === "string" ? row.currency : null,
        original: row.original as string | number | null,
      });
      priceMap.set(makeProviderLinkKey(code, String(row.id)), usd);
    }
  }
  return priceMap;
}

export async function recalculateProductsCheapestPricing(productIds: string[]) {
  if (productIds.length === 0) return { updated: 0, restockedAlerts: [] as Array<{ productId: string; variationId?: string | null; count: number }> };
  const uniqueIds = Array.from(new Set(productIds));
  const [products, snapshotMap, snapshotPriceMap, settings] = await Promise.all([
    prisma.product.findMany({
      where: { id: { in: uniqueIds } },
      include: {
        variations: { orderBy: { sortOrder: "asc" } },
        digitalStocks: { where: { status: "AVAILABLE" }, select: { variationId: true } },
        productSuppliers: {
          where: { isActive: true },
          include: { supplier: { select: { id: true, code: true, name: true, telegram: true } } },
        },
      },
    }),
    loadProviderAvailabilityMap(),
    loadSnapshotPriceMap(),
    getProviderPricingSettings(),
  ]);

  const restockTargets: Array<{ productId: string; variationId: string | null }> = [];

  for (const product of products) {
    const varPrices: number[] = [];
    let anyVarInStock = false;
    let firstWinningCostBdt: number | null = null;
    let triggeredVariationRestock = false;

    for (const v of product.variations) {
      const varMappings = product.productSuppliers.filter((s) => s.variationId === v.id);
      const effectiveMappings = varMappings.length > 0 ? varMappings : product.productSuppliers.filter((s) => !s.variationId);
      const localCount = product.digitalStocks.filter((d) => !d.variationId || d.variationId === v.id).length;

      if (effectiveMappings.length > 0) {
        const { winning, candidates } = rankSupplierCandidates({
          mappings: effectiveMappings,
          snapshotMap,
          settings,
          snapshotPriceMap,
        });
        const anySupInStock = candidates.some((c) => c.inStock);
        const varInStock = v.fulfillmentType === "AUTO_STOCK" ? localCount > 0 || anySupInStock : v.inStock || anySupInStock;
        if (varInStock) anyVarInStock = true;
        if (!v.inStock && varInStock) {
          restockTargets.push({ productId: product.id, variationId: v.id });
          triggeredVariationRestock = true;
        }

        const nextPrice = winning?.sellingPriceBdt && winning.sellingPriceBdt > 0 ? winning.sellingPriceBdt : v.priceBDT;
        const nextCost = winning && winning.costBdt > 0 ? winning.costBdt : v.costPriceBDT;
        if (firstWinningCostBdt === null && nextCost !== null) firstWinningCostBdt = nextCost;
        varPrices.push(nextPrice);

        await prisma.variation.update({
          where: { id: v.id },
          data: {
            priceBDT: nextPrice,
            costPriceBDT: nextCost,
            inStock: varInStock,
            ...(winning ? { sku: `${winning.supplierCode}-${winning.supplierSku}` } : {}),
          },
        });

        if (winning && varMappings.length > 0) {
          await prisma.productSupplier.updateMany({
            where: { productId: product.id, variationId: v.id },
            data: { isPreferred: false },
          });
          await prisma.productSupplier.update({
            where: { id: winning.mappingId },
            data: { isPreferred: true, ...(winning.costUsd ? { defaultCost: winning.costUsd } : {}) },
          });
        }
      } else {
        if (v.inStock) anyVarInStock = true;
        varPrices.push(v.priceBDT);
      }
    }

    if (!product.inStock && anyVarInStock && !triggeredVariationRestock) {
      restockTargets.push({ productId: product.id, variationId: null });
    }

    if (varPrices.length > 0) {
      const minP = Math.min(...varPrices);
      const maxP = Math.max(...varPrices);
      await prisma.product.update({
        where: { id: product.id },
        data: {
          minPriceBDT: minP,
          maxPriceBDT: maxP,
          inStock: anyVarInStock,
          ...(firstWinningCostBdt !== null ? { costPriceBDT: firstWinningCostBdt } : {}),
        },
      });
    }
  }
  invalidateMetaCatalogCache();

  const restockedAlerts: Array<{ productId: string; variationId?: string | null; count: number }> = [];
  for (const target of restockTargets) {
    try {
      const res = await notifyWaitingCustomersForProduct(target.productId, target.variationId);
      if (res.count > 0) {
        restockedAlerts.push({ productId: target.productId, variationId: target.variationId, count: res.count });
      }
    } catch (err) {
      console.error("[AutoRestock Waitlist Notify Error]:", err);
    }
  }
  return { updated: uniqueIds.length, restockedAlerts };
}
