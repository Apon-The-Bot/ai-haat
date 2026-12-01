"use client";

import React from "react";

interface ProviderFilterBarProps {
  importFilter: "all" | "not_imported" | "imported";
  stockFilter: "all" | "in_stock" | "out_of_stock";
  minBdt: string;
  maxBdt: string;
  sortBy: "default" | "cost" | "selling" | "profit" | "stock";
  onImportFilterChange: (v: "all" | "not_imported" | "imported") => void;
  onStockFilterChange: (v: "all" | "in_stock" | "out_of_stock") => void;
  onMinBdtChange: (v: string) => void;
  onMaxBdtChange: (v: string) => void;
  onSortByChange: (v: "default" | "cost" | "selling" | "profit" | "stock") => void;
}

export function ProviderFilterBar({
  importFilter,
  stockFilter,
  minBdt,
  maxBdt,
  sortBy,
  onImportFilterChange,
  onStockFilterChange,
  onMinBdtChange,
  onMaxBdtChange,
  onSortByChange,
}: ProviderFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <select
        aria-label="Import Status"
        value={importFilter}
        onChange={(e) => onImportFilterChange(e.target.value as typeof importFilter)}
        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-[#FC5C03]"
      >
        <option value="all">Import: All</option>
        <option value="not_imported">Not Imported Yet</option>
        <option value="imported">Already Imported</option>
      </select>

      <select
        aria-label="Stock Status"
        value={stockFilter}
        onChange={(e) => onStockFilterChange(e.target.value as typeof stockFilter)}
        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-[#FC5C03]"
      >
        <option value="all">Stock: All</option>
        <option value="in_stock">In Stock Only</option>
        <option value="out_of_stock">Out of Stock</option>
      </select>

      <div className="flex items-center gap-1.5">
        <input
          type="number"
          placeholder="Min ৳"
          value={minBdt}
          onChange={(e) => onMinBdtChange(e.target.value)}
          className="w-24 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold outline-none focus:border-[#FC5C03]"
        />
        <span className="text-xs text-slate-400">–</span>
        <input
          type="number"
          placeholder="Max ৳"
          value={maxBdt}
          onChange={(e) => onMaxBdtChange(e.target.value)}
          className="w-24 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold outline-none focus:border-[#FC5C03]"
        />
      </div>

      <select
        aria-label="Sort by"
        value={sortBy}
        onChange={(e) => onSortByChange(e.target.value as typeof sortBy)}
        className="ml-auto rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-[#FC5C03]"
      >
        <option value="default">Sort: Default</option>
        <option value="cost">Cost Price (Low → High)</option>
        <option value="selling">Selling Price (Low → High)</option>
        <option value="profit">Profit Margin (High → Low)</option>
        <option value="stock">Stock Availability</option>
      </select>
    </div>
  );
}
