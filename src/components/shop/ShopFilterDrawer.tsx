"use client";

import React from "react";
import { createPortal } from "react-dom";
import { X } from "@/components/animated-icons/lucide";
import { FACET_KEYS, FACET_LABELS, FACET_OPTIONS, type FacetKey, type FacetSelection } from "@/lib/shop/facets";

interface PriceOption {
  index: number;
  label: string;
}

interface ShopFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  selection: FacetSelection;
  counts: Record<FacetKey, Record<string, number>>;
  onToggle: (key: FacetKey, option: string) => void;
  discountOnly: boolean;
  topRatedOnly: boolean;
  inStockOnly: boolean;
  onToggleFlag: (flag: "discountOnly" | "topRatedOnly" | "inStockOnly") => void;
  priceIndex: number;
  priceOptions: PriceOption[];
  onPriceSelect: (index: number) => void;
  resultCount: number;
  activeCount: number;
  onReset: () => void;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold transition-colors ${
        active ? "border-[#FC5C03] bg-[#FFF2E8] text-[#FC5C03]" : "border-[#E8E8EE] bg-white text-[#4B5563] hover:border-[#FC5C03]/40"
      }`}
    >
      {children}
    </button>
  );
}

export function ShopFilterDrawer(props: ShopFilterDrawerProps) {
  const { open, onClose, selection, counts, onToggle, discountOnly, topRatedOnly, inStockOnly, onToggleFlag } = props;
  const { priceIndex, priceOptions, onPriceSelect, resultCount, activeCount, onReset } = props;
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="ফিল্টার">
      <button type="button" aria-label="বন্ধ করুন" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className="relative flex max-h-[85vh] flex-col rounded-t-3xl bg-white shadow-2xl">
        <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-[#E8E8EE]" />
        <div className="flex shrink-0 items-center justify-between px-5 pb-2 pt-3">
          <h2 className="text-[16px] font-extrabold text-[#1A1D26]">ফিল্টার</h2>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-[#4B5563]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pb-4">
          <section>
            <h3 className="mb-2 text-[12px] font-extrabold uppercase tracking-wider text-[#7A8190]">স্ট্যাটাস ও দাম</h3>
            <div className="flex flex-wrap gap-2">
              <Chip active={inStockOnly} onClick={() => onToggleFlag("inStockOnly")}>স্টকে আছে</Chip>
              <Chip active={discountOnly} onClick={() => onToggleFlag("discountOnly")}>ছাড় আছে</Chip>
              <Chip active={topRatedOnly} onClick={() => onToggleFlag("topRatedOnly")}>৪+ রেটিং</Chip>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Chip active={priceIndex === 0} onClick={() => onPriceSelect(0)}>সব দাম</Chip>
              {priceOptions.map((p) => (
                <Chip key={p.index} active={priceIndex === p.index} onClick={() => onPriceSelect(p.index)}>
                  {p.label}
                </Chip>
              ))}
            </div>
          </section>

          {FACET_KEYS.map((key) => {
            const options = FACET_OPTIONS[key].filter((o) => (counts[key][o] || 0) > 0);
            if (options.length === 0) return null;
            const selected = selection[key] || [];
            return (
              <section key={key}>
                <h3 className="mb-2 text-[12px] font-extrabold uppercase tracking-wider text-[#7A8190]">{FACET_LABELS[key]}</h3>
                <div className="flex flex-wrap gap-2">
                  {options.map((option) => (
                    <Chip key={option} active={selected.includes(option)} onClick={() => onToggle(key, option)}>
                      {option}
                      <span className="text-[10px] font-semibold opacity-70">{counts[key][option]}</span>
                    </Chip>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-3 border-t border-[#F1F2F5] px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-3">
          <button
            type="button"
            onClick={onReset}
            disabled={activeCount === 0}
            className="h-12 rounded-full border border-[#E8E8EE] px-5 text-[13px] font-bold text-[#4B5563] disabled:opacity-40"
          >
            রিসেট
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-12 flex-1 rounded-full bg-gradient-to-r from-[#FE7113] to-[#FC5C03] text-[14px] font-extrabold text-white shadow-[0_8px_20px_-6px_rgba(252,92,3,0.6)]"
          >
            {resultCount} টি প্রোডাক্ট দেখুন
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
