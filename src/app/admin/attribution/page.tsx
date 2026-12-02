"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/context/ToastContext";

type Period = "today" | "7d" | "30d" | "all";

interface Line {
  source: string;
  campaign: string;
  totalOrders: number;
  paidOrders: number;
  paidRevenueBdt: number;
  avgOrderValueBdt: number;
}

const PERIODS: Array<{ key: Period; label: string }> = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "all", label: "All Time" },
];

const bdt = (n: number) => `৳ ${Math.round(n).toLocaleString("en-US")}`;

/** Traffic attribution report: orders and paid revenue grouped by source and campaign. */
export default function AttributionReportPage() {
  const { showToast } = useToast();
  const [period, setPeriod] = useState<Period>("30d");
  const [lines, setLines] = useState<Line[]>([]);
  const [totals, setTotals] = useState<{ totalOrders: number; paidOrders: number; paidRevenueBdt: number; avgOrderValueBdt: number } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/analytics/attribution?period=${period}`, { cache: "no-store" })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (ok && d.success) {
          setLines(d.lines);
          setTotals(d.totals);
        } else {
          showToast(d.error || "রিপোর্ট লোড করা যায়নি", "error");
        }
      })
      .catch(() => showToast("নেটওয়ার্ক সমস্যা", "error"))
      .finally(() => setLoading(false));
  }, [period, showToast]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Traffic Attribution</h1>
          <p className="text-sm text-slate-500">কোন সোর্স ও ক্যাম্পেইন থেকে অর্ডার আসছে (শুধু পেইড রেভিনিউ গণনা করা হয়েছে)</p>
        </div>
        <div className="flex gap-2">
          {PERIODS.map((p) => (
            <button key={p.key} type="button" onClick={() => setPeriod(p.key)} className={`rounded-full px-3 py-1 text-xs font-semibold ${period === p.key ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}>
              {p.label}
            </button>
          ))}
        </div>
      </header>

      {totals && (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label="Total orders" value={totals.totalOrders} />
          <Kpi label="Paid orders" value={totals.paidOrders} />
          <Kpi label="Paid revenue" value={bdt(totals.paidRevenueBdt)} />
          <Kpi label="Avg order value" value={bdt(totals.avgOrderValueBdt)} />
        </section>
      )}

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500">
            <tr>
              <th className="px-3 py-2">Source</th>
              <th className="px-3 py-2">Campaign</th>
              <th className="px-3 py-2 text-right">Orders</th>
              <th className="px-3 py-2 text-right">Paid</th>
              <th className="px-3 py-2 text-right">Paid revenue</th>
              <th className="px-3 py-2 text-right">AOV</th>
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-500">{loading ? "লোড হচ্ছে…" : "এই সময়ের মধ্যে অর্ডার নেই"}</td></tr>
            )}
            {lines.map((l) => (
              <tr key={`${l.source}|${l.campaign}`} className="border-t border-slate-100">
                <td className="px-3 py-2 font-medium text-slate-900">{l.source}</td>
                <td className="px-3 py-2 text-slate-700">{l.campaign}</td>
                <td className="px-3 py-2 text-right">{l.totalOrders}</td>
                <td className="px-3 py-2 text-right">{l.paidOrders}</td>
                <td className="px-3 py-2 text-right font-semibold">{bdt(l.paidRevenueBdt)}</td>
                <td className="px-3 py-2 text-right">{bdt(l.avgOrderValueBdt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
