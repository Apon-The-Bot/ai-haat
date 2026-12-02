"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Package, Zap } from "@/components/animated-icons/lucide";
import type { OrderItemSourcingInfo } from "@/types/sourcing";

interface OrderItemSourcingBadgeProps {
  sourcing?: OrderItemSourcingInfo;
  productName?: string;
  variationName?: string;
  compact?: boolean;
}

export function OrderItemSourcingBadge({
  sourcing,
  productName,
  variationName,
  compact = false,
}: OrderItemSourcingBadgeProps) {
  const [copiedSku, setCopiedSku] = useState<string | null>(null);
  if (!sourcing) return null;

  const {
    mode,
    canonicalProductId,
    localPoolAvailable,
    localPoolSources = [],
    assignedStockBatch,
    assignedSupplierName,
    assignedSupplierTelegram,
    primary,
    backups,
    relatedSuppliers = [],
    suggestedBots = [],
  } = sourcing;
  const tgUsername = primary?.telegram?.replace(/^@/, "");
  const assignedTg = assignedSupplierTelegram?.replace(/^@/, "");

  const handleCopy = (sku: string) => {
    try {
      navigator.clipboard.writeText(sku);
      setCopiedSku(sku);
      setTimeout(() => setCopiedSku(null), 1500);
    } catch {}
  };

  if (compact) {
    const fallbackLabel = assignedSupplierName
      ? `Issued: ${assignedSupplierName}`
      : localPoolSources[0]?.supplierName
        ? `Pool: ${localPoolSources[0].telegram || localPoolSources[0].supplierName}`
        : relatedSuppliers[0]
          ? `Rel: ${relatedSuppliers[0].telegram || relatedSuppliers[0].supplierCode}`
          : suggestedBots[0]
            ? `Match: ${suggestedBots[0].telegram || suggestedBots[0].providerCode}`
            : null;
    return (
      <div className="flex flex-wrap items-center gap-1 mt-0.5 text-[10.5px]">
        {mode === "AUTO_POOL" ? (
          <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700 border border-emerald-200">
            <Zap className="w-2.5 h-2.5" />
            Auto Pool ({localPoolAvailable})
          </span>
        ) : mode === "AUTO_BOT" ? (
          <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 font-bold text-indigo-700 border border-indigo-200">
            <Zap className="w-2.5 h-2.5" />
            Auto Bot
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 font-bold text-amber-800 border border-amber-200">
            <Package className="w-2.5 h-2.5" />
            Manual Pickup
          </span>
        )}
        {primary ? (
          <span className="text-slate-600 font-semibold truncate max-w-[230px]" title={`${primary.supplierName} (${primary.telegram || primary.supplierCode}) | SKU: ${primary.supplierSku}`}>
            {primary.telegram || primary.supplierCode} • SKU: <span className="font-mono">{primary.supplierSku}</span>
            {primary.costUsd !== null ? ` ($${primary.costUsd})` : ""}
            {backups.length > 0 ? ` +${backups.length}` : ""}
          </span>
        ) : fallbackLabel ? (
          <span className="text-slate-500 font-semibold truncate max-w-[210px]">{fallbackLabel}</span>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] space-y-2">
      {(productName || variationName) && (
        <div className="font-bold text-slate-800">
          {productName} {variationName ? `(${variationName})` : ""}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
            mode === "AUTO_POOL"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : mode === "AUTO_BOT"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                : "bg-amber-50 text-amber-800 border border-amber-200"
          }`}
        >
          {mode === "AUTO_POOL"
            ? `Auto Delivery Pool (${localPoolAvailable} keys ready)`
            : mode === "AUTO_BOT"
              ? "Auto Fulfillment (Bot Fallback Ready)"
              : "Manual Fulfillment Pickup"}
        </span>
        {assignedStockBatch && (
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-600">
            Batch: {assignedStockBatch}
          </span>
        )}
        {assignedSupplierName && (
          <span className="rounded bg-[#FFF2E8] border border-[#FC5C03]/25 px-2 py-0.5 font-semibold text-[#C2410C]">
            Issued via: {assignedSupplierName}
            {assignedTg ? ` (@${assignedTg})` : ""}
          </span>
        )}
      </div>

      {primary ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-100">
          <div className="space-y-0.5">
            <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
              <span>Pick from: {primary.supplierName}</span>
              {tgUsername && (
                <a href={`https://t.me/${tgUsername}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 text-[#FC5C03] hover:underline">
                  @{tgUsername}
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              )}
              <span className={primary.inStock ? "text-emerald-600" : "text-red-600"}>
                • {primary.inStock ? `In Stock (${primary.stockCount})` : "Out of stock"}
              </span>
            </div>
            <div className="text-slate-600">
              SKU: <code className="font-mono font-bold text-slate-900">{primary.supplierSku}</code>
              {" • "}Cost: <b>{primary.costUsd !== null ? `$${primary.costUsd}` : "—"} (৳{Math.round(primary.costBdt)})</b>
            </div>
          </div>
          <button type="button" onClick={() => handleCopy(primary.supplierSku)} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-bold text-slate-700 hover:bg-slate-100 cursor-pointer">
            {copiedSku === primary.supplierSku ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            Copy SKU
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {localPoolAvailable > 0 && localPoolSources.length > 0 && (
            <div className="rounded-lg bg-emerald-50/60 border border-emerald-200/70 px-2.5 py-2 space-y-1">
              <div className="font-bold text-emerald-900">
                Fulfillment Source: Local Inventory Pool ({localPoolAvailable} key{localPoolAvailable > 1 ? "s" : ""} available)
              </div>
              {localPoolSources.map((src, i) => (
                <div key={`${src.supplierName}-${src.batchRef || i}`} className="text-slate-700 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>
                    Supplier: <b>{src.supplierName}</b>
                    {src.telegram ? ` (${src.telegram})` : ""}
                  </span>
                  <span>• Ready: <b>{src.availableCount}</b></span>
                  {src.batchRef && <span>• Batch: <code className="font-mono">{src.batchRef}</code></span>}
                  {src.unitCostBDT != null && <span>• Cost: <b>৳{Math.round(src.unitCostBDT)}</b></span>}
                  {src.notes && <span className="text-slate-500">• {src.notes}</span>}
                </div>
              ))}
            </div>
          )}

          {relatedSuppliers.length > 0 && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 space-y-1">
              <div className="font-bold text-slate-800">Supplier(s) linked on other plans for this product:</div>
              {relatedSuppliers.map((rs) => {
                const tg = rs.telegram?.replace(/^@/, "");
                return (
                  <div key={`${rs.supplierCode}-${rs.supplierSku}`} className="flex flex-wrap items-center justify-between gap-2 text-slate-700">
                    <span>
                      <b>{rs.supplierName}</b>
                      {tg && (
                        <> (<a href={`https://t.me/${tg}`} target="_blank" rel="noopener noreferrer" className="text-[#FC5C03] hover:underline">@{tg}</a>)</>
                      )}
                      {rs.variationName ? ` • Plan: ${rs.variationName}` : ""} • SKU: <code className="font-mono">{rs.supplierSku}</code> • {rs.costUsd !== null ? `$${rs.costUsd}` : `৳${Math.round(rs.costBdt)}`}
                    </span>
                    <button type="button" onClick={() => handleCopy(rs.supplierSku)} className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                      {copiedSku === rs.supplierSku ? <Check className="w-2.5 h-2.5 text-emerald-600" /> : <Copy className="w-2.5 h-2.5" />}
                      SKU
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {suggestedBots.length > 0 && (
            <div className="rounded-lg bg-amber-50/70 border border-amber-200 px-2.5 py-2 space-y-1">
              <div className="font-bold text-amber-900">Matching Catalog Bot Options (Unlinked):</div>
              {suggestedBots.map((bot) => {
                const tg = bot.telegram?.replace(/^@/, "");
                return (
                  <div key={`${bot.providerCode}-${bot.sku}`} className="flex flex-wrap items-center justify-between gap-2 text-slate-700">
                    <span>
                      <b>{bot.supplierName}</b>
                      {tg && (
                        <> (<a href={`https://t.me/${tg}`} target="_blank" rel="noopener noreferrer" className="text-[#FC5C03] hover:underline font-semibold">@{tg}</a>)</>
                      )}
                      {" • "}<span>{bot.title}</span> • SKU: <code className="font-mono">{bot.sku}</code>
                      {" • "}<b>{bot.costUsd !== null ? `$${bot.costUsd}` : `৳${Math.round(bot.costBdt)}`}</b>
                      <span className={bot.inStock ? "text-emerald-700 font-semibold" : "text-rose-600"}> ({bot.inStock ? `In Stock: ${bot.stockCount}` : "OOS"})</span>
                    </span>
                    <button type="button" onClick={() => handleCopy(bot.sku)} className="inline-flex items-center gap-1 rounded border border-amber-300 bg-white px-1.5 py-0.5 font-semibold text-slate-700 hover:bg-amber-100 cursor-pointer">
                      {copiedSku === bot.sku ? <Check className="w-2.5 h-2.5 text-emerald-600" /> : <Copy className="w-2.5 h-2.5" />}
                      Copy SKU
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-100 text-slate-600">
            <span>
              {localPoolAvailable > 0
                ? "Direct / local inventory fulfillment — no external supplier bot linked to this plan yet."
                : "Manual procurement required — no supplier bot linked to this plan yet."}
            </span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {canonicalProductId && (
                <Link href={`/admin/inventory?product=${encodeURIComponent(canonicalProductId)}`} className="font-bold text-emerald-700 hover:underline">
                  View Stock Pool →
                </Link>
              )}
              <Link href="/admin/suppliers" className="font-bold text-[#FC5C03] hover:underline">
                Link Supplier →
              </Link>
            </div>
          </div>
        </div>
      )}

      {backups.length > 0 && (
        <div className="text-[10.5px] text-slate-500 flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
          <span className="font-semibold text-slate-600">Backup sellers:</span>
          {backups.map((b) => (
            <span key={`${b.supplierCode}-${b.supplierSku}`}>
              {b.telegram || b.supplierCode} ({b.costUsd !== null ? `$${b.costUsd}` : `৳${Math.round(b.costBdt)}`},{" "}
              <span className={b.inStock ? "text-emerald-600 font-semibold" : "text-red-500"}>
                {b.inStock ? `In Stock: ${b.stockCount}` : "OOS"}
              </span>
              , SKU: <code>{b.supplierSku}</code>)
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
