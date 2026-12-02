"use client";

import { useState } from "react";
import { Layers } from "lucide-react";

type Operation = "PRODUCT_STATUS" | "PRODUCT_PRICE" | "PRODUCT_CATEGORY" | "COUPON_ACTIVE" | "CUSTOMER_TAG";
type Preview = {
  requested: number;
  matched: number;
  skipped: string[];
  changes: { id: string; name: string; before: unknown; after: unknown }[];
  digest: string;
};

const operationLabels: Record<Operation, string> = {
  PRODUCT_STATUS: "Product status",
  PRODUCT_PRICE: "Product price",
  PRODUCT_CATEGORY: "Product category",
  COUPON_ACTIVE: "Coupon active state",
  CUSTOMER_TAG: "Customer tag",
};

const fieldClass =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#FC5C03] focus:ring-2 focus:ring-[#FC5C03]/15";

export default function BulkOperationsPage() {
  const [operation, setOperation] = useState<Operation>("PRODUCT_STATUS");
  const [ids, setIds] = useState("");
  const [status, setStatus] = useState("ACTIVE");
  const [category, setCategory] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [tag, setTag] = useState("");
  const [tagMode, setTagMode] = useState("ADD");
  const [adjustmentType, setAdjustmentType] = useState("PERCENT");
  const [direction, setDirection] = useState("INCREASE");
  const [value, setValue] = useState("10");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState("");

  const payload = () => ({
    operation,
    ids: ids.split(/[\s,]+/).filter(Boolean),
    status,
    category,
    isActive,
    tag,
    mode: tagMode,
    adjustment: { type: adjustmentType, direction, value: Number(value) },
  });

  async function run(mode: "PREVIEW" | "COMMIT") {
    setMessage("");
    const body = payload();
    const res = await fetch("/api/admin/bulk-operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mode === "PREVIEW" ? { ...body, mode } : { ...body, mode, previewDigest: preview?.digest }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error || "Request failed");
      return;
    }
    if (mode === "PREVIEW") {
      setPreview(data.preview);
      setMessage("Preview ready. Review the changes before committing.");
    } else {
      setPreview(null);
      setMessage(`Completed ${data.affected} change(s).`);
    }
  }

  return (
    <div className="dashboard-page space-y-6 pb-12">
      <header className="dashboard-page-header border-b border-slate-200 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD9C2] bg-[#FFF2E8] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#FC5C03]">
            <Layers className="h-3.5 w-3.5" />
            Batch Tools
          </span>
          <h1 className="dashboard-page-title mt-2">Bulk Operations</h1>
          <p className="dashboard-page-description">Preview catalog, coupon, or customer updates safely first—commit only after reviewing affected records.</p>
        </div>
      </header>

      <section className="dashboard-surface p-5 sm:p-6 space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Operation
            <select
              className={fieldClass}
              value={operation}
              onChange={(e) => {
                setOperation(e.target.value as Operation);
                setPreview(null);
              }}
            >
              {Object.entries(operationLabels).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Record IDs
            <textarea
              className={`${fieldClass} min-h-24 font-mono text-xs`}
              placeholder="One ID per line or comma-separated"
              value={ids}
              onChange={(e) => {
                setIds(e.target.value);
                setPreview(null);
              }}
            />
          </label>
        </div>

        {operation === "PRODUCT_STATUS" && (
          <label className="block max-w-xs text-xs font-bold uppercase tracking-wide text-slate-500">
            New Status
            <select className={fieldClass} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option>ACTIVE</option>
              <option>INACTIVE</option>
              <option>ARCHIVED</option>
              <option>DRAFT</option>
            </select>
          </label>
        )}

        {operation === "PRODUCT_CATEGORY" && (
          <label className="block max-w-md text-xs font-bold uppercase tracking-wide text-slate-500">
            New Category
            <input className={fieldClass} value={category} onChange={(e) => setCategory(e.target.value)} />
          </label>
        )}

        {operation === "PRODUCT_PRICE" && (
          <div className="grid gap-3 md:grid-cols-3">
            <select className={fieldClass} value={adjustmentType} onChange={(e) => setAdjustmentType(e.target.value)}>
              <option>PERCENT</option>
              <option>FIXED</option>
            </select>
            <select className={fieldClass} value={direction} onChange={(e) => setDirection(e.target.value)}>
              <option>INCREASE</option>
              <option>DECREASE</option>
            </select>
            <input className={fieldClass} type="number" min="0" value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
        )}

        {operation === "COUPON_ACTIVE" && (
          <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-700 pt-1">
            <input type="checkbox" className="h-4 w-4 accent-[#FC5C03]" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Set selected coupons active
          </label>
        )}

        {operation === "CUSTOMER_TAG" && (
          <div className="grid gap-3 md:grid-cols-2 max-w-lg">
            <select className={fieldClass} value={tagMode} onChange={(e) => setTagMode(e.target.value)}>
              <option>ADD</option>
              <option>REMOVE</option>
            </select>
            <input className={fieldClass} placeholder="VIP" value={tag} onChange={(e) => setTag(e.target.value)} />
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            className="rounded-xl bg-[#FC5C03] hover:bg-[#EC4001] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition cursor-pointer"
            onClick={() => void run("PREVIEW")}
          >
            Preview / Dry-run
          </button>
          <button
            type="button"
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-slate-700 transition hover:border-[#FC5C03] hover:text-[#FC5C03] disabled:opacity-40 cursor-pointer"
            disabled={!preview}
            onClick={() => void run("COMMIT")}
          >
            Commit Reviewed Changes
          </button>
        </div>

        {message && (
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">{message}</p>
        )}
      </section>

      {preview && (
        <section className="dashboard-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-black text-slate-900">Preview Result</h2>
            <span className="rounded-full bg-[#FFF2E8] px-3 py-1 text-xs font-bold text-[#FC5C03]">
              Matched {preview.matched} / {preview.requested}
            </span>
          </div>
          {preview.skipped.length > 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800">
              Skipped IDs: {preview.skipped.join(", ")}
            </p>
          )}
          <div className="dashboard-table-wrap">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="px-4 py-3">Record</th>
                  <th className="px-4 py-3">Before</th>
                  <th className="px-4 py-3">After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.changes.map((row) => (
                  <tr key={row.id} className="hover:bg-orange-50/30">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.name}
                      <div className="font-mono text-xs font-normal text-slate-500">{row.id}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{String(row.before)}</td>
                    <td className="px-4 py-3 font-semibold text-[#FC5C03]">{String(row.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.matched > preview.changes.length && (
            <p className="text-xs text-slate-500">Only the first 20 matched records are displayed in preview.</p>
          )}
        </section>
      )}
    </div>
  );
}
