"use client";

import React, { useState } from "react";
import { Check, Power, Trash2, CalendarClock, Download } from "@/components/animated-icons/lucide";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useToast } from "@/context/ToastContext";

interface CouponBulkSectionProps {
  selectedIds: string[];
  selectedCount: number;
  totalCount: number;
  isAllOnPageSelected: boolean;
  selectAllMatching: boolean;
  activeSelectedCount: number;
  search: string;
  metricFilter: string;
  onSelectAllMatching: () => void;
  onClearSelection: () => void;
  onComplete: () => void;
}

export function CouponBulkSection({
  selectedIds,
  selectedCount,
  totalCount,
  isAllOnPageSelected,
  selectAllMatching,
  activeSelectedCount,
  search,
  metricFilter,
  onSelectAllMatching,
  onClearSelection,
  onComplete,
}: CouponBulkSectionProps) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [extendModalOpen, setExtendModalOpen] = useState(false);
  const [newValidUntil, setNewValidUntil] = useState("2026-12-31");

  async function runBulk(
    action: "ACTIVATE" | "DEACTIVATE" | "EXTEND_EXPIRY" | "DELETE" | "EXPORT_CSV",
    payload?: { validUntil?: string }
  ) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/coupons/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ids: selectedIds,
          selectAllMatching,
          filters: { q: search, status: metricFilter === "active" ? "ACTIVE" : "ALL" },
          payload,
        }),
      });

      if (action === "EXPORT_CSV") {
        if (!res.ok) {
          showToast("Failed to export coupons CSV.", "error");
          return;
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `AI_Haat_Coupons_${new Date().toISOString().split("T")[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(`${selectedCount} coupon(s) exported to CSV.`, "success");
        return;
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Bulk coupon action failed.", "error");
        return;
      }

      const verb =
        action === "DELETE"
          ? "deleted"
          : action === "ACTIVATE"
          ? "activated"
          : action === "DEACTIVATE"
          ? "paused"
          : "updated";
      showToast(`${data.affectedCount} coupon(s) ${verb} successfully.`, "success");
      onClearSelection();
      onComplete();
    } catch {
      showToast("Network error during bulk action.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <BulkActionBar
        selectedCount={selectedCount}
        totalCount={totalCount}
        pageSelectedCount={selectedIds.length}
        isAllOnPageSelected={isAllOnPageSelected}
        selectAllMatching={selectAllMatching}
        onSelectAllMatching={onSelectAllMatching}
        onClearSelection={onClearSelection}
        itemName="coupon"
        actions={[
          {
            id: "activate",
            label: "Activate",
            icon: Check,
            variant: "success",
            disabled: busy,
            onClick: () => runBulk("ACTIVATE"),
          },
          {
            id: "deactivate",
            label: "Pause",
            icon: Power,
            variant: "warning",
            disabled: busy,
            onClick: () => runBulk("DEACTIVATE"),
          },
          {
            id: "extend",
            label: "Extend Expiry",
            icon: CalendarClock,
            disabled: busy,
            onClick: () => setExtendModalOpen(true),
          },
          {
            id: "export",
            label: "Export CSV",
            icon: Download,
            disabled: busy,
            onClick: () => runBulk("EXPORT_CSV"),
          },
          {
            id: "delete",
            label: "Delete",
            icon: Trash2,
            variant: "danger",
            disabled: busy,
            onClick: () => setConfirmDeleteOpen(true),
          },
        ]}
      />

      <ConfirmModal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          runBulk("DELETE");
        }}
        title={`Delete ${selectedCount} Coupon(s)?`}
        message={
          activeSelectedCount > 0
            ? `Warning: ${activeSelectedCount} of the ${selectedCount} selected coupon(s) are currently ACTIVE. Permanently delete them?`
            : `Are you sure you want to permanently delete ${selectedCount} selected coupon(s)?`
        }
        confirmText={`Delete ${selectedCount} Coupon(s)`}
        cancelText="Cancel"
        variant="danger"
      />

      {extendModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-black text-slate-900">
              Extend Expiry ({selectedCount} coupons)
            </h3>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                New Valid Until Date
              </span>
              <input
                type="date"
                value={newValidUntil}
                onChange={(e) => setNewValidUntil(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold outline-none focus:border-[#FC5C03]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExtendModalOpen(false)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setExtendModalOpen(false);
                  runBulk("EXTEND_EXPIRY", { validUntil: newValidUntil });
                }}
                className="rounded-xl bg-[#FC5C03] px-4 py-2 text-xs font-bold text-white hover:bg-[#e05202]"
              >
                Update Expiry
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
