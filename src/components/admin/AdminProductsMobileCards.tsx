"use client";

import React from "react";
import Link from "next/link";
import { Copy, Edit2, ExternalLink, KeyRound, Trash2, User, Zap } from "@/components/animated-icons/lucide";
import { SafeImage } from "@/components/SafeImage";
import { ProductSuppliersCell } from "@/components/admin/ProductSuppliersCell";
import type { Product } from "@/types";

interface Props {
  products: Product[];
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onCopySlug: (slug: string) => void;
  onToggleStock: (id: string, currentlyInStock: boolean) => void;
  onToggleFeatured: (id: string, currentlyFeatured: boolean) => void;
  onDuplicate: (product: Product) => void;
  onDelete: (id: string) => void;
}

export function AdminProductsMobileCards({
  products,
  selectedIds,
  onToggleSelect,
  onCopySlug,
  onToggleStock,
  onToggleFeatured,
  onDuplicate,
  onDelete,
}: Props) {
  return (
    <div className="md:hidden divide-y divide-slate-200/80">
      {products.map((prod) => {
        const stockCount = prod.digitalStock || 0;
        const stockBadge =
          stockCount > 3
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : stockCount > 0
              ? "bg-amber-50 text-amber-700 border-amber-200"
              : "bg-red-50 text-red-700 border-red-200";
        const statusBadge =
          prod.status === "ACTIVE"
            ? "bg-emerald-100 text-emerald-700"
            : prod.status === "DRAFT"
              ? "bg-amber-100 text-amber-700"
              : prod.status === "INACTIVE"
                ? "bg-red-100 text-red-700"
                : "bg-slate-200 text-slate-600";

        return (
          <div
            key={prod.id}
            className={`p-4 space-y-3 ${selectedIds.has(prod.id) ? "bg-orange-50/70" : "bg-white"}`}
          >
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={selectedIds.has(prod.id)}
                onChange={() => onToggleSelect(prod.id)}
                aria-label={`Select ${prod.name}`}
                className="mt-1 h-5 w-5 rounded border-slate-300 text-[#FC5C03] focus:ring-[#FC5C03] cursor-pointer shrink-0"
              />
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-50 border border-slate-200/80 shrink-0">
                <SafeImage src={prod.image} alt={prod.name} aspectRatio="1/1" objectFit="contain" sizes="48px" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-sm text-slate-900 leading-snug line-clamp-2">{prod.name}</h3>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${statusBadge}`}>
                    {prod.status}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  <button type="button" onClick={() => onCopySlug(prod.slug)} className="font-mono hover:text-slate-900 truncate max-w-[160px] cursor-pointer">
                    {prod.slug}
                  </button>
                  {prod.sku && <span className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-[10px]">{prod.sku}</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-bold ${prod.fulfillmentMode === "AUTO" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-purple-50 text-purple-700 border-purple-200"}`}>
                  {prod.fulfillmentMode === "AUTO" ? <Zap className="w-3 h-3" /> : <User className="w-3 h-3" />}
                  {prod.fulfillmentMode === "AUTO" ? "Auto" : "Manual"}
                </span>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${stockBadge}`}>
                  Stock: {stockCount}
                </span>
              </div>
              <div className="text-right">
                <span className="font-black text-sm text-slate-900">৳{prod.minPriceBDT}</span>
                {prod.maxPriceBDT > prod.minPriceBDT && (
                  <span className="text-[11px] text-slate-400 line-through ml-1.5">৳{prod.maxPriceBDT}</span>
                )}
              </div>
            </div>

            <div className="text-xs bg-slate-50 rounded-xl p-2.5 border border-slate-200/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Suppliers</span>
              <ProductSuppliersCell suppliers={prod.suppliers} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => onToggleStock(prod.id, prod.inStock !== false)} className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${prod.inStock ? "border-emerald-200 text-emerald-700 bg-emerald-50" : "border-red-200 text-red-600 bg-red-50"}`}>
                  {prod.inStock ? "In Stock" : "Out of Stock"}
                </button>
                <button type="button" onClick={() => onToggleFeatured(prod.id, Boolean(prod.isFeatured))} className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${prod.isFeatured ? "border-amber-200 text-amber-700 bg-amber-50" : "border-slate-200 text-slate-500 bg-slate-50"}`}>
                  {prod.isFeatured ? "Featured" : "Feature"}
                </button>
              </div>
              <div className="flex items-center gap-1">
                <Link href={`/admin/products/edit/${prod.id}`} aria-label={`Edit ${prod.name}`} className="w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"><Edit2 className="w-4 h-4" /></Link>
                <button type="button" onClick={() => onDuplicate(prod)} aria-label={`Duplicate ${prod.name}`} className="w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"><Copy className="w-4 h-4" /></button>
                <Link href={`/admin/inventory?product=${prod.id}`} aria-label={`Inventory for ${prod.name}`} className="w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"><KeyRound className="w-4 h-4" /></Link>
                <Link href={`/product/${prod.slug}`} target="_blank" aria-label={`View ${prod.name} live`} className="w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-orange-50 text-[#FC5C03] hover:bg-orange-100"><ExternalLink className="w-4 h-4" /></Link>
                <button type="button" onClick={() => onDelete(prod.id)} aria-label={`Delete ${prod.name}`} className="w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
