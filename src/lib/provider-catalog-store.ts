import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { invalidateMetaCatalogCache } from "@/lib/seo/meta-feed";
import { parseProviderAvailability } from "@/lib/commerce/provider-stock";
import { fetchProviderCatalog, type Provider } from "@/lib/provider-catalog";
import {
  calculateSellingPrice,
  getEffectivePricingRule,
  getProviderPricingSettings,
  getProviderProductLinks,
  makeProviderLinkKey,
  saveProviderProductLinks,
} from "@/lib/provider-pricing";

type Products = Awaited<ReturnType<typeof fetchProviderCatalog>>;
const leaseMs = 5 * 60 * 1000;
const activeSyncLocks = new Set<string>();
const INVENTORY_SYNC_BATCH_SIZE = 100;

export async function readCatalog(providerId: Provider) {
  const [snapshot, history] = await Promise.all([
    prisma.providerCatalogSnapshot.findUnique({ where: { providerId } }),
    prisma.providerCatalogSync.findMany({
      where: { providerId },
      orderBy: { startedAt: "desc" },
      take: 10,
      select: { id: true, status: true, startedAt: true, productCount: true, error: true },
    }),
  ]);
  return {
    rows: (snapshot?.products ?? []) as Products,
    fetchedAt: snapshot?.fetchedAt,
    history,
  };
}

export async function syncCatalog(providerId: Provider, actorId: string) {
  if (activeSyncLocks.has(providerId)) return false;
  activeSyncLocks.add(providerId);

  let products: Products = [];
  try {
    const now = new Date();
    await prisma.providerCatalogSync.updateMany({
      where: { activeKey: providerId, startedAt: { lt: new Date(now.getTime() - leaseMs) } },
      data: { activeKey: null, status: "FAILED", completedAt: now, error: "Sync timed out." },
    });
    const run = await prisma.providerCatalogSync.create({
      data: { providerId, actorId, activeKey: providerId, status: "RUNNING" },
    }).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return null;
      throw error;
    });
    if (!run) return false;

    try {
      products = await fetchProviderCatalog(providerId);
      if (!products.length) throw new Error("Provider returned an empty catalog. Previous snapshot was retained.");
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 255) : "Catalog fetch failed.";
      await failSync(run.id, providerId, message);
      return false;
    }

    const fetchedAt = new Date();
    try {
      const saved = await prisma.$transaction(async tx => {
        const result = await tx.providerCatalogSync.updateMany({
          where: { id: run.id, activeKey: providerId },
          data: { activeKey: null, status: "SUCCESS", completedAt: fetchedAt, productCount: products.length },
        });
        if (result.count !== 1) return false;
        await tx.providerCatalogSnapshot.upsert({
          where: { providerId },
          create: { providerId, products, fetchedAt },
          update: { products, fetchedAt },
        });
        return true;
      });
      if (saved) {
        await syncLinkedInventoryFromCatalog(providerId, products).catch((e) =>
          console.error("[AutoSync] Linked inventory update failed:", e)
        );
      }
      return saved;
    } catch {
      await failSync(run.id, providerId, "Could not save the catalog snapshot.");
      return false;
    }
  } finally {
    products.length = 0;
    activeSyncLocks.delete(providerId);
  }
}

function failSync(id: string, activeKey: Provider, error: string) {
  return prisma.providerCatalogSync.updateMany({
    where: { id, activeKey },
    data: { activeKey: null, status: "FAILED", completedAt: new Date(), error },
  });
}

async function syncLinkedInventoryFromCatalog(providerId: Provider, products: Products) {
  const links = await getProviderProductLinks();
  const settings = await getProviderPricingSettings();
  const rule = getEffectivePricingRule(settings, providerId);
  const byId = new Map(products.map((p) => [p.id, p]));
  const productAggregates = new Map<string, { anyInStock: boolean; updateData: Prisma.ProductUpdateManyMutationInput }>();
  const variationUpdates: Array<{ productId: string; sku: string; inStock: boolean; costPriceBDT: number | null }> = [];
  let changed = false;

  for (const row of products) {
    const key = makeProviderLinkKey(providerId, row.id);
    const link = links[key];
    if (!link) continue;

    const item = byId.get(row.id);
    if (!item) continue;

    const costUsd = item.currency === "USD" && item.original ? Number(item.original) : null;
    const costBdtFallback = item.bdt ? Number(item.bdt) : null;
    const calc = calculateSellingPrice({
      costUsd,
      costBdtFallback,
      rule,
      pricingMode: link.pricingMode,
      manualPriceBdt: link.manualPriceBdt,
    });

    const inStock = parseProviderAvailability(item.availability).inStock;
    variationUpdates.push({
      productId: link.productId,
      sku: `${providerId}-${row.id}`,
      inStock,
      costPriceBDT: calc.baseCostBdt,
    });

    const existingAgg = productAggregates.get(link.productId);
    const updateData: Prisma.ProductUpdateManyMutationInput = existingAgg?.updateData ?? {
      inStock: false,
      costPriceBDT: calc.baseCostBdt,
    };
    const anyInStock = (existingAgg?.anyInStock ?? false) || inStock;
    updateData.inStock = anyInStock;

    if (link.pricingMode === "auto" && calc.sellingPriceBdt !== null) {
      updateData.minPriceBDT = calc.sellingPriceBdt;
      updateData.maxPriceBDT = calc.sellingPriceBdt;
      updateData.regularPriceBDT = calc.sellingPriceBdt;
    }

    productAggregates.set(link.productId, { anyInStock, updateData });

    links[key] = {
      ...link,
      costPriceUsd: costUsd,
      lastSyncedAt: new Date().toISOString(),
      marginWarning: calc.marginWarning,
    };
    changed = true;
  }

  const updates = Array.from(productAggregates.entries()).map(([productId, agg]) => ({
    productId,
    data: agg.updateData,
  }));

  for (let i = 0; i < updates.length; i += INVENTORY_SYNC_BATCH_SIZE) {
    const chunk = updates.slice(i, i + INVENTORY_SYNC_BATCH_SIZE);
    await prisma.$transaction(
      chunk.map((item) =>
        prisma.product.updateMany({
          where: { id: item.productId },
          data: item.data,
        })
      )
    );
  }

  for (let i = 0; i < variationUpdates.length; i += INVENTORY_SYNC_BATCH_SIZE) {
    const chunk = variationUpdates.slice(i, i + INVENTORY_SYNC_BATCH_SIZE);
    await prisma.$transaction(
      chunk.map((v) =>
        prisma.variation.updateMany({
          where: { productId: v.productId, sku: v.sku },
          data: { inStock: v.inStock, costPriceBDT: v.costPriceBDT },
        })
      )
    );
  }

  updates.length = 0;
  variationUpdates.length = 0;
  productAggregates.clear();
  byId.clear();

  if (changed) {
    await saveProviderProductLinks(links);
    invalidateMetaCatalogCache();
  }
}
