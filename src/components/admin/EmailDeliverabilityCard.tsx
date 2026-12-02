"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/context/ToastContext";

type Verdict = "pass" | "warn" | "fail" | "missing";

interface Check {
  verdict: Verdict;
  message: string;
  recommended: string | null;
  records: string[];
}

interface DnsStatus {
  domain: string;
  selector: string;
  smtpConfigured: boolean;
  dkimSigningConfigured: boolean;
  spf: Check;
  dkim: Check;
  dmarc: Check;
  checkedAt: string;
  cached: boolean;
}

const PILL: Record<Verdict, string> = {
  pass: "bg-emerald-100 text-emerald-800",
  warn: "bg-amber-100 text-amber-800",
  fail: "bg-rose-100 text-rose-800",
  missing: "bg-slate-200 text-slate-700",
};
const LABEL: Record<Verdict, string> = { pass: "Pass", warn: "Warn", fail: "Fail", missing: "Missing" };

function Row({ name, check }: { name: string; check: Check }) {
  return (
    <div className="space-y-1 border-t border-slate-100 pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-800">{name}</span>
        <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${PILL[check.verdict]}`}>{LABEL[check.verdict]}</span>
      </div>
      <p className="text-xs text-slate-600">{check.message}</p>
      {check.records.length > 0 && (
        <pre className="overflow-x-auto rounded-lg bg-slate-50 p-2 text-[11px] text-slate-700">{check.records.join("\n")}</pre>
      )}
      {(check.verdict === "missing" || check.verdict === "warn" || check.verdict === "fail") && check.recommended && (
        <p className="break-all rounded-lg bg-violet-50 p-2 font-mono text-[11px] text-violet-900">Recommended: {check.recommended}</p>
      )}
    </div>
  );
}

/** SPF, DKIM and DMARC health plus a test-send form. Admin only. */
export default function EmailDeliverabilityCard() {
  const { showToast } = useToast();
  const [selector, setSelector] = useState("default");
  const [status, setStatus] = useState<DnsStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [sending, setSending] = useState(false);

  const check = async (refresh = false) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ selector, refresh: refresh ? "1" : "0" });
      const res = await fetch(`/api/admin/diagnostics/email-dns?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) setStatus(data);
      else showToast(data.error || "DNS তথ্য পাওয়া যায়নি", "error");
    } catch {
      showToast("নেটওয়ার্ক সমস্যা", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void check(false);
    // Initial load only; re-checks are explicit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/admin/diagnostics/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: recipient }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) showToast("টেস্ট ইমেইল পাঠানো হয়েছে", "success");
      else if (res.status === 503) showToast("SMTP কনফিগার করা নেই", "info");
      else showToast(data.error || "পাঠানো যায়নি", "error");
    } catch {
      showToast("নেটওয়ার্ক সমস্যা", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-800">Email Deliverability</h2>
          {status && (
            <p className="text-xs text-slate-500">
              {status.domain} · SMTP {status.smtpConfigured ? "configured" : "missing"} · Native DKIM {status.dkimSigningConfigured ? "on" : "off"}
              {status.cached ? " · cached" : ""}
            </p>
          )}
        </div>
        <div className="flex items-end gap-2">
          <label className="text-xs text-slate-600">DKIM selector
            <input value={selector} onChange={(e) => setSelector(e.target.value)} className="mt-1 block w-40 rounded-lg border px-2 py-1 text-sm" />
          </label>
          <button type="button" onClick={() => check(true)} disabled={loading} className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
            {loading ? "Checking…" : "Re-check DNS"}
          </button>
        </div>
      </div>

      {status && (
        <div>
          <Row name="SPF" check={status.spf} />
          <Row name="DKIM" check={status.dkim} />
          <Row name="DMARC" check={status.dmarc} />
        </div>
      )}

      <form onSubmit={sendTest} className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
        <label className="flex-1 min-w-[220px] text-xs text-slate-600">Send a test email to
          <input type="email" required value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="you@example.com" className="mt-1 block w-full rounded-lg border px-2 py-1.5 text-sm" />
        </label>
        <button type="submit" disabled={sending} className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">
          {sending ? "Sending…" : "Send Test Email"}
        </button>
      </form>
    </section>
  );
}
