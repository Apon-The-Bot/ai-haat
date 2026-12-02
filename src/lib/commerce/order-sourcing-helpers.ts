import { parseProviderAvailability } from "@/lib/commerce/provider-stock";
import {
  calculateSellingPrice,
  getEffectivePricingRule,
  resolveProviderCostUsd,
  type ProviderPricingSettings,
} from "@/lib/provider-pricing";
import { PROVIDER_BOT_HANDLES } from "@/lib/provider-pricing-shared";
import type { CatalogBotSuggestion, LocalPoolSourceInfo } from "@/types/sourcing";

export interface PoolStockRecord {
  productId: string;
  variationId: string | null;
  batchRef?: string | null;
  costPriceBDT?: number | null;
  notes?: string | null;
  supplier?: { name: string; code: string; telegram: string | null } | null;
  batch?: {
    batchRef?: string | null;
    unitCostBDT?: number | null;
    supplier?: { name: string; code: string; telegram: string | null } | null;
  } | null;
}

export interface SnapshotRowEntry {
  providerCode: string;
  id: string;
  name: string;
  inStock: boolean;
  stockCount: number;
  costUsd: number | null;
  costBdt: number;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "plan", "plans", "account", "accounts", "subscription",
  "subscriptions", "license", "licence", "key", "keys", "official", "premium", "pro",
  "plus", "ultimate", "complete", "security", "threat", "protection", "meshnet",
  "unlimited", "edition", "suite", "digital", "profile", "device", "devices",
  "month", "months", "year", "years", "lifetime", "global", "shared", "private",
  "personal", "individual", "team", "family", "tool", "tools", "service", "pack",
  "voucher", "card", "gift", "bd", "bdt",
]);

function normalizeTokens(text?: string | null): string[] {
  if (!text) return [];
  const raw = text
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (!raw) return [];
  return Array.from(
    new Set(raw.split(/\s+/).filter((t) => (t.length >= 3 || (/^\d+$/.test(t) && t.length >= 2)) && !STOP_WORDS.has(t)))
  );
}

function durationTokens(text?: string | null): string[] {
  if (!text) return [];
  const m = text.toLowerCase().match(/\b(\d+\s*(?:day|days|month|months|year|years|yr|mo)|lifetime)\b/g);
  return m ? m.map((s) => s.replace(/\s+/g, "")) : [];
}

/** Aggregates available digital pool stocks into supplier/batch provenance summaries. */
export function summarizeLocalPoolSources(rows: PoolStockRecord[]): LocalPoolSourceInfo[] {
  if (rows.length === 0) return [];
  const grouped = new Map<string, LocalPoolSourceInfo>();
  for (const row of rows) {
    const sup = row.supplier ?? row.batch?.supplier ?? null;
    const batchRef = row.batchRef ?? row.batch?.batchRef ?? null;
    const unitCost = row.costPriceBDT ?? row.batch?.unitCostBDT ?? null;
    const supplierName = sup?.name || "Admin Local Inventory";
    const key = `${sup?.code || "LOCAL"}::${batchRef || ""}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.availableCount += 1;
      if (!existing.notes && row.notes) existing.notes = row.notes;
      if (existing.unitCostBDT == null && unitCost != null) existing.unitCostBDT = unitCost;
    } else {
      grouped.set(key, {
        supplierName,
        supplierCode: sup?.code ?? null,
        telegram: sup?.telegram ?? null,
        batchRef,
        unitCostBDT: unitCost,
        availableCount: 1,
        notes: row.notes?.trim() || null,
      });
    }
  }
  return Array.from(grouped.values()).sort((a, b) => b.availableCount - a.availableCount);
}

/** Parses cached provider snapshot products into searchable entries with BDT costs. */
export function buildSnapshotCatalogEntries(
  snapshots: Array<{ providerId: string; products: unknown }>,
  settings: ProviderPricingSettings
): SnapshotRowEntry[] {
  const entries: SnapshotRowEntry[] = [];
  for (const snap of snapshots) {
    if (!Array.isArray(snap.products)) continue;
    const code = snap.providerId.trim().toUpperCase();
    const rule = getEffectivePricingRule(settings, code);
    for (const raw of snap.products) {
      if (!raw || typeof raw !== "object") continue;
      const row = raw as { id?: unknown; name?: unknown; title?: unknown; availability?: string | null; original?: unknown; currency?: unknown; bdt?: unknown };
      if (row.id == null) continue;
      const title = typeof row.name === "string" ? row.name : typeof row.title === "string" ? row.title : "";
      if (!title) continue;
      const stock = parseProviderAvailability(row.availability);
      const costUsd = resolveProviderCostUsd({
        providerId: code,
        currency: typeof row.currency === "string" ? row.currency : null,
        original: (row.original as string | number | null | undefined) ?? null,
      });
      const calc = calculateSellingPrice({
        costUsd,
        costBdtFallback: typeof row.bdt === "number" ? row.bdt : null,
        rule,
        pricingMode: "auto",
      });
      const costBdt = Math.round((calc.baseCostBdt ?? (costUsd !== null ? costUsd * rule.usdToBdt : 0)) * 100) / 100;
      entries.push({
        providerCode: code,
        id: String(row.id),
        name: title,
        inStock: stock.inStock,
        stockCount: stock.stockCount,
        costUsd,
        costBdt,
      });
    }
  }
  return entries;
}

/** Finds up to 3 unlinked provider catalog listings matching a product/variation name. */
export function matchCatalogBotSuggestions(params: {
  productName?: string | null;
  variationName?: string | null;
  entries: SnapshotRowEntry[];
  supplierByCode: Map<string, { name: string; telegram: string | null }>;
  limit?: number;
}): CatalogBotSuggestion[] {
  const coreTokens = normalizeTokens(params.productName);
  if (coreTokens.length === 0) return [];
  const planDur = durationTokens(params.variationName);
  const scored: Array<{ score: number; entry: SnapshotRowEntry }> = [];

  for (const entry of params.entries) {
    const titleLower = entry.name.toLowerCase();
    let hits = 0;
    for (const tok of coreTokens) {
      if (titleLower.includes(tok)) hits += 1;
    }
    const minNeeded = coreTokens.length === 1 ? 1 : Math.max(2, Math.ceil(coreTokens.length * 0.6));
    if (hits < minNeeded) continue;
    let score = (hits / coreTokens.length) * 100;
    if (titleLower.includes(coreTokens[0])) score += 20;
    for (const dur of planDur) {
      if (titleLower.replace(/\s+/g, "").includes(dur)) score += 15;
    }
    if (entry.inStock) score += 25;
    scored.push({ score, entry });
  }

  scored.sort((a, b) => b.score - a.score || (a.entry.costBdt || Number.MAX_SAFE_INTEGER) - (b.entry.costBdt || Number.MAX_SAFE_INTEGER));

  const seen = new Set<string>();
  const out: CatalogBotSuggestion[] = [];
  for (const { entry } of scored) {
    const key = `${entry.providerCode}:${entry.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const sup = params.supplierByCode.get(entry.providerCode);
    const bot = PROVIDER_BOT_HANDLES[entry.providerCode];
    out.push({
      providerCode: entry.providerCode,
      supplierName: sup?.name || bot || entry.providerCode,
      telegram: sup?.telegram || (bot ? `@${bot}` : null),
      sku: entry.id,
      title: entry.name,
      costUsd: entry.costUsd,
      costBdt: entry.costBdt,
      inStock: entry.inStock,
      stockCount: entry.stockCount,
    });
    if (out.length >= (params.limit ?? 3)) break;
  }
  return out;
}
