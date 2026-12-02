"use client";

import React, { useState } from "react";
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

  const { mode, localPoolAvailable, assignedStockBatch, primary, backups } = sourcing;
  const tgUsername = primary?.telegram?.replace(/^@/, "");

  const handleCopy = (sku: string) => {
    try {
      navigator.clipboard.writeText(sku);
      setCopiedSku(sku);
      setTimeout(() => setCopiedSku(null), 1500);
    } catch {}
  };

  if (compact) {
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
        {primary && (
          <span className="text-slate-600 font-semibold truncate max-w-[230px]" title={`${primary.supplierName} (${primary.telegram || primary.supplierCode}) | SKU: ${primary.supplierSku}`}>
            {primary.telegram || primary.supplierCode} • SKU: <span className="font-mono">{primary.supplierSku}</span>
            {primary.costUsd !== null ? ` ($${primary.costUsd})` : ""}
            {backups.length > 0 ? ` +${backups.length}` : ""}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] space-y-1.5">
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
      </div>

      {primary ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-100">
          <div className="space-y-0.5">
            <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
              <span>Pick from: {primary.supplierName}</span>
              {tgUsername && (
                <a
                  href={`https://t.me/${tgUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-[#FC5C03] hover:underline"
                >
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
              {" • "}Cost:{" "}
              <b>
                {primary.costUsd !== null ? `$${primary.costUsd}` : "—"} (৳{Math.round(primary.costBdt)})
              </b>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(primary.supplierSku)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-bold text-slate-700 hover:bg-slate-100"
          >
            {copiedSku === primary.supplierSku ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            Copy SKU
          </button>
        </div>
      ) : (
        <p className="text-slate-500">No upstream bot mapping linked (uses local/manual inventory).</p>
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
