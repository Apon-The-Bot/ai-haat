"use client";

import React, { useState } from "react";
import { CheckCircle2, XCircle, Trash2 } from "@/components/animated-icons/lucide";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useToast } from "@/context/ToastContext";

export function CategoryBulkBar({
  selectedIds,
  totalCount,
  onClearSelection,
  onComplete,
}: {
  selectedIds: string[];
  totalCount: number;
  onClearSelection: () => void;
  onComplete: () => void;
}) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function runBulk(action: "ACTIVATE" | "DEACTIVATE" | "DELETE") {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/categories/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids: selectedIds }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`${data.affectedCount} category(ies) updated.`, "success");
        onClearSelection();
        onComplete();
      } else {
        showToast(data.error || "Bulk category action failed.", "error");
      }
    } catch {
      showToast("Network error during bulk category action.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <BulkActionBar
        selectedCount={selectedIds.length}
        totalCount={totalCount}
        onClearSelection={onClearSelection}
        itemName="category"
        actions={[
          { id: "activate", label: "Activate", icon: CheckCircle2, variant: "success", disabled: busy, onClick: () => runBulk("ACTIVATE") },
          { id: "deactivate", label: "Hide", icon: XCircle, variant: "warning", disabled: busy, onClick: () => runBulk("DEACTIVATE") },
          { id: "delete", label: "Delete", icon: Trash2, variant: "danger", disabled: busy, onClick: () => setConfirmOpen(true) },
        ]}
      />
      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          runBulk("DELETE");
        }}
        title={`Delete ${selectedIds.length} Categor(ies)?`}
        message={`Are you sure you want to permanently delete ${selectedIds.length} selected category(ies)?`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
      />
    </>
  );
}
