import { prisma } from "@/lib/prisma";
import { loadProviderAvailabilityMap } from "@/lib/commerce/provider-stock";
import { getProviderPricingSettings } from "@/lib/provider-pricing";
import {
  loadSnapshotPriceMap,
  rankSupplierCandidates,
  type RankedSupplierCandidate,
} from "@/lib/commerce/supplier-sourcing";
import type { OrderItemSourcingInfo, SupplierSourceOption } from "@/types/sourcing";

interface OrderItemInput {
  id: string;
  productId?: string | null;
  variationId?: string | null;
  fulfillmentType?: string | null;
  digitalStocks?: Array<{ batchRef?: string | null }>;
}

function toOption(c: RankedSupplierCandidate): SupplierSourceOption {
  return {
    supplierCode: c.supplierCode,
    supplierName: c.supplierName,
    telegram: c.telegram,
    supplierSku: c.supplierSku,
    costUsd: c.costUsd,
    costBdt: Math.round(c.costBdt * 100) / 100,
    inStock: c.inStock,
    stockCount: c.stockCount,
    deliveryMode: c.deliveryMode,
    isPreferred: c.isPreferred,
  };
}

export async function resolveOrderItemsSourcing(
  items: OrderItemInput[]
): Promise<Map<string, OrderItemSourcingInfo>> {
  const result = new Map<string, OrderItemSourcingInfo>();
  const productIds = Array.from(
    new Set(items.map((it) => it.productId).filter((id): id is string => Boolean(id)))
  );
  if (productIds.length === 0) return result;

  const [mappings, stockCounts, snapshotMap, snapshotPriceMap, settings] = await Promise.all([
    prisma.productSupplier.findMany({
      where: { productId: { in: productIds }, isActive: true },
      include: { supplier: { select: { id: true, code: true, name: true, telegram: true } } },
    }),
    prisma.digitalStock.groupBy({
      by: ["productId", "variationId"],
      where: { productId: { in: productIds }, status: "AVAILABLE" },
      _count: { _all: true },
    }),
    loadProviderAvailabilityMap(),
    loadSnapshotPriceMap(),
    getProviderPricingSettings(),
  ]);

  const localMap = new Map<string, number>();
  for (const row of stockCounts) {
    const key = `${row.productId}:${row.variationId || ""}`;
    localMap.set(key, (localMap.get(key) ?? 0) + row._count._all);
  }

  for (const item of items) {
    if (!item.productId) continue;
    const varSpecific = item.variationId
      ? mappings.filter((m) => m.productId === item.productId && m.variationId === item.variationId)
      : [];
    const prodLevel = mappings.filter((m) => m.productId === item.productId && !m.variationId);
    const effective = varSpecific.length > 0 ? varSpecific : prodLevel;

    const localPoolAvailable =
      (item.variationId ? localMap.get(`${item.productId}:${item.variationId}`) ?? 0 : 0) +
      (localMap.get(`${item.productId}:`) ?? 0);

    const { winning, candidates } = rankSupplierCandidates({
      mappings: effective,
      snapshotMap,
      settings,
      snapshotPriceMap,
    });

    const ft = item.fulfillmentType || "AUTO_STOCK";
    const mode: OrderItemSourcingInfo["mode"] =
      ft === "AUTO_STOCK" && (localPoolAvailable > 0 || (item.digitalStocks?.length ?? 0) > 0)
        ? "AUTO_POOL"
        : ft === "AUTO_STOCK" && winning?.deliveryMode === "auto"
          ? "AUTO_BOT"
          : "MANUAL_BOT";

    result.set(item.id, {
      mode,
      fulfillmentType: ft,
      localPoolAvailable,
      assignedStockBatch: item.digitalStocks?.[0]?.batchRef ?? null,
      primary: winning ? toOption(winning) : null,
      backups: candidates.slice(1).map(toOption),
    });
  }

  return result;
}
