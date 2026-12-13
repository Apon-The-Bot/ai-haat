"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, RefreshCw, ShieldAlert, ShieldCheck, Users } from "@/components/animated-icons/lucide";

type Overview = { summary: { admins: number; mfaAdmins: number; mfaCoveragePercent: number; activeSessions: number; failedEvents24h: number }; securityEvents: Array<{ id: string; event: string; success: boolean; ipAddress?: string | null; createdAt: string; user?: { email: string } | null }>; adminAudit: Array<{ id: string; actorEmail?: string | null; action: string; targetType: string; targetId?: string | null; createdAt: string }> };
type Metric = { label: string; value: string | number; icon: typeof Users; tone: string };

function formatTime(value: string) { return new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" }); }

export default function AdminSecurityPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try { const response = await fetch("/api/admin/security/overview", { cache: "no-store" }); const body = await response.json(); if (!response.ok) throw new Error(body.error || "Security overview unavailable"); setData(body); setError(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Security overview unavailable"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const metrics: Metric[] = data ? [
    { label: "Admin accounts", value: data.summary.admins, icon: Users, tone: "text-indigo-600 bg-indigo-50" },
    { label: "MFA enabled", value: data.summary.mfaAdmins, icon: ShieldCheck, tone: "text-emerald-600 bg-emerald-50" },
    { label: "MFA coverage", value: `${data.summary.mfaCoveragePercent}%`, icon: ShieldCheck, tone: "text-violet-600 bg-violet-50" },
    { label: "Active sessions", value: data.summary.activeSessions, icon: Activity, tone: "text-sky-600 bg-sky-50" },
    { label: "Failed events / 24h", value: data.summary.failedEvents24h, icon: ShieldAlert, tone: "text-rose-600 bg-rose-50" },
  ] : [];

  return <div className="space-y-6 pb-16">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-[#FC5C03]">Security Operations</p><h1 className="text-2xl font-black text-slate-900">Admin Security Dashboard</h1><p className="mt-1 text-sm text-slate-500">MFA coverage, active sessions and recent security activity.</p></div><button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-60"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</button></header>
    {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700">{error}</div>}
    {data && <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{metrics.map(({ label, value, icon: Icon, tone }) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}><Icon className="h-5 w-5" /></div><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 text-3xl font-black text-slate-900">{value}</p></div>)}</div>
      <div className="flex flex-wrap gap-2"><Link href="/admin/audit-logs" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white">Open audit logs</Link><Link href="/admin/activity" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700">Open activity timeline</Link><Link href="/admin/mfa-setup" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700">Manage MFA</Link></div>
      <div className="grid gap-6 xl:grid-cols-2"><section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-4 text-sm font-black text-slate-900">Security events · last 24 hours</h2><div className="space-y-3">{data.securityEvents.length ? data.securityEvents.map((event) => <div key={event.id} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 text-sm"><div><p className={`font-bold ${event.success ? "text-slate-800" : "text-rose-700"}`}>{event.event}</p><p className="text-xs text-slate-500">{event.user?.email || "Unknown user"} · {event.ipAddress || "IP unavailable"}</p></div><time className="shrink-0 text-xs text-slate-400">{formatTime(event.createdAt)}</time></div>) : <p className="text-sm text-slate-500">No security events recorded.</p>}</div></section><section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-4 text-sm font-black text-slate-900">Recent admin actions</h2><div className="space-y-3">{data.adminAudit.length ? data.adminAudit.map((event) => <div key={event.id} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 text-sm"><div><p className="font-bold text-slate-800">{event.action}</p><p className="text-xs text-slate-500">{event.actorEmail || "Admin"} · {event.targetType} {event.targetId || ""}</p></div><time className="shrink-0 text-xs text-slate-400">{formatTime(event.createdAt)}</time></div>) : <p className="text-sm text-slate-500">No admin actions recorded.</p>}</div></section></div></>}
  </div>;
}
