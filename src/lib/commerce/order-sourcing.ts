import { prisma } from "@/lib/prisma";
import { parseProviderAvailability, type ProviderAvailabilityMap } from "@/lib/commerce/provider-stock";
import {
  buildSnapshotCatalogEntries,
  matchCatalogBotSuggestions,
  summarizeLocalPoolSources,
  type PoolStockRecord,
} from "@/lib/commerce/order-sourcing-helpers";
import { getProviderPricingSettings, makeProviderLinkKey, resolveProviderCostUsd } from "@/lib/provider-pricing";
import { rankSupplierCandidates, type RankedSupplierCandidate } from "@/lib/commerce/supplier-sourcing";
import type { OrderItemSourcingInfo, SupplierSourceOption } from "@/types/sourcing";

interface OrderItemInput {
  id: string;
  productId?: string | null;
  variationId?: string | null;
  productName?: string | null;
  variationName?: string | null;
  fulfillmentType?: string | null;
  digitalStocks?: Array<{
    batchRef?: string | null;
    supplier?: { name: string; code: string; telegram: string | null } | null;
    batch?: {
      batchRef?: string | null;
      supplier?: { name: string; code: string; telegram: string | null } | null;
    } | null;
  }>;
}

function toOption(c: RankedSupplierCandidate, variationName?: string | null): SupplierSourceOption {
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
    ...(variationName ? { variationName } : {}),
  };
}

export async function resolveOrderItemsSourcing(
  items: OrderItemInput[]
): Promise<Map<string, OrderItemSourcingInfo>> {
  const result = new Map<string, OrderItemSourcingInfo>();
  if (items.length === 0) return result;

  const rawProductIds = Array.from(new Set(items.map((it) => it.productId).filter((v): v is string => Boolean(v))));
  const rawProductNames = Array.from(new Set(items.map((it) => it.productName?.trim()).filter((v): v is string => Boolean(v))));

  const products =
    rawProductIds.length > 0 || rawProductNames.length > 0
      ? await prisma.product.findMany({
          where: {
            OR: [
              ...(rawProductIds.length ? [{ id: { in: rawProductIds } }, { slug: { in: rawProductIds } }] : []),
              ...(rawProductNames.length ? [{ name: { in: rawProductNames } }] : []),
            ],
          },
          select: {
            id: true,
            slug: true,
            name: true,
            variations: { select: { id: true, name: true } },
          },
        })
      : [];

  const productByKey = new Map<string, (typeof products)[number]>();
  for (const p of products) {
    productByKey.set(p.id, p);
    productByKey.set(p.slug, p);
    productByKey.set(p.name.trim().toLowerCase(), p);
  }

  const canonicalProductIds = Array.from(new Set([...products.map((p) => p.id), ...rawProductIds]));

  const [mappings, poolStocks, snapshots, activeSuppliers, settings] = await Promise.all([
    canonicalProductIds.length > 0
      ? prisma.productSupplier.findMany({
          where: { productId: { in: canonicalProductIds }, isActive: true },
          include: {
            supplier: { select: { id: true, code: true, name: true, telegram: true } },
            variation: { select: { id: true, name: true } },
          },
        })
      : Promise.resolve([]),
    canonicalProductIds.length > 0
      ? prisma.digitalStock.findMany({
          where: { productId: { in: canonicalProductIds }, status: "AVAILABLE" },
          select: {
            productId: true,
            variationId: true,
            batchRef: true,
            costPriceBDT: true,
            notes: true,
            supplier: { select: { name: true, code: true, telegram: true } },
            batch: {
              select: {
                batchRef: true,
                unitCostBDT: true,
                supplier: { select: { name: true, code: true, telegram: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
    prisma.providerCatalogSnapshot.findMany({
      select: { providerId: true, products: true, fetchedAt: true },
    }),
    prisma.supplier.findMany({
      where: { isActive: true },
      select: { code: true, name: true, telegram: true },
    }),
    getProviderPricingSettings(),
  ]);

  const snapshotMap: ProviderAvailabilityMap = new Map();
  const snapshotPriceMap = new Map<string, number | null>();
  for (const snap of snapshots) {
    if (!Array.isArray(snap.products)) continue;
    const prefix = snap.providerId.trim().toUpperCase();
    const updatedAtMs = snap.fetchedAt ? snap.fetchedAt.getTime() : 0;
    for (const raw of snap.products) {
      if (!raw || typeof raw !== "object") continue;
      const row = raw as { id?: unknown; availability?: string | null; original?: unknown; currency?: unknown };
      if (row.id == null) continue;
      const sku = String(row.id);
      snapshotMap.set(`${prefix}:${sku}`, { ...parseProviderAvailability(row.availability), updatedAtMs });
      snapshotPriceMap.set(
        makeProviderLinkKey(prefix, sku),
        resolveProviderCostUsd({
          providerId: prefix,
          currency: typeof row.currency === "string" ? row.currency : null,
          original: (row.original as string | number | null | undefined) ?? null,
        })
      );
    }
  }

  const supplierByCode = new Map(activeSuppliers.map((s) => [s.code.trim().toUpperCase(), { name: s.name, telegram: s.telegram }]));
  const catalogEntries = buildSnapshotCatalogEntries(snapshots, settings);

  for (const item of items) {
    const resolvedProd =
      (item.productId ? productByKey.get(item.productId) : undefined) ??
      (item.productName ? productByKey.get(item.productName.trim().toLowerCase()) : undefined);
    const prodId = resolvedProd?.id ?? item.productId ?? null;
    const resolvedVarId =
      item.variationId && resolvedProd?.variations.some((v) => v.id === item.variationId)
        ? item.variationId
        : item.variationName && resolvedProd
          ? (resolvedProd.variations.find((v) => v.name.trim().toLowerCase() === item.variationName!.trim().toLowerCase())?.id ??
            item.variationId ??
            null)
          : (item.variationId ?? null);

    const varSpecific = prodId && resolvedVarId ? mappings.filter((m) => m.productId === prodId && m.variationId === resolvedVarId) : [];
    const prodLevel = prodId ? mappings.filter((m) => m.productId === prodId && !m.variationId) : [];
    const effective = varSpecific.length > 0 ? varSpecific : prodLevel;

    const matchingPool: PoolStockRecord[] = prodId
      ? poolStocks.filter((d) => d.productId === prodId && (!d.variationId || !resolvedVarId || d.variationId === resolvedVarId))
      : [];
    const localPoolSources = summarizeLocalPoolSources(matchingPool);
    const localPoolAvailable = matchingPool.length;

    const { winning, candidates } = rankSupplierCandidates({ mappings: effective, snapshotMap, settings, snapshotPriceMap });

    let relatedSuppliers: SupplierSourceOption[] | undefined;
    let suggestedBots = undefined;
    if (!winning) {
      const siblingMappings = prodId ? mappings.filter((m) => m.productId === prodId && m.variationId && m.variationId !== resolvedVarId) : [];
      if (siblingMappings.length > 0) {
        const varNameMap = new Map(siblingMappings.map((m) => [m.id, m.variation?.name ?? null]));
        const rankedSiblings = rankSupplierCandidates({ mappings: siblingMappings, snapshotMap, settings, snapshotPriceMap }).candidates;
        const deduped: SupplierSourceOption[] = [];
        const seenSup = new Set<string>();
        for (const cand of rankedSiblings) {
          if (seenSup.has(cand.supplierCode)) continue;
          seenSup.add(cand.supplierCode);
          deduped.push(toOption(cand, varNameMap.get(cand.mappingId)));
        }
        relatedSuppliers = deduped.slice(0, 3);
      }
      suggestedBots = matchCatalogBotSuggestions({
        productName: item.productName || resolvedProd?.name,
        variationName: item.variationName,
        entries: catalogEntries,
        supplierByCode,
      });
    }

    const assignedStock = item.digitalStocks?.[0];
    const assignedSupplier = assignedStock?.supplier ?? assignedStock?.batch?.supplier ?? null;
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
      canonicalProductId: prodId,
      localPoolAvailable,
      localPoolSources,
      assignedStockBatch: assignedStock?.batchRef ?? assignedStock?.batch?.batchRef ?? null,
      assignedSupplierName: assignedSupplier?.name ?? null,
      assignedSupplierCode: assignedSupplier?.code ?? null,
      assignedSupplierTelegram: assignedSupplier?.telegram ?? null,
      primary: winning ? toOption(winning) : null,
      backups: candidates.slice(1).map((c) => toOption(c)),
      relatedSuppliers,
      suggestedBots,
    });
  }

  return result;
}
