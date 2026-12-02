"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "@/components/animated-icons/lucide";
import { useToast } from "@/context/ToastContext";
import {
  calculateSellingPrice,
  makeProviderLinkKey,
  resolveProviderCostUsd,
  type ProviderPricingRule,
  type ProviderProductLink,
} from "@/lib/provider-pricing-shared";
import { ProviderProductRow, type EnrichedProviderItem } from "./provider-row";
import { ProviderFilterBar } from "./provider-filter-bar";

export interface CatalogRowItem {
  id: string;
  name: string;
  description: string | null;
  original: string | null;
  currency: string | null;
  bdt: string | null;
  availability: string;
  tiers: Array<{ label: string; original: string; bdt: string | null }>;
}

interface ProvidersClientProps {
  providerId: string;
  rows: CatalogRowItem[];
  rule: ProviderPricingRule;
  initialLinks: Record<string, ProviderProductLink>;
}

export function ProvidersClient({ providerId, rows, rule, initialLinks }: ProvidersClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [links, setLinks] = useState<Record<string, ProviderProductLink>>(initialLinks);

  const [importFilter, setImportFilter] = useState<"all" | "not_imported" | "imported">("all");
  const [stockFilter, setStockFilter] = useState<"all" | "in_stock" | "out_of_stock">("all");
  const [minBdt, setMinBdt] = useState("");
  const [maxBdt, setMaxBdt] = useState("");
  const [sortBy, setSortBy] = useState<"default" | "cost" | "selling" | "profit" | "stock">("default");

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [deliveryModes, setDeliveryModes] = useState<Record<string, "auto" | "manual">>({});
  const [pricingModes, setPricingModes] = useState<Record<string, "auto" | "manual">>({});
  const [manualPrices, setManualPrices] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [bulkDelivery, setBulkDelivery] = useState<"auto" | "manual">("auto");

  const enriched = useMemo<EnrichedProviderItem[]>(() => {
    return rows.map((row) => {
      const link = links[makeProviderLinkKey(providerId, row.id)] ?? null;
      const costUsd = resolveProviderCostUsd({
        providerId,
        currency: row.currency,
        original: row.original,
      });
      const costBdtFallback = row.bdt ? Number(row.bdt) : null;
      const dMode = deliveryModes[row.id] ?? link?.deliveryMode ?? "auto";
      const pMode = pricingModes[row.id] ?? link?.pricingMode ?? "auto";
      const manualVal =
        manualPrices[row.id] !== undefined
          ? Number(manualPrices[row.id]) || null
          : link?.manualPriceBdt ?? null;

      const calc = calculateSellingPrice({
        costUsd,
        costBdtFallback,
        rule,
        pricingMode: pMode,
        manualPriceBdt: manualVal,
      });

      return {
        row,
        link,
        costUsd,
        costBdtFallback,
        dMode,
        pMode,
        calc,
        inStock: row.availability !== "out_of_stock",
      };
    });
  }, [rows, providerId, links, deliveryModes, pricingModes, manualPrices, rule]);

  const filtered = useMemo(() => {
    const minVal = minBdt ? Number(minBdt) : null;
    const maxVal = maxBdt ? Number(maxBdt) : null;

    const list = enriched.filter((item) => {
      if (importFilter === "imported" && !item.link) return false;
      if (importFilter === "not_imported" && item.link) return false;
      if (stockFilter === "in_stock" && !item.inStock) return false;
      if (stockFilter === "out_of_stock" && item.inStock) return false;
      const price = item.calc.sellingPriceBdt ?? 0;
      if (minVal !== null && price < minVal) return false;
      if (maxVal !== null && price > maxVal) return false;
      return true;
    });

    if (sortBy === "cost") list.sort((a, b) => (a.calc.baseCostBdt ?? 0) - (b.calc.baseCostBdt ?? 0));
    else if (sortBy === "selling") list.sort((a, b) => (a.calc.sellingPriceBdt ?? 0) - (b.calc.sellingPriceBdt ?? 0));
    else if (sortBy === "profit") list.sort((a, b) => (b.calc.profitBdt ?? 0) - (a.calc.profitBdt ?? 0));
    else if (sortBy === "stock") list.sort((a, b) => Number(b.inStock) - Number(a.inStock));

    return list;
  }, [enriched, importFilter, stockFilter, minBdt, maxBdt, sortBy]);

  const checkedItems = filtered.filter((item) => selectedIds[item.row.id] && !item.link);

  function copyId(id: string) {
    navigator.clipboard?.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  async function runImport(itemsToImport: EnrichedProviderItem[]) {
    if (itemsToImport.length === 0) return;
    setImporting(true);
    try {
      const payload = itemsToImport.map((item) => ({
        providerId,
        providerProductId: item.row.id,
        name: item.row.name,
        description: item.row.description,
        costUsd: item.costUsd,
        costBdtFallback: item.costBdtFallback,
        availability: item.row.availability,
        deliveryMode: item.dMode,
        pricingMode: item.pMode,
        manualPriceBdt: item.pMode === "manual" ? item.calc.sellingPriceBdt : null,
      }));

      const res = await fetch("/api/admin/integrations/providers/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payload }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        if (data.links) setLinks(data.links);
        setSelectedIds({});
        showToast(
          `Imported ${data.importedCount} product(s) as Draft.${data.skippedCount ? ` (${data.skippedCount} already imported)` : ""}`,
          "success"
        );
        router.refresh();
      } else {
        showToast(data.message || "Import failed.", "error");
      }
    } catch {
      showToast("Network error during import.", "error");
    } finally {
      setImporting(false);
    }
  }

  function applyBulkModes(delivery: "auto" | "manual") {
    setBulkDelivery(delivery);
    const nextDelivery = { ...deliveryModes };
    const nextPricing = { ...pricingModes };
    for (const item of checkedItems) {
      nextDelivery[item.row.id] = delivery;
      nextPricing[item.row.id] = "auto";
    }
    setDeliveryModes(nextDelivery);
    setPricingModes(nextPricing);
  }

  return (
    <div className="space-y-4">
      <ProviderFilterBar
        importFilter={importFilter}
        stockFilter={stockFilter}
        minBdt={minBdt}
        maxBdt={maxBdt}
        sortBy={sortBy}
        onImportFilterChange={setImportFilter}
        onStockFilterChange={setStockFilter}
        onMinBdtChange={setMinBdt}
        onMaxBdtChange={setMaxBdt}
        onSortByChange={setSortBy}
      />

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="w-10 px-4 py-3.5">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={filtered.some((i) => !i.link) && filtered.filter((i) => !i.link).every((i) => selectedIds[i.row.id])}
                  onChange={(e) => {
                    const next: Record<string, boolean> = {};
                    if (e.target.checked) {
                      for (const item of filtered) {
                        if (!item.link) next[item.row.id] = true;
                      }
                    }
                    setSelectedIds(next);
                  }}
                  className="h-4 w-4 rounded border-slate-300 accent-[#FC5C03]"
                />
              </th>
              <th className="px-4 py-3.5">Product Info</th>
              <th className="px-4 py-3.5">Provider Cost</th>
              <th className="px-4 py-3.5">Selling Price (Smart 9)</th>
              <th className="px-4 py-3.5">Profit Margin</th>
              <th className="px-4 py-3.5">Stock</th>
              <th className="px-4 py-3.5">Controls &amp; Import</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((item) => (
              <ProviderProductRow
                key={item.row.id}
                item={item}
                checked={Boolean(selectedIds[item.row.id])}
                copiedId={copiedId}
                importing={importing}
                manualPriceValue={manualPrices[item.row.id] ?? String(item.calc.sellingPriceBdt ?? "")}
                onToggleCheck={(c) => setSelectedIds((prev) => ({ ...prev, [item.row.id]: c }))}
                onCopyId={copyId}
                onDeliveryModeChange={(m) => setDeliveryModes((p) => ({ ...p, [item.row.id]: m }))}
                onPricingModeChange={(m) => setPricingModes((p) => ({ ...p, [item.row.id]: m }))}
                onManualPriceChange={(v) => setManualPrices((p) => ({ ...p, [item.row.id]: v }))}
                onImport={() => runImport([item])}
              />
            ))}
          </tbody>
        </table>
      </div>

      {checkedItems.length > 0 && (
        <div className="sticky bottom-4 z-30 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 px-5 py-3.5 text-white shadow-xl">
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-[#FC5C03] px-2.5 py-0.5 text-xs font-black">
              {checkedItems.length} selected
            </span>
            <span className="text-xs font-medium text-slate-300">Bulk Delivery Mode:</span>
            <select
              value={bulkDelivery}
              onChange={(e) => applyBulkModes(e.target.value as "auto" | "manual")}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-white"
            >
              <option value="auto">Auto Delivery</option>
              <option value="manual">Manual Delivery</option>
            </select>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedIds({})}
              className="rounded-xl border border-slate-700 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={() => runImport(checkedItems)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FC5C03] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#e05202] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {importing ? "Importing..." : `Bulk Import Selected (${checkedItems.length})`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
