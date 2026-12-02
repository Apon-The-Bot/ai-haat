"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { approvedStockExport } from "@/lib/admin-stock-export";

type StockRow = Awaited<ReturnType<typeof approvedStockExport>>[number];

function downloadStock(rows: StockRow[]) {
  const columns = [
    ["id", "Stock ID"], ["productName", "Product Name"], ["variationName", "Variation"],
    ["type", "Type"], ["status", "Status"], ["batchRef", "Batch Ref"],
    ["costPriceBDT", "Cost Price (BDT)"], ["credentialOrPayload", "Credential / Key"],
    ["assignedOrder", "Assigned Order"], ["customerEmail", "Customer Email"],
    ["deliveredAt", "Delivered At"], ["createdAt", "Created At"],
  ] as const satisfies readonly (readonly [keyof StockRow, string])[];
  const csvCell = (value: string | number) => {
    const text = String(value);
    const safe = /^[\t\r\n]|^\s*[=+\-@]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const csv = [columns.map(([, title]) => title).join(","),
    ...rows.map((row) => columns.map(([key]) => csvCell(row[key])).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "digital-vault-export.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ApprovalDecision({ id, downloadsStock }: { id: string; downloadsStock: boolean }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const [error, setError] = useState("");

  async function decide(decision: "approve" | "reject") {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, decision, reason }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Unable to save decision.");
      setFinished(true);
      if (downloadsStock && decision === "approve") downloadStock(data.items);
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save decision.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 pt-1">
      <label className="block text-xs font-bold uppercase tracking-wide text-slate-500">
        Decision Reason
        <input
          className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#FC5C03] focus:ring-2 focus:ring-[#FC5C03]/15"
          placeholder="Document why you are approving or rejecting..."
          value={reason}
          maxLength={500}
          onChange={(event) => setReason(event.target.value)}
          disabled={busy || finished}
        />
      </label>
      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          className="rounded-xl bg-[#FC5C03] hover:bg-[#EC4001] px-4 py-2 text-xs font-bold text-white shadow-xs transition disabled:opacity-50"
          disabled={busy || finished || !reason.trim()}
          onClick={() => void decide("approve")}
        >
          {downloadsStock ? "Approve & Download CSV" : "Approve Request"}
        </button>
        <button
          type="button"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
          disabled={busy || finished || !reason.trim()}
          onClick={() => void decide("reject")}
        >
          Reject
        </button>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}
      {finished && !error && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">Decision saved.</p>}
    </div>
  );
}
