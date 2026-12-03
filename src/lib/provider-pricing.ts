import { prisma } from "@/lib/prisma";
import { invalidateMetaCatalogCache } from "@/lib/seo/meta-feed";
export { resolveProviderCostUsd } from "@/lib/provider-pricing-shared";

export interface ProviderPricingRule {
  usdToBdt: number;
  markupPercent: number;
  markupFixedBdt: number;
}

export interface ProviderPricingSettings {
  global: ProviderPricingRule;
  overrides: Record<string, Partial<ProviderPricingRule>>;
}

export interface ProviderProductLink {
  productId: string;
  slug: string;
  providerId: string;
  providerProductId: string;
  deliveryMode: "auto" | "manual";
  pricingMode: "auto" | "manual";
  manualPriceBdt?: number | null;
  costPriceUsd?: number | null;
  lastSyncedAt?: string;
  marginWarning?: boolean;
}

const PRICING_SETTINGS_KEY = "provider_pricing_settings";
const PRODUCT_LINKS_KEY = "provider_product_links";

export const DEFAULT_PRICING_SETTINGS: ProviderPricingSettings = {
  global: {
    usdToBdt: 130,
    markupPercent: 15,
    markupFixedBdt: 0,
  },
  overrides: {},
};

/**
 * Deterministic Smart Rounding (Mandatory 9-ending rule).
 * - Converts decimal price to integer using Math.ceil
 * - If last digit is 0 -> subtract 1 (e.g., 1780 -> 1779)
 * - If last digit is 1..8 -> round up to 9 in same tens bracket (e.g., 1783 -> 1789)
 * - If last digit is 9 -> keep unchanged (e.g., 1789 -> 1789)
 */
export function smartRound9(rawBdtPrice: number): number {
  if (!Number.isFinite(rawBdtPrice) || rawBdtPrice <= 0) return 9;
  const integerPrice = Math.ceil(rawBdtPrice);
  const lastDigit = integerPrice % 10;
  if (lastDigit === 0) return Math.max(9, integerPrice - 1);
  if (lastDigit === 9) return integerPrice;
  return Math.floor(integerPrice / 10) * 10 + 9;
}

export function getEffectivePricingRule(
  settings: ProviderPricingSettings,
  providerId?: string | null
): ProviderPricingRule {
  const override = providerId ? settings.overrides[providerId] : undefined;
  return {
    usdToBdt:
      typeof override?.usdToBdt === "number" && override.usdToBdt > 0
        ? override.usdToBdt
        : settings.global.usdToBdt,
    markupPercent:
      typeof override?.markupPercent === "number" && override.markupPercent >= 0
        ? override.markupPercent
        : settings.global.markupPercent,
    markupFixedBdt:
      typeof override?.markupFixedBdt === "number" && override.markupFixedBdt >= 0
        ? override.markupFixedBdt
        : settings.global.markupFixedBdt,
  };
}

export function calculateSellingPrice(params: {
  costUsd: number | null;
  costBdtFallback?: number | null;
  rule: ProviderPricingRule;
  pricingMode?: "auto" | "manual";
  manualPriceBdt?: number | null;
}) {
  const { costUsd, costBdtFallback, rule, pricingMode = "auto", manualPriceBdt } = params;
  const baseCostBdt =
    costUsd !== null && Number.isFinite(costUsd)
      ? Number((costUsd * rule.usdToBdt).toFixed(2))
      : costBdtFallback !== null && costBdtFallback !== undefined && Number.isFinite(costBdtFallback)
      ? Number(costBdtFallback.toFixed(2))
      : null;

  if (baseCostBdt === null) {
    return {
      baseCostBdt: null,
      rawSellingBdt: null,
      sellingPriceBdt: pricingMode === "manual" && manualPriceBdt ? Math.round(manualPriceBdt) : null,
      profitBdt: null,
      profitPercent: null,
      marginWarning: false,
    };
  }

  const rawSellingBdt = baseCostBdt * (1 + rule.markupPercent / 100) + rule.markupFixedBdt;
  const autoSellingBdt = smartRound9(rawSellingBdt);
  const sellingPriceBdt =
    pricingMode === "manual" && typeof manualPriceBdt === "number" && manualPriceBdt > 0
      ? Math.round(manualPriceBdt)
      : autoSellingBdt;

  const profitBdt = Number((sellingPriceBdt - baseCostBdt).toFixed(2));
  const profitPercent = baseCostBdt > 0 ? Number(((profitBdt / baseCostBdt) * 100).toFixed(1)) : 0;
  const marginWarning = pricingMode === "manual" && sellingPriceBdt <= baseCostBdt * 1.03;

  return {
    baseCostBdt,
    rawSellingBdt: Number(rawSellingBdt.toFixed(2)),
    sellingPriceBdt,
    profitBdt,
    profitPercent,
    marginWarning,
  };
}

export async function getProviderPricingSettings(): Promise<ProviderPricingSettings> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: PRICING_SETTINGS_KEY } });
    if (!row?.value) return DEFAULT_PRICING_SETTINGS;
    const parsed = JSON.parse(row.value) as Partial<ProviderPricingSettings>;
    return {
      global: {
        usdToBdt: Number(parsed.global?.usdToBdt) > 0 ? Number(parsed.global?.usdToBdt) : 130,
        markupPercent: Number(parsed.global?.markupPercent) >= 0 ? Number(parsed.global?.markupPercent) : 15,
        markupFixedBdt: Number(parsed.global?.markupFixedBdt) >= 0 ? Number(parsed.global?.markupFixedBdt) : 0,
      },
      overrides: parsed.overrides && typeof parsed.overrides === "object" ? parsed.overrides : {},
    };
  } catch {
    return DEFAULT_PRICING_SETTINGS;
  }
}

export async function saveProviderPricingSettings(settings: ProviderPricingSettings): Promise<ProviderPricingSettings> {
  const sanitized: ProviderPricingSettings = {
    global: {
      usdToBdt: Math.max(1, Number(settings.global.usdToBdt) || 130),
      markupPercent: Math.max(0, Number(settings.global.markupPercent) || 0),
      markupFixedBdt: Math.max(0, Number(settings.global.markupFixedBdt) || 0),
    },
    overrides: settings.overrides || {},
  };
  await prisma.siteSetting.upsert({
    where: { key: PRICING_SETTINGS_KEY },
    create: { key: PRICING_SETTINGS_KEY, value: JSON.stringify(sanitized) },
    update: { value: JSON.stringify(sanitized) },
  });
  invalidateMetaCatalogCache();
  return sanitized;
}

export async function getProviderProductLinks(): Promise<Record<string, ProviderProductLink>> {
  try {
    const rows = await prisma.siteSetting.findMany({
      where: {
        OR: [
          { key: PRODUCT_LINKS_KEY },
          { key: { startsWith: `${PRODUCT_LINKS_KEY}:` } },
        ],
      },
    });
    const merged: Record<string, ProviderProductLink> = {};
    const legacyRow = rows.find((r) => r.key === PRODUCT_LINKS_KEY);
    if (legacyRow?.value) {
      try {
        const parsed = JSON.parse(legacyRow.value);
        if (parsed && typeof parsed === "object") Object.assign(merged, parsed);
      } catch {
        // Ignore truncated legacy blob once sharded rows are active
      }
    }
    for (const row of rows) {
      if (!row.key.startsWith(`${PRODUCT_LINKS_KEY}:`) || !row.value) continue;
      try {
        const parsed = JSON.parse(row.value);
        if (parsed && typeof parsed === "object") Object.assign(merged, parsed);
      } catch {
        // Ignore malformed shard
      }
    }
    return merged;
  } catch {
    return {};
  }
}

export async function saveProviderProductLinks(links: Record<string, ProviderProductLink>): Promise<void> {
  // Shard per provider to stay well below MySQL TEXT 65,535-byte limit.
  const shards = new Map<string, Record<string, ProviderProductLink>>();
  for (const [key, value] of Object.entries(links)) {
    const provider = (value?.providerId || key.split(":")[0] || "OTHER").trim().toUpperCase();
    const bucket = shards.get(provider) || {};
    bucket[key] = value;
    shards.set(provider, bucket);
  }
  await Promise.all([
    ...Array.from(shards.entries()).map(([provider, bucket]) => {
      const shardKey = `${PRODUCT_LINKS_KEY}:${provider}`;
      const json = JSON.stringify(bucket);
      return prisma.siteSetting.upsert({
        where: { key: shardKey },
        create: { key: shardKey, value: json },
        update: { value: json },
      });
    }),
    prisma.siteSetting.upsert({
      where: { key: PRODUCT_LINKS_KEY },
      create: { key: PRODUCT_LINKS_KEY, value: "{}" },
      update: { value: "{}" },
    }),
  ]);
}

export function makeProviderLinkKey(providerId: string, providerProductId: string): string {
  return `${providerId}:${providerProductId}`;
}
