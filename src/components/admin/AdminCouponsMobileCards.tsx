"use client";

import React from "react";
import { Check, Copy, Edit2, Power, Tag, Trash2 } from "@/components/animated-icons/lucide";
import type { Coupon } from "@/types";

interface Props {
  coupons: Coupon[];
  selectAllMatching: boolean;
  selectedIds: string[];
  copiedCode: string | null;
  onToggleRow: (id: string, shiftKey?: boolean) => void;
  onCopyCode: (code: string) => void;
  onToggleActive: (id: string) => void;
  onDuplicate: (coupon: Coupon) => void;
  onEdit: (coupon: Coupon) => void;
  onDelete: (id: string) => void;
}

export function AdminCouponsMobileCards({
  coupons, selectAllMatching, selectedIds, copiedCode,
  onToggleRow, onCopyCode, onToggleActive, onDuplicate, onEdit, onDelete,
}: Props) {
  if (coupons.length === 0) {
    return (
      <div className="md:hidden py-12 text-center text-slate-400 px-4 space-y-2">
        <Tag className="w-10 h-10 text-slate-300 mx-auto" />
        <p className="font-bold text-slate-700 text-sm">No coupons found</p>
      </div>
    );
  }

  return (
    <div className="md:hidden divide-y divide-slate-100">
      {coupons.map((c) => (
        <div key={c.id} className="p-4 space-y-3 bg-white">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <input
                type="checkbox"
                checked={selectAllMatching || selectedIds.includes(c.id)}
                onChange={() => {}}
                onClick={(e) => onToggleRow(c.id, e.shiftKey)}
                aria-label={`Select coupon ${c.code}`}
                className="h-5 w-5 rounded border-slate-300 accent-[#FC5C03] cursor-pointer shrink-0"
              />
              <span className="px-2.5 py-1 bg-slate-100 rounded-lg text-[#FC5C03] border border-slate-200 font-mono font-bold text-xs truncate">
                {c.code}
              </span>
              <button
                type="button"
                onClick={() => onCopyCode(c.code)}
                aria-label={`Copy coupon ${c.code}`}
                className="w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                {copiedCode === c.code ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => onToggleActive(c.id)}
              className={`min-h-[38px] px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                c.isActive ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500 border border-slate-200"
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{c.isActive ? "Active" : "Paused"}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Discount</span>
              <span className="font-black text-emerald-600">
                {c.discountType === "PERCENTAGE" ? `${c.discountValue}% OFF` : `৳${c.discountValue} FLAT`}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Usage</span>
              <span className="font-mono font-bold text-slate-800">{c.usedCount || 0} / {c.usageLimit}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Min Order</span>
              <span className="font-mono text-slate-700">৳{c.minOrderBDT || 0}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase block">Valid Until</span>
              <span className="font-mono text-slate-600">{c.validUntil}</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={() => onDuplicate(c)} aria-label={`Duplicate ${c.code}`} className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"><Copy className="w-4 h-4" /></button>
            <button type="button" onClick={() => onEdit(c)} aria-label={`Edit ${c.code}`} className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"><Edit2 className="w-4 h-4" /></button>
            <button type="button" onClick={() => onDelete(c.id)} aria-label={`Delete ${c.code}`} className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
          </div>
        </div>
      ))}
    </div>
  );
}
