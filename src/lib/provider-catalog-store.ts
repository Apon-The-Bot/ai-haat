import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { invalidateMetaCatalogCache } from "@/lib/seo/meta-feed";
import { parseProviderAvailability } from "@/lib/commerce/provider-stock";
import { fetchProviderCatalog, type Provider } from "@/lib/provider-catalog";
import { recalculateProductsCheapestPricing } from "@/lib/commerce/supplier-sourcing";
import {
  calculateSellingPrice,
  getEffectivePricingRule,
  getProviderPricingSettings,
  getProviderProductLinks,
  makeProviderLinkKey,
  resolveProviderCostUsd,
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
  const touchedProductIds = new Set<string>();
  let changed = false;

  const supplierRow = await prisma.supplier.findUnique({
    where: { code: providerId },
    select: { id: true },
  });

  for (const row of products) {
    const item = byId.get(row.id);
    if (!item) continue;
    const costUsd = resolveProviderCostUsd({
      providerId,
      currency: item.currency,
      original: item.original,
    });
    const costBdtFallback = item.bdt ? Number(item.bdt) : null;
    const calc = calculateSellingPrice({
      costUsd,
      costBdtFallback,
      rule,
      pricingMode: "auto",
    });

    if (supplierRow) {
      const parsedStock = parseProviderAvailability(item.availability);
      const updatedSup = await prisma.productSupplier.findMany({
        where: { supplierId: supplierRow.id, supplierSku: row.id, isActive: true },
        select: { id: true, productId: true, notes: true },
      });
      for (const m of updatedSup) {
        touchedProductIds.add(m.productId);
        let prevNotes: Record<string, unknown> = {};
        try { prevNotes = m.notes ? JSON.parse(m.notes) : {}; } catch {}
        await prisma.productSupplier.update({
          where: { id: m.id },
          data: {
            ...(costUsd !== null ? { defaultCost: costUsd, currency: "USD" } : {}),
            notes: JSON.stringify({
              ...prevNotes,
              providerId,
              providerProductId: row.id,
              stock: parsedStock.stockCount,
              stockUnlimited: item.availability === "Unlimited",
            }),
          },
        });
      }
    }

    const key = makeProviderLinkKey(providerId, row.id);
    const link = links[key];
    if (!link) continue;
    touchedProductIds.add(link.productId);

    links[key] = {
      ...link,
      costPriceUsd: costUsd,
      lastSyncedAt: new Date().toISOString(),
      marginWarning: calc.marginWarning,
    };
    changed = true;
  }

  if (touchedProductIds.size > 0) {
    await recalculateProductsCheapestPricing(Array.from(touchedProductIds));
  }

  byId.clear();

  if (changed) {
    await saveProviderProductLinks(links);
    invalidateMetaCatalogCache();
  }
}
