"use client";

import React, { useState } from "react";
import { CheckCircle2, XCircle, RefreshCw } from "@/components/animated-icons/lucide";
import { BulkActionBar } from "@/components/admin/BulkActionBar";
import { useToast } from "@/context/ToastContext";

export function SupportBulkBar({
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

  async function runBulk(action: "RESOLVE" | "CLOSE" | "REOPEN") {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/support/tickets/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids: selectedIds }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`${data.affectedCount} ticket(s) updated to ${data.status}.`, "success");
        onClearSelection();
        onComplete();
      } else {
        showToast(data.error || "Bulk ticket action failed.", "error");
      }
    } catch {
      showToast("Network error during bulk ticket update.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <BulkActionBar
      selectedCount={selectedIds.length}
      totalCount={totalCount}
      onClearSelection={onClearSelection}
      itemName="ticket"
      actions={[
        { id: "resolve", label: "Resolve", icon: CheckCircle2, variant: "success", disabled: busy, onClick: () => runBulk("RESOLVE") },
        { id: "close", label: "Close", icon: XCircle, variant: "warning", disabled: busy, onClick: () => runBulk("CLOSE") },
        { id: "reopen", label: "Reopen", icon: RefreshCw, variant: "default", disabled: busy, onClick: () => runBulk("REOPEN") },
      ]}
    />
  );
}
