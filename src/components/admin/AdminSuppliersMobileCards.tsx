"use client";

import React from "react";
import { Key, Mail, Phone, Power, Send, Sliders } from "@/components/animated-icons/lucide";
import { SupplierSyncStatus, type SupplierSync } from "@/app/admin/suppliers/SupplierSyncStatus";

interface SupplierRow {
  id: string;
  name: string;
  code: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  telegram: string | null;
  status: string;
  isActive: boolean;
  recentSyncs?: SupplierSync[];
  productsMappedCount?: number;
  availableUnits?: number;
  totalProcurementSpendBDT?: number;
  avgAcquisitionCostBDT?: number | null;
  invalidRatePct?: number;
}

interface Props {
  suppliers: SupplierRow[];
  loading: boolean;
  onOpenMapping: (supplier: any) => void;
  onOpenApiKeys: (supplier: any) => void;
  onToggleStatus: (id: string, isActive: boolean) => void;
}

export function AdminSuppliersMobileCards({
  suppliers,
  loading,
  onOpenMapping,
  onOpenApiKeys,
  onToggleStatus,
}: Props) {
  if (suppliers.length === 0 && !loading) {
    return (
      <div className="md:hidden text-center py-8 px-4 text-sm text-gray-400">
        No suppliers registered yet. Click &quot;Add Supplier&quot; to begin.
      </div>
    );
  }

  return (
    <div className="md:hidden divide-y divide-gray-100">
      {suppliers.map((s) => (
        <div key={s.id} className="p-4 space-y-3 bg-white">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xs shrink-0">
                {s.code.slice(0, 3)}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-sm text-gray-900 truncate">{s.name}</p>
                <span className="text-xs text-gray-400 font-mono">Code: {s.code}</span>
                <SupplierSyncStatus syncs={s.recentSyncs ?? []} />
              </div>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${s.isActive ? "bg-emerald-50 text-emerald-700 border border-emerald-100" : "bg-gray-100 text-gray-600 border border-gray-200"}`}>
              {s.status}
            </span>
          </div>

          {(s.contactEmail || s.contactPhone || s.telegram) && (
            <div className="text-xs text-gray-500 space-y-1">
              {s.contactEmail && <div className="flex items-center gap-1.5 truncate"><Mail className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{s.contactEmail}</span></div>}
              {s.contactPhone && <div className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 shrink-0" /><span>{s.contactPhone}</span></div>}
              {s.telegram && <div className="flex items-center gap-1.5 text-sky-600"><Send className="w-3.5 h-3.5 shrink-0" /><span>@{s.telegram.replace("@", "")}</span></div>}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
            <div><span className="text-[10px] uppercase font-bold text-slate-400 block">Spend</span><span className="font-bold text-slate-900">৳{(s.totalProcurementSpendBDT || 0).toLocaleString()}</span></div>
            <div><span className="text-[10px] uppercase font-bold text-slate-400 block">Stock</span><span className="font-bold text-slate-900">{s.availableUnits || 0} units</span></div>
            <div><span className="text-[10px] uppercase font-bold text-slate-400 block">Avg Cost</span><span className="font-mono text-slate-700">{s.avgAcquisitionCostBDT != null ? `৳${s.avgAcquisitionCostBDT}` : "N/A"}</span></div>
            <div><span className="text-[10px] uppercase font-bold text-slate-400 block">Invalid Rate</span><span className={`font-bold ${(s.invalidRatePct || 0) > 10 ? "text-rose-600" : "text-emerald-600"}`}>{s.invalidRatePct || 0}%</span></div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => onOpenMapping(s)}
              className="min-h-[42px] px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{s.productsMappedCount || 0} Products</span>
            </button>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => onOpenApiKeys(s)} aria-label={`API keys for ${s.name}`} className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-gray-100 hover:bg-indigo-50 text-gray-700 rounded-xl cursor-pointer"><Key className="w-4 h-4" /></button>
              <button type="button" onClick={() => onToggleStatus(s.id, s.isActive)} aria-label={s.isActive ? `Deactivate ${s.name}` : `Activate ${s.name}`} className={`w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border cursor-pointer ${s.isActive ? "bg-gray-50 text-gray-600 border-gray-200" : "bg-emerald-50 text-emerald-600 border-emerald-200"}`}><Power className="w-4 h-4" /></button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
