"use client";

import React from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Search, X, ChevronRight, TrendingUp } from "@/components/animated-icons/lucide";
import { SafeImage } from "@/components/SafeImage";
import type { Product } from "@/types";

const POPULAR_SEARCHES = ["ChatGPT", "Canva", "CapCut", "VPN", "Windows", "Netflix", "Gemini", "Gift Card"];

interface MobileSearchSheetProps {
  isOpen: boolean;
  onClose: () => void;
  query: string;
  setQuery: (value: string) => void;
  results: Product[];
  suggestions: Product[];
  isBn: boolean;
  formatPrice: (amountBDT: number) => string;
  onSelectProduct: (slug: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

function ResultRow({ product, formatPrice, onSelect }: {
  product: Product;
  formatPrice: (amountBDT: number) => string;
  onSelect: (slug: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(product.slug)}
        className="flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-colors active:bg-[#FFF2E8]"
      >
        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-[#E8E8EE] bg-[#F3F5F9]">
          <SafeImage src={product.image} alt="" aspectRatio="1/1" objectFit="cover" sizes="48px" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-bold text-[#1A1D26]">{product.name}</span>
          <span className="mt-0.5 flex items-center gap-2">
            <span className="truncate text-[12px] font-medium text-[#7A8190]">{product.category}</span>
            <span className="shrink-0 text-[13px] font-extrabold text-[#FC5C03]">
              {formatPrice(product.minPriceBDT)}
            </span>
          </span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[#B0B5C0]" />
      </button>
    </li>
  );
}

export function MobileSearchSheet({
  isOpen, onClose, query, setQuery, results, suggestions, isBn, formatPrice, onSelectProduct, onSubmit,
}: MobileSearchSheetProps) {
  if (!isOpen || typeof document === "undefined") return null;
  const hasQuery = query.trim().length > 0;

  // Portal to <body> so the sheet escapes the sticky header's stacking context
  // and covers the bottom tab bar and floating widgets.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? "প্রোডাক্ট সার্চ" : "Search products"}
      className="md:hidden fixed inset-0 z-[60] flex flex-col bg-white animate-fade-in"
    >
      {/* Search bar */}
      <div className="border-b border-[#E8E8EE] px-3 pb-3 pt-safe">
        <form onSubmit={onSubmit} className="flex items-center gap-2" role="search">
          <button
            type="button"
            onClick={onClose}
            aria-label={isBn ? "বন্ধ করুন" : "Close search"}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#1A1D26] active:bg-gray-100"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <label className="relative flex-1">
            <span className="sr-only">{isBn ? "প্রোডাক্ট খুঁজুন" : "Search products"}</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#7A8190]" />
            <input
              type="search"
              enterKeyHint="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isBn ? "ChatGPT, Canva, VPN খুঁজুন…" : "Search ChatGPT, Canva, VPN…"}
              className="h-12 w-full rounded-2xl border border-[#E8E8EE] bg-[#F3F4F6] pl-10 pr-10 text-[16px] text-[#1A1D26] placeholder-[#7A8190] transition-colors focus:border-[#FC5C03] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FC5C03]/15 [&::-webkit-search-cancel-button]:hidden"
            />
            {hasQuery && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={isBn ? "মুছুন" : "Clear search"}
                className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-[#7A8190] active:bg-gray-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
        </form>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-3 pb-safe">
        {hasQuery ? (
          results.length > 0 ? (
            <>
              <ul className="divide-y divide-[#F1F2F5] pt-2">
                {results.map((p) => (
                  <ResultRow key={p.id} product={p} formatPrice={formatPrice} onSelect={onSelectProduct} />
                ))}
              </ul>
              <button
                type="button"
                onClick={onSubmit}
                className="mt-3 mb-4 flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-[#FFF2E8] text-[14px] font-bold text-[#FC5C03] active:bg-[#FFE6D3]"
              >
                {isBn ? "শপে সব রেজাল্ট দেখুন" : "View all results in Shop"}
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          ) : (
            <div className="px-4 py-14 text-center">
              <p className="text-[15px] font-bold text-[#1A1D26]">
                {isBn ? "কিছু পাওয়া যায়নি" : "No products found"}
              </p>
              <p className="mt-1 text-[13px] text-[#7A8190]">
                {isBn ? "অন্য নাম দিয়ে চেষ্টা করুন অথবা নিচের জনপ্রিয় সার্চ দেখুন।" : "Try another name, or pick a popular search below."}
              </p>
            </div>
          )
        ) : null}

        {!hasQuery || results.length === 0 ? (
          <>
            <h3 className="mt-5 mb-3 px-1 text-[12px] font-bold uppercase tracking-wider text-[#7A8190]">
              {isBn ? "জনপ্রিয় সার্চ" : "Popular searches"}
            </h3>
            <div className="flex flex-wrap gap-2 px-1">
              {POPULAR_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="h-10 rounded-full border border-[#E8E8EE] bg-white px-4 text-[13px] font-semibold text-[#1A1D26] active:border-[#FC5C03] active:bg-[#FFF2E8] active:text-[#FC5C03]"
                >
                  {term}
                </button>
              ))}
            </div>

            {suggestions.length > 0 && (
              <>
                <h3 className="mt-7 mb-1 flex items-center gap-1.5 px-1 text-[12px] font-bold uppercase tracking-wider text-[#7A8190]">
                  <TrendingUp className="h-3.5 w-3.5 text-[#FC5C03]" />
                  {isBn ? "ট্রেন্ডিং প্রোডাক্ট" : "Trending now"}
                </h3>
                <ul className="divide-y divide-[#F1F2F5] pb-6">
                  {suggestions.map((p) => (
                    <ResultRow key={p.id} product={p} formatPrice={formatPrice} onSelect={onSelectProduct} />
                  ))}
                </ul>
              </>
            )}
          </>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
