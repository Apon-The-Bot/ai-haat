"use client";

import React from "react";
import type { ProductSupplierSummary } from "@/types";

interface ProductSuppliersCellProps {
  suppliers?: ProductSupplierSummary[];
}

export function ProductSuppliersCell({ suppliers }: ProductSuppliersCellProps) {
  if (!suppliers || suppliers.length === 0) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-400 text-[11px] font-medium">
        No supplier
      </span>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5 max-w-[210px]">
      {suppliers.map((sup) => {
        const tooltip = [
          sup.name,
          sup.code && sup.code !== sup.name ? sup.code : null,
          sup.telegram || null,
          sup.isPreferred ? "Preferred" : null,
          sup.inStock === false ? "Out of stock" : "In stock",
        ]
          .filter(Boolean)
          .join(" • ");

        return (
          <span
            key={sup.id || sup.code}
            title={tooltip}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-semibold leading-tight max-w-full ${
              sup.isPreferred
                ? "border-[#FC5C03]/35 bg-[#FFF2E8] text-[#C2410C]"
                : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                sup.inStock === false ? "bg-rose-400" : "bg-emerald-500"
              }`}
              aria-hidden="true"
            />
            <span className="truncate">{sup.name || sup.code}</span>
          </span>
        );
      })}
    </div>
  );
}
