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

export const DEFAULT_PRICING_SETTINGS: ProviderPricingSettings = {
  global: {
    usdToBdt: 130,
    markupPercent: 15,
    markupFixedBdt: 0,
  },
  overrides: {},
};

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

export function makeProviderLinkKey(providerId: string, providerProductId: string): string {
  return `${providerId}:${providerProductId}`;
}

export const PROVIDER_BOT_HANDLES: Record<string, string> = {
  QAMIFY: "Qamify_bot",
  SUBEXPRESS: "Subexpressshope_bot",
  PREMIKEY: "PremiKeyBot",
  SHOP_CRON191: "shop_cron191_en_bot",
  FATBUNNY_HUB: "FatBunny_Hub_bot",
  CHEAP_LUXURY_AI: "CheapLuxuryAI_bot",
  ALDORADO_SALES: "Aldorado_sales_bot",
  AISHOPZ: "aishopzbot",
  QORIX3: "QORIX3_bot",
  LOJINHABR: "lojinhabr_bot",
  PA_STORE: "p_a_store_bot",
  FLOW_SELLER: "flow_seller_bot",
  DIGITAL_ASSET: "digital_assetbot",
  PDEAL: "pdealbot",
  PRODSELLER: "ProdSellerBot",
  DANTEHUB: "dantehubbot",
  EKLASSTORE: "eklasstorebot",
  GEMINIPROSUB: "geminiprosub_bot",
  SHOPCLAUDE: "shopclaude_bot",
  LOJA_GPT_PLUS: "loja_gpt_plus_bot",
  STOREBATMAN: "storeBatmanBot",
  VEXORIX_STORE: "VEXORIX_STORE_BOT",
  ACCZONE_STORE: "Acczone_Store_bot",
  ZFOURSTORE: "zfourstorebot",
  POWELL_DIGITAL_BLUEPRINTS: "PowellDigitalBlueprints_bot",
  AIDIGITALTOOLS: "aidigitaltools_bot",
  INSTM00N: "instm00nbot",
  GGSOMA: "Ggsomabot",
  SILENT_STORE: "Silent_Store_bot",
  SHOPEELABS: "ShopeeLabs_bot",
  TRIALSPACEHUB: "TrialSpaceHub_bot",
  BITE_STORE: "Bite_storee_bot",
  AITOOLIFY: "aitoolify_bot",
  CUPPON: "Cupponbot",
  BUNNYTOOLS: "bunnytoolss_bot",
  WARZONE_SHOP: "WarzoneShopbot",
};

const USD_NULL_CURRENCY_PROVIDERS = new Set(["PRODSELLER", "ACCZONE_STORE", "PDEAL", "SHOPEELABS"]);

export function resolveProviderCostUsd(params: {
  providerId: string;
  currency?: string | null;
  original?: string | number | null;
}): number | null {
  const num = params.original !== null && params.original !== undefined ? Number(params.original) : NaN;
  if (!Number.isFinite(num) || num <= 0) return null;
  const cur = (params.currency || "").trim().toUpperCase();
  if (cur === "USD" || cur === "USDT") return num;
  if (!cur && USD_NULL_CURRENCY_PROVIDERS.has(params.providerId.trim().toUpperCase())) {
    return num;
  }
  return null;
}

export const PROVIDER_ID_LIST = [
  "QAMIFY", "SUBEXPRESS", "PREMIKEY", "SHOP_CRON191", "FATBUNNY_HUB",
  "CHEAP_LUXURY_AI", "ALDORADO_SALES", "AISHOPZ", "QORIX3", "LOJINHABR",
  "PA_STORE", "FLOW_SELLER", "DIGITAL_ASSET", "PDEAL", "PRODSELLER",
  "DANTEHUB", "EKLASSTORE", "GEMINIPROSUB", "SHOPCLAUDE", "LOJA_GPT_PLUS",
  "STOREBATMAN", "VEXORIX_STORE", "ACCZONE_STORE", "ZFOURSTORE",
  "POWELL_DIGITAL_BLUEPRINTS", "AIDIGITALTOOLS", "INSTM00N", "GGSOMA",
  "SILENT_STORE", "SHOPEELABS", "TRIALSPACEHUB", "BITE_STORE",
  "AITOOLIFY", "CUPPON", "BUNNYTOOLS", "WARZONE_SHOP",
] as const;
