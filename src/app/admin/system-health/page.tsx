"use client";

import { useCallback, useEffect, useState } from "react";
import EmailDeliverabilityCard from "@/components/admin/EmailDeliverabilityCard";
import { useToast } from "@/context/ToastContext";

interface HealthDetails {
  nodeVersion: string;
  uptimeSec: number;
  memory: { rssMb: number; heapUsedMb: number; heapTotalMb: number };
  db: { status: "up" | "down"; latencyMs: number | null };
  webhooks: { failedLast24h: number | null; processedLast24h: number | null };
  orders: { paidPendingDeliveryCount: number | null; pendingOver15mCount: number | null };
  smtpConfigured: boolean;
  telegramAlertsConfigured: boolean;
  supplierBot: { status: "up" | "down" | "unconfigured"; latencyMs?: number; checkedAt?: string; cached?: boolean };
  timestamp: string;
}

function Pill({ ok, label }: { ok: boolean | null; label: string }) {
  const tone = ok === null ? "bg-slate-100 text-slate-600" : ok ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{label}</span>;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      <h2 className="mb-3 text-sm font-bold text-slate-800">{title}</h2>
      <div className="space-y-2 text-sm text-slate-700">{children}</div>
    </section>
  );
}

function Attention({ value }: { value: number | null }) {
  const tone = value === null ? "text-slate-400" : value > 0 ? "text-rose-600" : "text-emerald-700";
  return <span className={`text-2xl font-black ${tone}`}>{value ?? "—"}</span>;
}

export default function SystemHealthPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<HealthDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [testing, setTesting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/health/details", { cache: "no-store" });
      const json = await res.json();
      if (res.ok) setData(json as HealthDetails);
      else showToast(json.error || "Health data unavailable", "error");
    } catch {
      showToast("নেটওয়ার্ক সমস্যা", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const sendTestAlert = async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/admin/health/test-alert", { method: "POST", cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.sent) showToast("টেস্ট অ্যালার্ট পাঠানো হয়েছে", "success");
      else if (res.status === 503) showToast("Telegram অ্যালার্ট কনফিগার করা নেই (ALERT_TELEGRAM_BOT_TOKEN / CHAT_ID)", "info");
      else showToast(json.error || "অ্যালার্ট পাঠানো যায়নি", "error");
    } catch {
      showToast("নেটওয়ার্ক সমস্যা", "error");
    } finally {
      setTesting(false);
    }
  };

  const runReconciliation = async () => {
    setReconciling(true);
    try {
      const res = await fetch("/api/cron/reconcile-payments", { method: "POST", cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        showToast(
          `রিকনসিলিয়েশন: স্ক্যান ${json.scanned}, নিশ্চিত ${json.confirmed}, পেন্ডিং ${json.stillPending}, আগেই পেইড ${json.alreadyPaid}, ত্রুটি ${json.errors}`,
          "success"
        );
        await load();
      } else if (res.status === 409) {
        showToast("রিকনসিলিয়েশন ইতিমধ্যে চলছে", "info");
      } else {
        showToast(json.error || "রিকনসিলিয়েশন ব্যর্থ হয়েছে", "error");
      }
    } catch {
      showToast("নেটওয়ার্ক সমস্যা", "error");
    } finally {
      setReconciling(false);
    }
  };

  const uptimeMin = data ? Math.floor(data.uptimeSec / 60) : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">System Health &amp; Alerts</h1>
          <p className="text-sm text-slate-500">
            {data ? `Updated ${new Date(data.timestamp).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka" })} (Asia/Dhaka)` : "লোড হচ্ছে…"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={load} disabled={loading} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-60">
            {loading ? "Refreshing…" : "Refresh"}
          </button>
          <button type="button" onClick={sendTestAlert} disabled={testing} className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
            Send Test Alert
          </button>
          <button type="button" onClick={runReconciliation} disabled={reconciling} className="rounded-xl bg-violet-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {reconciling ? "Running…" : "Run Payment Reconciliation"}
          </button>
        </div>
      </header>

      {!data ? (
        <p className="text-sm text-slate-500">{loading ? "লোড হচ্ছে…" : "তথ্য পাওয়া যায়নি"}</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Card title="Database">
            <Pill ok={data.db.status === "up"} label={data.db.status.toUpperCase()} />
            <p>Latency: {data.db.latencyMs !== null ? `${data.db.latencyMs} ms` : "—"}</p>
          </Card>

          <Card title="Runtime">
            <p>RSS: {data.memory.rssMb} MB</p>
            <p>Heap: {data.memory.heapUsedMb} / {data.memory.heapTotalMb} MB</p>
            <p>Node: {data.nodeVersion}</p>
            <p>Uptime: {uptimeMin} min</p>
          </Card>

          <Card title="Webhooks (last 24h)">
            <p>Processed: <strong>{data.webhooks.processedLast24h ?? "—"}</strong></p>
            <p>Failed: <strong className={data.webhooks.failedLast24h ? "text-rose-600" : ""}>{data.webhooks.failedLast24h ?? "—"}</strong></p>
          </Card>

          <Card title="Attention queue">
            <div className="flex items-center justify-between">
              <span>Paid, awaiting delivery</span>
              <Attention value={data.orders.paidPendingDeliveryCount} />
            </div>
            <div className="flex items-center justify-between">
              <span>Pending payment &gt; 15 min</span>
              <Attention value={data.orders.pendingOver15mCount} />
            </div>
          </Card>

          <Card title="Integrations">
            <div className="flex items-center justify-between"><span>SMTP</span><Pill ok={data.smtpConfigured} label={data.smtpConfigured ? "Configured" : "Missing"} /></div>
            <div className="flex items-center justify-between"><span>Telegram alerts</span><Pill ok={data.telegramAlertsConfigured} label={data.telegramAlertsConfigured ? "Configured" : "Missing"} /></div>
          </Card>

          <Card title="Supplier bot">
            <Pill
              ok={data.supplierBot.status === "up" ? true : data.supplierBot.status === "down" ? false : null}
              label={data.supplierBot.status}
            />
            <p>Latency: {data.supplierBot.latencyMs !== undefined ? `${data.supplierBot.latencyMs} ms` : "—"}</p>
            {data.supplierBot.cached && <p className="text-xs text-slate-500">cached (5 min)</p>}
          </Card>
        </div>
      )}

      <EmailDeliverabilityCard />
    </div>
  );
}
