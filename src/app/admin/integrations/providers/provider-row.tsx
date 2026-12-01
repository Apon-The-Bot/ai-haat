"use client";

import React from "react";
import Link from "next/link";
import { Copy, Check, ExternalLink, Plus, Sparkles } from "@/components/animated-icons/lucide";
import type { ProviderProductLink } from "@/lib/provider-pricing-shared";

export interface EnrichedProviderItem {
  row: {
    id: string;
    name: string;
    description: string | null;
    original: string | null;
    currency: string | null;
    bdt: string | null;
    availability: string;
  };
  link: ProviderProductLink | null;
  costUsd: number | null;
  costBdtFallback: number | null;
  dMode: "auto" | "manual";
  pMode: "auto" | "manual";
  inStock: boolean;
  calc: {
    baseCostBdt: number | null;
    sellingPriceBdt: number | null;
    profitBdt: number | null;
    profitPercent: number | null;
  };
}

interface ProviderRowProps {
  item: EnrichedProviderItem;
  checked: boolean;
  copiedId: string | null;
  importing: boolean;
  manualPriceValue: string;
  onToggleCheck: (checked: boolean) => void;
  onCopyId: (id: string) => void;
  onDeliveryModeChange: (mode: "auto" | "manual") => void;
  onPricingModeChange: (mode: "auto" | "manual") => void;
  onManualPriceChange: (val: string) => void;
  onImport: () => void;
}

export function ProviderProductRow({
  item,
  checked,
  copiedId,
  importing,
  manualPriceValue,
  onToggleCheck,
  onCopyId,
  onDeliveryModeChange,
  onPricingModeChange,
  onManualPriceChange,
  onImport,
}: ProviderRowProps) {
  const { row, link, costUsd, calc, inStock, dMode, pMode } = item;

  return (
    <tr className="align-top transition-colors hover:bg-slate-50/70">
      <td className="px-4 py-4">
        <input
          type="checkbox"
          disabled={Boolean(link)}
          checked={checked}
          onChange={(e) => onToggleCheck(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 accent-[#FC5C03] disabled:opacity-40"
        />
      </td>

      <td className="min-w-[240px] px-4 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold text-slate-900">{row.name}</span>
          {link && (
            <Link
              href="/admin/products"
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-black uppercase text-emerald-700 hover:bg-emerald-100"
            >
              Imported <ExternalLink className="h-2.5 w-2.5" />
            </Link>
          )}
        </div>
        <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
          <span>ID: {row.id}</span>
          <button
            type="button"
            onClick={() => onCopyId(row.id)}
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title="Copy ID"
          >
            {copiedId === row.id ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
          </button>
        </div>
        {row.description && (
          <details className="mt-1.5">
            <summary className="cursor-pointer text-[11px] font-semibold text-[#FC5C03] hover:underline">
              View description
            </summary>
            <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 p-2 text-xs text-slate-600">
              {row.description}
            </p>
          </details>
        )}
      </td>

      <td className="whitespace-nowrap px-4 py-4">
        <div className="font-bold text-slate-800">
          {costUsd !== null ? `$${costUsd.toFixed(2)}` : row.original ?? "N/A"}
        </div>
        <div className="text-xs text-slate-500">
          {calc.baseCostBdt !== null ? `৳${calc.baseCostBdt.toLocaleString()}` : "Conversion N/A"}
        </div>
      </td>

      <td className="whitespace-nowrap px-4 py-4">
        <div className="flex items-center gap-1 text-base font-black text-slate-900">
          <span>{calc.sellingPriceBdt !== null ? `৳${calc.sellingPriceBdt}` : "N/A"}</span>
          {pMode === "auto" && <Sparkles className="h-3.5 w-3.5 text-[#FC5C03]" />}
        </div>
        <div className="text-[11px] text-slate-400">
          {pMode === "auto" ? "Auto (9-ending)" : "Manual"}
        </div>
      </td>

      <td className="whitespace-nowrap px-4 py-4">
        {calc.profitBdt !== null ? (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${
              calc.profitBdt > 0
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {calc.profitBdt >= 0 ? "+" : ""}৳{calc.profitBdt} ({calc.profitPercent}%)
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        )}
      </td>

      <td className="whitespace-nowrap px-4 py-4">
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${
            inStock
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {row.availability}
        </span>
      </td>

      <td className="min-w-[230px] px-4 py-4">
        {link ? (
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            View in Inventory <ExternalLink className="h-3 w-3" />
          </Link>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Delivery Mode"
                value={dMode}
                onChange={(e) => onDeliveryModeChange(e.target.value as "auto" | "manual")}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700"
              >
                <option value="auto">Delivery: Auto</option>
                <option value="manual">Delivery: Manual</option>
              </select>
              <select
                aria-label="Pricing Mode"
                value={pMode}
                onChange={(e) => onPricingModeChange(e.target.value as "auto" | "manual")}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700"
              >
                <option value="auto">Price: Auto</option>
                <option value="manual">Price: Manual</option>
              </select>
            </div>
            {pMode === "manual" && (
              <input
                type="number"
                placeholder="Custom BDT"
                value={manualPriceValue}
                onChange={(e) => onManualPriceChange(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold"
              />
            )}
            <button
              type="button"
              disabled={importing}
              onClick={onImport}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#FC5C03] px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#e05202] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Import as Draft
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}
