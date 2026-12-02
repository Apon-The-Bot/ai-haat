"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/context/ToastContext";
import GrowthSettingsCard from "@/components/admin/GrowthSettingsCard";

type Tab = "expiring_3d" | "expiring_today" | "expired_7d" | "renewed" | "active";

interface Item {
  id: string;
  status: string;
  customerName: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  productTitle: string;
  variantTitle: string | null;
  expiresAt: string;
  countdown: { label: string; tone: "warn" | "urgent" | "expired" | "ok" };
  reminderPreSentAt: string | null;
  reminderDueSentAt: string | null;
  renewalUrl: string;
  whatsappUrl: string | null;
  gmailUrl: string | null;
}

const TABS: Array<{ key: Tab; label: string }> = [
  { key: "expiring_3d", label: "Expiring in 3 Days" },
  { key: "expiring_today", label: "Expiring Today" },
  { key: "expired_7d", label: "Recently Expired (7d)" },
  { key: "renewed", label: "Renewed" },
  { key: "active", label: "All Active" },
];

const TONE: Record<Item["countdown"]["tone"], string> = {
  urgent: "bg-rose-100 text-rose-800",
  warn: "bg-amber-100 text-amber-800",
  expired: "bg-slate-200 text-slate-700",
  ok: "bg-emerald-100 text-emerald-800",
};

function dhaka(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function AdminRenewalsPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<Tab>("expiring_3d");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ tab, pageSize: "25" });
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/admin/renewals?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.success) {
        setItems(data.items);
        setCounts(data.counts);
      } else {
        showToast(data.error || "তথ্য লোড করা যায়নি", "error");
      }
    } catch {
      showToast("নেটওয়ার্ক সমস্যা", "error");
    } finally {
      setLoading(false);
    }
  }, [tab, search, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const runCheck = async () => {
    setRunning(true);
    try {
      const res = await fetch("/api/cron/renewal-reminders", { method: "POST", cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(`রিনিউয়াল চেক: স্ক্যান ${data.scanned}, প্রি-রিমাইন্ডার ${data.preClaimed}, ডিউ ${data.dueClaimed}, মেয়াদোত্তীর্ণ ${data.expired}, ইমেইল ${data.emailed}`, "success");
        await load();
      } else if (res.status === 409) {
        showToast("রিনিউয়াল চেক ইতিমধ্যে চলছে", "info");
      } else {
        showToast(data.error || "চেক ব্যর্থ হয়েছে", "error");
      }
    } catch {
      showToast("নেটওয়ার্ক সমস্যা", "error");
    } finally {
      setRunning(false);
    }
  };

  const patch = async (id: string, body: Record<string, unknown>, okMessage: string) => {
    const res = await fetch(`/api/admin/renewals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      showToast(okMessage, "success");
      setEditing(null);
      await load();
    } else {
      showToast(data.error || "আপডেট করা যায়নি", "error");
    }
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      showToast("লিংক কপি হয়েছে", "success");
    } catch {
      showToast("কপি করা যায়নি", "error");
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Renewals &amp; Expiring Soon</h1>
          <p className="text-sm text-slate-500">মেয়াদ ও রিনিউয়াল ব্যবস্থাপনা (Asia/Dhaka)</p>
        </div>
        <button type="button" onClick={runCheck} disabled={running} className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {running ? "Running…" : "Run Renewal Check Now"}
        </button>
      </header>

      <section className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${tab === t.key ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}
          >
            {t.label} <span className="opacity-70">({counts[t.key] ?? 0})</span>
          </button>
        ))}
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="নাম, ইমেইল, ফোন বা প্রোডাক্ট"
          className="ml-auto w-full max-w-xs rounded-xl border border-slate-200 px-3 py-2 text-sm"
        />
      </section>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500">
            <tr>
              <th className="px-3 py-2">Customer</th>
              <th className="px-3 py-2">Product</th>
              <th className="px-3 py-2">Expiry (Dhaka)</th>
              <th className="px-3 py-2">Reminders</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-500">{loading ? "লোড হচ্ছে…" : "কোনো রেকর্ড নেই"}</td></tr>
            )}
            {items.map((r) => (
              <tr key={r.id} className="border-t border-slate-100 align-top">
                <td className="px-3 py-2">
                  <p className="font-medium text-slate-900">{r.customerName || "—"}</p>
                  <p className="text-xs text-slate-500">{r.customerPhone || "—"}</p>
                  <p className="text-xs text-slate-500">{r.customerEmail || "—"}</p>
                </td>
                <td className="px-3 py-2 text-slate-700">{r.productTitle}{r.variantTitle ? ` — ${r.variantTitle}` : ""}</td>
                <td className="px-3 py-2">
                  <p className="text-xs text-slate-700">{dhaka(r.expiresAt)}</p>
                  <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[r.countdown.tone]}`}>{r.countdown.label}</span>
                  {editing?.id === r.id && (
                    <div className="mt-2 flex items-center gap-1">
                      <input
                        type="datetime-local"
                        value={editing.value}
                        onChange={(e) => setEditing({ id: r.id, value: e.target.value })}
                        className="rounded border px-2 py-1 text-xs"
                      />
                      <button type="button" onClick={() => patch(r.id, { expiresAt: new Date(editing.value).toISOString() }, "মেয়াদ আপডেট হয়েছে")} className="rounded bg-slate-900 px-2 py-1 text-xs text-white">Save</button>
                      <button type="button" onClick={() => setEditing(null)} className="rounded bg-slate-100 px-2 py-1 text-xs">Cancel</button>
                    </div>
                  )}
                </td>
                <td className="px-3 py-2 text-xs">
                  <span className={`mr-1 rounded-full px-2 py-0.5 ${r.reminderPreSentAt ? "bg-sky-100 text-sky-800" : "bg-slate-100 text-slate-500"}`}>Pre Sent</span>
                  <span className={`rounded-full px-2 py-0.5 ${r.reminderDueSentAt ? "bg-sky-100 text-sky-800" : "bg-slate-100 text-slate-500"}`}>Due Sent</span>
                </td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-1.5">
                    {r.whatsappUrl && <a href={r.whatsappUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-emerald-600 px-2 py-1 text-xs font-semibold text-white">WhatsApp</a>}
                    {r.gmailUrl && <a href={r.gmailUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-semibold text-white">Gmail</a>}
                    <button type="button" onClick={() => copy(r.renewalUrl)} className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">Copy link</button>
                    <button type="button" onClick={() => setEditing({ id: r.id, value: new Date(r.expiresAt).toISOString().slice(0, 16) })} className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">Edit expiry</button>
                    {r.status !== "renewed" && (
                      <button type="button" onClick={() => patch(r.id, { action: "renewed" }, "Renewed হিসেবে চিহ্নিত হয়েছে")} className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">Mark renewed</button>
                    )}
                    {r.status === "active" && (
                      <button type="button" onClick={() => patch(r.id, { action: "cancelled" }, "বাতিল করা হয়েছে")} className="rounded-lg bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700">Cancel</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <GrowthSettingsCard />
    </div>
  );
}
