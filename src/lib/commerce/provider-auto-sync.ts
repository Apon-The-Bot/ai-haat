import { prisma } from "@/lib/prisma";
import { providers, type Provider } from "@/lib/provider-catalog";
import { parseProviderAvailability } from "@/lib/commerce/provider-stock";
import { sanitizeSupplierText } from "./text-sanitizer";
import { readCatalog, syncCatalog } from "@/lib/provider-catalog-store";
import {
  calculateSellingPrice,
  getEffectivePricingRule,
  getProviderPricingSettings,
  getProviderProductLinks,
  makeProviderLinkKey,
  resolveProviderCostUsd,
  saveProviderProductLinks,
} from "@/lib/provider-pricing";
import { escapeTelegramHtml, sendTelegramMessage } from "@/utils/telegram";
import { dispatchInAppNotification } from "@/lib/notifications/channels/in-app";
import { inferDraftCategory } from "@/lib/commerce/category-filter";

const MAX_NEW_DRAFTS_PER_RUN = 20;
const DEFAULT_SYNC_PROVIDERS: Provider[] = ["STOREBATMAN", "QAMIFY", "PRODSELLER", "ZFOURSTORE"];
const AUTO_SYNC_SETTING_KEY = "provider_auto_sync_config";

function slugifyProductName(name: string, suffix: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return `${base || "digital-product"}-${suffix.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8)}`;
}

function isSyntheticTestItem(name: string, id: string, original?: string | null): boolean {
  const cleanName = name.trim();
  if (!cleanName) return true;
  if (id === "2147483000") return true;
  if (/\btest\b/i.test(cleanName)) return true;
  if (Number(original) <= 0.01 && /test/i.test(cleanName)) return true;
  return false;
}

export async function resolveAutoSyncProviders(overrideCodes?: string[]): Promise<Provider[]> {
  if (overrideCodes?.length) {
    return overrideCodes.filter((c): c is Provider => Object.hasOwn(providers, c));
  }
  try {
    const [configRow, activeSuppliers] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: AUTO_SYNC_SETTING_KEY } }),
      prisma.supplier.findMany({ where: { isActive: true }, select: { code: true } }),
    ]);
    if (configRow?.value) {
      const parsed = JSON.parse(configRow.value) as { providers?: string[] };
      if (Array.isArray(parsed.providers) && parsed.providers.length > 0) {
        const configured = parsed.providers
          .map((c) => c.trim().toUpperCase())
          .filter((c): c is Provider => Object.hasOwn(providers, c));
        if (configured.length > 0) return configured;
      }
    }
    const combined = new Set<Provider>(DEFAULT_SYNC_PROVIDERS);
    for (const s of activeSuppliers) {
      const code = s.code.trim().toUpperCase();
      if (Object.hasOwn(providers, code)) combined.add(code as Provider);
    }
    return Array.from(combined);
  } catch {
    return DEFAULT_SYNC_PROVIDERS;
  }
}

async function ensureSupplierRow(providerId: Provider) {
  return prisma.supplier.upsert({
    where: { code: providerId },
    create: {
      code: providerId,
      name: `${providerId} Bot`,
      telegram: `@${providers[providerId]}`,
      isActive: true,
    },
    update: {},
  });
}

async function importUnmappedItemsAsDraft(params: {
  providerId: Provider;
  remainingBudget: number;
  settings: Awaited<ReturnType<typeof getProviderPricingSettings>>;
}) {
  if (params.remainingBudget <= 0) return [];
  const [{ rows }, links, supplierRow] = await Promise.all([
    readCatalog(params.providerId),
    getProviderProductLinks(),
    ensureSupplierRow(params.providerId),
  ]);

  const existingMappings = await prisma.productSupplier.findMany({
    where: { supplierId: supplierRow.id },
    select: { supplierSku: true },
  });
  const mappedSkus = new Set(existingMappings.map((m) => String(m.supplierSku || "").trim()));
  const rule = getEffectivePricingRule(params.settings, params.providerId);
  const createdDrafts: Array<{ productId: string; slug: string; name: string; sku: string; priceBDT: number }> = [];
  let linksDirty = false;

  for (const row of rows) {
    if (createdDrafts.length >= params.remainingBudget) break;
    const sku = String(row.id || "").trim();
    if (!sku || mappedSkus.has(sku)) continue;
    const linkKey = makeProviderLinkKey(params.providerId, sku);
    if (links[linkKey]) continue;
    if (isSyntheticTestItem(row.name, sku, row.original)) continue;

    const costUsd = resolveProviderCostUsd({
      providerId: params.providerId,
      currency: row.currency,
      original: row.original,
    });
    const calc = calculateSellingPrice({
      costUsd,
      costBdtFallback: row.bdt ? Number(row.bdt) : null,
      rule,
      pricingMode: "auto",
    });
    const sellBdt = Math.max(99, calc.sellingPriceBdt ?? 299);
    const costBdt = calc.baseCostBdt ?? 0;
    const av = parseProviderAvailability(row.availability);

    const cleanName = sanitizeSupplierText(row.name) || row.name;
    let slug = slugifyProductName(cleanName, `${params.providerId}-${sku}`);
    const dupSlug = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (dupSlug) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;

    const cleanDesc = sanitizeSupplierText(row.description).replace(/\s+/g, " ").trim();
    const shortDesc = cleanDesc
      ? cleanDesc.slice(0, 155)
      : `${cleanName} (${params.providerId}) — Auto-imported Draft ready for review.`;

    const rawCat = typeof (row as { category?: unknown }).category === "string" ? (row as { category?: string }).category : null;
    const inferredCategory = inferDraftCategory(cleanName, rawCat);
    const product = await prisma.product.create({
      data: {
        slug,
        name: cleanName.slice(0, 180),
        category: inferredCategory,
        categories: JSON.stringify([inferredCategory]),
        image: "/images/placeholders/aihaat-placeholder.svg",
        minPriceBDT: sellBdt,
        maxPriceBDT: sellBdt,
        shortDesc,
        descriptionBangla: `${row.name} — প্রোভাইডার অটো-সিঙ্কে নতুন পাওয়া গেছে। পাবলিশ করার আগে বাংলা বিবরণ ও ছবি যুক্ত করুন।`,
        descriptionEnglish: cleanDesc || shortDesc,
        features: JSON.stringify([`Source: ${params.providerId} (#${sku})`, "Verified Digital Access"]),
        deliveryTime: "5-15 Minutes",
        deliveryType: "Automated Digital Delivery",
        deliverySla: "5-15 Minutes",
        warranty: "As Specified by Package",
        validity: "Package Term",
        deviceSupport: "Web / Desktop / Mobile",
        productType: "SUBSCRIPTION",
        fulfillmentType: "AUTO_STOCK",
        status: "DRAFT",
        visibility: "PUBLIC",
        inStock: av.inStock,
        allowBackorder: true,
        costPriceBDT: costBdt > 0 ? costBdt : null,
      },
    });

    const variation = await prisma.variation.create({
      data: {
        productId: product.id,
        name: "Standard Edition",
        sku: `${params.providerId}-${sku}`,
        priceBDT: sellBdt,
        costPriceBDT: costBdt > 0 ? costBdt : null,
        inStock: av.inStock,
        fulfillmentType: "AUTO_STOCK",
        sortOrder: 0,
        isDefault: true,
      },
    });

    await prisma.productSupplier.create({
      data: {
        supplierId: supplierRow.id,
        productId: product.id,
        variationId: variation.id,
        supplierSku: sku,
        defaultCost: costUsd ?? undefined,
        currency: costUsd !== null ? "USD" : "BDT",
        isActive: true,
        isPreferred: true,
        notes: JSON.stringify({
          providerId: params.providerId,
          providerProductId: sku,
          stock: av.stockCount,
          stockUnlimited: row.availability === "Unlimited",
          deliveryMode: "auto",
        }),
      },
    });

    links[linkKey] = {
      productId: product.id,
      slug: product.slug,
      providerId: params.providerId,
      providerProductId: sku,
      costPriceUsd: costUsd,
      lastSyncedAt: new Date().toISOString(),
      marginWarning: calc.marginWarning,
      deliveryMode: "auto",
      pricingMode: "auto",
    };
    linksDirty = true;
    createdDrafts.push({ productId: product.id, slug: product.slug, name: product.name, sku, priceBDT: sellBdt });
  }

  if (linksDirty) {
    await saveProviderProductLinks(links);
  }
  return createdDrafts;
}

export async function runProviderAutoSyncCron(overrideCodes?: string[]) {
  const startedAt = Date.now();
  const targetProviders = await resolveAutoSyncProviders(overrideCodes);
  const settings = await getProviderPricingSettings();

  const syncedProviders: Provider[] = [];
  const failedProviders: Array<{ provider: string; error: string }> = [];

  for (const pCode of targetProviders) {
    try {
      const ok = await syncCatalog(pCode, "SYSTEM_CRON");
      if (ok) syncedProviders.push(pCode);
      else failedProviders.push({ provider: pCode, error: "Skipped or sync lock/fetch failed" });
    } catch (err) {
      failedProviders.push({
        provider: pCode,
        error: err instanceof Error ? err.message : "Sync failed",
      });
    }
  }

  const allNewDrafts: Array<{ provider: string; name: string; slug: string; priceBDT: number }> = [];
  for (const pCode of syncedProviders) {
    const remaining = MAX_NEW_DRAFTS_PER_RUN - allNewDrafts.length;
    if (remaining <= 0) break;
    const created = await importUnmappedItemsAsDraft({
      providerId: pCode,
      remainingBudget: remaining,
      settings,
    }).catch(() => []);
    for (const d of created) {
      allNewDrafts.push({ provider: pCode, name: d.name, slug: d.slug, priceBDT: d.priceBDT });
    }
  }

  if (allNewDrafts.length > 0) {
    const previewLines = allNewDrafts
      .slice(0, 8)
      .map((d) => `• <b>${escapeTelegramHtml(d.name)}</b> [${d.provider}] — ৳${d.priceBDT} (DRAFT)`)
      .join("\n");
    const extraNote = allNewDrafts.length > 8 ? `\n<i>...এবং আরও ${allNewDrafts.length - 8}টি নতুন ড্রাফট</i>` : "";
    await sendTelegramMessage(
      ` <b>প্রোভাইডার সিঙ্কে নতুন ${allNewDrafts.length}টি DRAFT প্রোডাক্ট যুক্ত হয়েছে</b>\n\n${previewLines}${extraNote}\n\nAdmin Products থেকে রিভিউ করে ACTIVE করুন।`
    ).catch(() => {});

    const admins = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true },
      take: 5,
    });
    for (const adm of admins) {
      await dispatchInAppNotification({
        userId: adm.id,
        type: "SYSTEM",
        title: `নতুন ${allNewDrafts.length}টি Draft প্রোডাক্ট ইম্পোর্ট হয়েছে`,
        message: `${allNewDrafts.slice(0, 3).map((d) => d.name).join(", ")} — /admin/products থেকে ACTIVE করুন।`,
        link: "/admin/products?status=DRAFT",
      }).catch(() => {});
    }
  }

  return {
    syncedProviders,
    failedProviders,
    draftsCreatedCount: allNewDrafts.length,
    draftsCreated: allNewDrafts,
    elapsedMs: Date.now() - startedAt,
  };
}
