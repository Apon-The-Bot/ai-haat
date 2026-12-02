"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { buildFollowUpMessage, buildFollowUpSubject } from "@/lib/growth/abandoned-checkout-email";
import { buildWhatsAppUrl, buildGmailComposeUrl } from "@/lib/growth/subscription-core";

type Status = "all" | "active" | "reminded" | "recovered" | "expired" | "opted_out";

interface Row {
  id: string;
  status: string;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  totalBdt: number;
  itemCount: number;
  lineCount: number;
  convertedOrderId: string | null;
  reminderCount: number;
  updatedAt: string;
  recoveryUrl: string;
}

interface Summary {
  totalAbandoned: number;
  activeCount: number;
  remindedCount: number;
  recoveredCount: number;
  recoveryRatePercent: number;
  recoveredRevenueBdt: number;
}

const FILTERS: Status[] = ["all", "active", "reminded", "recovered", "expired", "opted_out"];
const STATUS_LABEL: Record<string, string> = {
  active: "Active", reminded: "Reminded", recovered: "Recovered", expired: "Expired", opted_out: "Opted out",
};
const STATUS_TONE: Record<string, string> = {
  active: "bg-amber-100 text-amber-800", reminded: "bg-sky-100 text-sky-800", recovered: "bg-emerald-100 text-emerald-800",
  expired: "bg-slate-200 text-slate-700", opted_out: "bg-rose-100 text-rose-800",
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "এইমাত্র";
  if (mins < 60) return `${mins} মিনিট আগে`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ঘণ্টা আগে`;
  return `${Math.floor(hrs / 24)} দিন আগে`;
}

function waPhone(phone: string | null): string | null {
  return phone && /^8801[3-9]\d{8}$/.test(phone) ? phone : null;
}

export default function AbandonedCheckoutsPage() {
  const [status, setStatus] = useState<Status>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status, page: String(page), pageSize: "20" });
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/admin/abandoned-checkouts?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.success) {
        setRows(data.items);
        setSummary(data.summary);
        setTotalPages(data.totalPages);
      } else {
        setToast(data.error || "তথ্য লোড করা যায়নি");
      }
    } catch {
      setToast("নেটওয়ার্ক সমস্যা");
    } finally {
      setLoading(false);
    }
  }, [status, search, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const runCheck = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cron/abandoned-checkouts", { method: "POST", cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.success) {
        setToast(`রিমাইন্ডার: পাঠানো ${data.emailed}, ওয়েবহুক ${data.webhookSent}, অটো-রিকভার ${data.autoRecovered}, অপ্ট-আউট ${data.optedOut}`);
        await load();
      } else {
        setToast(data.error || "রান ব্যর্থ হয়েছে");
      }
    } catch {
      setToast("নেটওয়ার্ক সমস্যা");
    } finally {
      setLoading(false);
    }
  };

  const dismiss = async (id: string) => {
    const res = await fetch(`/api/admin/abandoned-checkouts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dismiss" }),
    });
    setToast(res.ok ? "ডিসমিস করা হয়েছে" : "ডিসমিস করা যায়নি");
    if (res.ok) await load();
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setToast("লিংক কপি হয়েছে");
    } catch {
      setToast("কপি করা যায়নি");
    }
  };

  const kpis = useMemo(
    () => [
      { label: "Abandoned", value: summary?.totalAbandoned ?? 0 },
      { label: "Recovered", value: summary?.recoveredCount ?? 0 },
      { label: "Recovery rate", value: `${summary?.recoveryRatePercent ?? 0}%` },
      { label: "Recovered revenue", value: `৳ ${Math.round(summary?.recoveredRevenueBdt ?? 0).toLocaleString("en-US")}` },
    ],
    [summary]
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Abandoned Checkouts</h1>
          <p className="text-sm text-slate-500">অসম্পূর্ণ চেকআউট ও রিকভারি লিংক ব্যবস্থাপনা (Asia/Dhaka)</p>
        </div>
        <button
          type="button"
          onClick={runCheck}
          disabled={loading}
          className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          Run Recovery Check Now
        </button>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-xs text-slate-500">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{k.value}</p>
          </div>
        ))}
      </section>

      <section className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => { setStatus(f); setPage(1); }}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${status === f ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}
          >
            {f === "all" ? "All" : STATUS_LABEL[f]}
          </button>
        ))}
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="নাম, ইমেইল বা ফোন"
          className="ml-auto w-full max-w-xs rounded-xl border border-slate-200 px-3 py-2 text-sm"
        />
      </section>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500">
            <tr>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Customer</th>
              <th className="px-3 py-2">Cart</th>
              <th className="px-3 py-2">Total</th>
              <th className="px-3 py-2">Updated</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-500">{loading ? "লোড হচ্ছে…" : "কোনো রেকর্ড নেই"}</td></tr>
            )}
            {rows.map((r) => {
              const wa = waPhone(r.customerPhone);
              const message = buildFollowUpMessage(r.customerName, r.recoveryUrl);
              return (
                <tr key={r.id} className="border-t border-slate-100 align-top">
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_TONE[r.status] || ""}`}>
                      {STATUS_LABEL[r.status] || r.status}
                    </span>
                    {r.convertedOrderId && <p className="mt-1 text-[11px] text-emerald-700">অর্ডার লিংক আছে</p>}
                  </td>
                  <td className="px-3 py-2">
                    <p className="font-medium text-slate-900">{r.customerName || "—"}</p>
                    <p className="text-xs text-slate-500">{r.customerPhone || "—"}</p>
                    <p className="text-xs text-slate-500">{r.customerEmail || "—"}</p>
                  </td>
                  <td className="px-3 py-2 text-xs text-slate-600">{r.lineCount} টি প্রোডাক্ট · {r.itemCount} টি</td>
                  <td className="px-3 py-2 font-semibold">৳ {Math.round(r.totalBdt).toLocaleString("en-US")}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">{timeAgo(r.updatedAt)}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1.5">
                      {wa && (
                        <a href={buildWhatsAppUrl(wa, message)} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-emerald-600 px-2 py-1 text-xs font-semibold text-white">WhatsApp</a>
                      )}
                      {r.customerEmail && (
                        <a href={buildGmailComposeUrl(r.customerEmail, buildFollowUpSubject(), message)} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-semibold text-white">Gmail</a>
                      )}
                      <button type="button" onClick={() => copyLink(r.recoveryUrl)} className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">Copy link</button>
                      {(r.status === "active" || r.status === "reminded") && (
                        <button type="button" onClick={() => dismiss(r.id)} className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">Dismiss</button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <nav className="flex items-center justify-end gap-2 text-sm">
        <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border px-3 py-1 disabled:opacity-40">আগের</button>
        <span className="text-slate-500">{page} / {totalPages}</span>
        <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border px-3 py-1 disabled:opacity-40">পরের</button>
      </nav>

      {toast && (
        <div role="status" className="fixed bottom-4 right-4 max-w-sm rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">{toast}</div>
      )}
    </div>
  );
}
