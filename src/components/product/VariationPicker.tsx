"use client";

import React, { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp } from "@/components/animated-icons/lucide";
import type { Variation } from "@/types";
import { tapHaptic } from "@/utils/haptics";

/** Plans shown on phones before "show more"; sm+ always shows the full grid. */
const MOBILE_VISIBLE = 4;

interface VariationPickerProps {
  variations: Variation[];
  selectedId: string;
  onSelect: (variation: Variation) => void;
  formatPrice: (amountBDT: number) => string;
}

/** In-stock plans first, then by price (lowest first). Out-of-stock plans sink to the end. */
function sortVariations(list: Variation[]): Variation[] {
  return [...list].sort((a, b) => {
    const outA = a.inStock === false ? 1 : 0;
    const outB = b.inStock === false ? 1 : 0;
    if (outA !== outB) return outA - outB;
    return a.priceBDT - b.priceBDT;
  });
}

export function VariationPicker({ variations: rawVariations, selectedId, onSelect, formatPrice }: VariationPickerProps) {
  const variations = useMemo(() => sortVariations(rawVariations), [rawVariations]);
  const [expanded, setExpanded] = useState(false);
  const selectedIndex = variations.findIndex((v) => v.id === selectedId);

  // Keep the selected plan visible in the collapsed phone view.
  const collapsedIds = new Set(variations.slice(0, MOBILE_VISIBLE).map((v) => v.id));
  if (selectedIndex >= MOBILE_VISIBLE) {
    collapsedIds.delete(variations[MOBILE_VISIBLE - 1].id);
    collapsedIds.add(selectedId);
  }
  const hiddenCount = variations.length - collapsedIds.size;
  const canCollapse = hiddenCount > 0;

  return (
    <div className="space-y-2.5 pt-1">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-[#1A1D26] uppercase tracking-wider block">
          প্যাকেজ / প্ল্যান নির্বাচন করুন:
        </span>
        <span className="text-[11px] text-gray-500 font-medium">
          {variations.length || 1}টি ভ্যারিয়েন্ট উপলব্ধ
        </span>
      </div>

      <div role="radiogroup" aria-label="প্যাকেজ / প্ল্যান" className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
        {variations.map((v) => {
          const isSelected = selectedId === v.id;
          const isVarOutOfStock = v.inStock === false;
          const hiddenOnPhone = canCollapse && !expanded && !collapsedIds.has(v.id);
          return (
            <button
              key={v.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => {
                tapHaptic(6);
                onSelect(v);
              }}
              className={`${hiddenOnPhone ? "hidden sm:flex" : "flex"} min-h-[56px] p-3 sm:p-3.5 rounded-2xl border text-left transition-all relative flex-col justify-between cursor-pointer active:scale-[0.99] ${
                isSelected
                  ? "border-[#FC5C03] bg-gradient-to-br from-[#FFF9F5] to-[#FFF2E8] text-[#1A1D26] shadow-xs ring-2 ring-[#FC5C03]/80"
                  : isVarOutOfStock
                  ? "border-rose-200/80 bg-rose-50/30 text-gray-600 hover:border-rose-300"
                  : "border-[#E8E8EE] bg-white text-[#1A1D26] hover:border-orange-200 hover:bg-orange-50/20"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className={`text-[13px] sm:text-xs font-bold leading-snug ${
                  isSelected ? "text-[#FC5C03]" : isVarOutOfStock ? "text-gray-500" : "text-[#1A1D26]"
                }`}>
                  {v.name}
                </span>
                {isSelected ? (
                  <span className="w-5 h-5 sm:w-4 sm:h-4 rounded-full bg-[#FC5C03] text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Check className="w-3 h-3 sm:w-2.5 sm:h-2.5" />
                  </span>
                ) : isVarOutOfStock ? (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 bg-rose-100 text-rose-700 rounded border border-rose-200 shrink-0">
                    স্টক আউট
                  </span>
                ) : v.stockCount !== undefined && v.stockCount > 0 && v.stockCount <= 5 ? (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded border border-amber-300 shrink-0">
                    {v.stockCount} টি বাকি
                  </span>
                ) : (
                  <span className="w-5 h-5 sm:w-4 sm:h-4 rounded-full border border-gray-300 shrink-0" />
                )}
              </div>

              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-[15px] sm:text-sm font-black text-[#FC5C03]">{formatPrice(v.priceBDT)}</span>
                {v.originalPriceBDT && v.originalPriceBDT > v.priceBDT && (
                  <span className="text-[11px] sm:text-[10px] text-gray-400 line-through font-semibold">
                    {formatPrice(v.originalPriceBDT)}
                  </span>
                )}
              </div>

              {/* Phones: only the chosen plan shows its details, keeping the list scannable. */}
              {v.description && (
                <p className={`${isSelected ? "" : "hidden sm:block"} text-[12px] sm:text-[10.5px] text-[#6B7280] mt-1.5 line-clamp-3 sm:line-clamp-2 leading-relaxed`}>
                  {v.description}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {canCollapse && (
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          className="sm:hidden flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[#FC5C03]/40 bg-[#FFF9F5] text-[13px] font-bold text-[#FC5C03] active:bg-[#FFF2E8]"
        >
          {expanded ? "কম দেখান" : `আরো ${hiddenCount}টি প্ল্যান দেখুন`}
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}
