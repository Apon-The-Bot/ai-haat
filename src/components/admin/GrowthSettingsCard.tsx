"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/context/ToastContext";

interface GrowthSettingsView {
  abandonedEmailsEnabled: boolean;
  abandonedDelayMins: number;
  renewalEmailsEnabled: boolean;
  renewalLeadDays: number;
  renewalCouponCode: string | null;
  growthWebhookUrl: string | null;
  growthWebhookSecretMasked: string | null;
  hasWebhookSecret: boolean;
}

/**
 * Unified Growth Settings. Lives on this page so renewal and abandonment controls sit together.
 * The webhook secret is never shown; leaving the field blank keeps the stored secret.
 */
export default function GrowthSettingsCard() {
  const { showToast } = useToast();
  const [s, setS] = useState<GrowthSettingsView | null>(null);
  const [secret, setSecret] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/growth-settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => d.success && setS(d.settings))
      .catch(() => showToast("Growth settings লোড করা যায়নি", "error"));
  }, [showToast]);

  const save = async () => {
    if (!s) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/growth-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...s, growthWebhookSecret: secret }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setS(data.settings);
        setSecret("");
        showToast("Growth settings সংরক্ষিত হয়েছে", "success");
      } else {
        showToast((data.errors || [data.error]).filter(Boolean).join(", ") || "সংরক্ষণ করা যায়নি", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  if (!s) return null;
  const toggle = (k: "abandonedEmailsEnabled" | "renewalEmailsEnabled") => setS({ ...s, [k]: !s[k] });

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      <h2 className="mb-4 text-sm font-bold text-slate-800">Unified Growth Engine Settings</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="flex items-center justify-between text-sm">Abandoned checkout emails
          <input type="checkbox" checked={s.abandonedEmailsEnabled} onChange={() => toggle("abandonedEmailsEnabled")} />
        </label>
        <label className="flex items-center justify-between text-sm">Subscription renewal emails
          <input type="checkbox" checked={s.renewalEmailsEnabled} onChange={() => toggle("renewalEmailsEnabled")} />
        </label>
        <label className="text-sm">Abandonment delay (minutes, 5–1440)
          <input type="number" min={5} max={1440} value={s.abandonedDelayMins} onChange={(e) => setS({ ...s, abandonedDelayMins: Number(e.target.value) })} className="mt-1 w-full rounded-lg border px-3 py-2" />
        </label>
        <label className="text-sm">Pre-expiry lead time (days, 1–30)
          <input type="number" min={1} max={30} value={s.renewalLeadDays} onChange={(e) => setS({ ...s, renewalLeadDays: Number(e.target.value) })} className="mt-1 w-full rounded-lg border px-3 py-2" />
        </label>
        <label className="text-sm">Renewal coupon code (optional)
          <input value={s.renewalCouponCode ?? ""} onChange={(e) => setS({ ...s, renewalCouponCode: e.target.value.toUpperCase() || null })} className="mt-1 w-full rounded-lg border px-3 py-2" />
        </label>
        <label className="text-sm">Automation webhook URL (https)
          <input value={s.growthWebhookUrl ?? ""} onChange={(e) => setS({ ...s, growthWebhookUrl: e.target.value || null })} className="mt-1 w-full rounded-lg border px-3 py-2" />
        </label>
        <label className="text-sm md:col-span-2">Webhook secret {s.hasWebhookSecret ? `(saved: ${s.growthWebhookSecretMasked})` : "(not set)"}
          <input type="password" autoComplete="new-password" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Leave blank to keep the saved secret" className="mt-1 w-full rounded-lg border px-3 py-2" />
        </label>
      </div>
      <div className="mt-4 flex justify-end">
        <button type="button" onClick={save} disabled={saving} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? "Saving…" : "Save growth settings"}
        </button>
      </div>
    </section>
  );
}
