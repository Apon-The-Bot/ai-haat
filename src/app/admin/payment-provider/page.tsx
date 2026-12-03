"use client";

import React, { useEffect, useState } from "react";

type Provider = { id: string; label: string; selectable: boolean };

export default function PaymentProviderPage() {
  const [active, setActive] = useState<string>("");
  const [providers, setProviders] = useState<Provider[]>([]);
  const [epsEnvEnabled, setEpsEnvEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    fetch("/api/admin/payment-provider")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setActive(data.active);
          setProviders(data.providers);
          setEpsEnvEnabled(data.epsEnvEnabled);
        } else setMessage(data.message || "Failed to load.");
      })
      .catch(() => setMessage("Failed to load payment provider."));
  }, []);

  const switchTo = async (provider: string) => {
    if (provider === active || saving) return;
    if (!window.confirm(`Switch active payment provider to ${provider}? Only one provider stays active.`)) return;
    setSaving(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/payment-provider", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setActive(data.active);
        setMessage(`Active provider is now ${data.active}.`);
      } else {
        setMessage(data.message || data.error || "Switch failed. Re-verify MFA and try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-xl font-bold">Payment provider</h1>
      <p className="text-sm text-slate-600">Only one provider is active at a time. Switching applies to new checkouts.</p>
      <ul className="space-y-2">
        {providers.map((p) => (
          <li key={p.id} className="flex items-center justify-between rounded-xl border p-3">
            <div>
              <div className="font-semibold">{p.label}</div>
              {p.id === "EPS" && !epsEnvEnabled && (
                <div className="text-xs text-amber-700">EPS_PAYMENT_ENABLED is off on the server, so EPS will not run until it is enabled.</div>
              )}
              {!p.selectable && <div className="text-xs text-slate-500">Not available yet.</div>}
            </div>
            <button
              type="button"
              disabled={!p.selectable || saving || p.id === active}
              onClick={() => switchTo(p.id)}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-bold text-white disabled:opacity-40"
            >
              {p.id === active ? "Active" : "Make active"}
            </button>
          </li>
        ))}
      </ul>
      {message && <p role="status" className="text-sm">{message}</p>}
    </main>
  );
}
