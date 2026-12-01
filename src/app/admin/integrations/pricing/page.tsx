"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Save, DollarSign, Percent, Plus } from "@/components/animated-icons/lucide";
import { useToast } from "@/context/ToastContext";
import { PROVIDER_ID_LIST, type ProviderPricingSettings } from "@/lib/provider-pricing-shared";
import { SmartRoundingPreviewCard } from "./SmartRoundingPreviewCard";

export default function ProviderPricingSettingsPage() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<ProviderPricingSettings>({
    global: { usdToBdt: 130, markupPercent: 15, markupFixedBdt: 0 },
    overrides: {},
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newOverrideProvider, setNewOverrideProvider] = useState("");

  useEffect(() => {
    fetch("/api/admin/integrations/pricing")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && d.settings) setSettings(d.settings);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/integrations/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setSettings(data.settings);
        showToast("Pricing & markup settings saved.", "success");
      } else {
        showToast(data.message || "Failed to save settings.", "error");
      }
    } catch {
      showToast("Network error while saving settings.", "error");
    } finally {
      setSaving(false);
    }
  }

  function addOverride() {
    if (!newOverrideProvider || settings.overrides[newOverrideProvider]) return;
    setSettings((prev) => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        [newOverrideProvider]: {
          usdToBdt: prev.global.usdToBdt,
          markupPercent: prev.global.markupPercent,
          markupFixedBdt: prev.global.markupFixedBdt,
        },
      },
    }));
    setNewOverrideProvider("");
  }

  function removeOverride(providerId: string) {
    setSettings((prev) => {
      const next = { ...prev.overrides };
      delete next[providerId];
      return { ...prev, overrides: next };
    });
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/admin/integrations/providers"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition-colors hover:text-[#FC5C03]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Provider Products
            </Link>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900">
              Pricing &amp; Markup Settings
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Configure global USD to BDT exchange rates, markup rules, and per-provider overrides.
              All auto-calculated prices apply the mandatory 9-ending Smart Rounding rule.
            </p>
          </div>
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FC5C03] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#e05202] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-black text-slate-900">Global Default Rules</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Applied to all providers unless a provider-specific override is configured below.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <DollarSign className="h-3.5 w-3.5 text-[#FC5C03]" />
                  USD to BDT Rate (৳)
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={settings.global.usdToBdt}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      global: { ...p.global, usdToBdt: Number(e.target.value) || 0 },
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-[#FC5C03] focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <Percent className="h-3.5 w-3.5 text-[#FC5C03]" />
                  Percentage Markup (%)
                </span>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={settings.global.markupPercent}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      global: { ...p.global, markupPercent: Number(e.target.value) || 0 },
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-[#FC5C03] focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Fixed Markup (৳)
                </span>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={settings.global.markupFixedBdt}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      global: { ...p.global, markupFixedBdt: Number(e.target.value) || 0 },
                    }))
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-[#FC5C03] focus:bg-white"
                />
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-slate-900">Provider-Specific Overrides</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Override exchange rate or markup for individual providers.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={newOverrideProvider}
                  onChange={(e) => setNewOverrideProvider(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#FC5C03]"
                >
                  <option value="">Select provider...</option>
                  {PROVIDER_ID_LIST.filter((p) => !settings.overrides[p]).map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addOverride}
                  disabled={!newOverrideProvider}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </div>

            {Object.keys(settings.overrides).length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                No provider overrides configured. All providers use the global default rule.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {Object.entries(settings.overrides).map(([providerId, rule]) => (
                  <div
                    key={providerId}
                    className="grid items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-5"
                  >
                    <span className="text-xs font-black text-slate-800">{providerId}</span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="USD Rate"
                      value={rule.usdToBdt ?? ""}
                      onChange={(e) =>
                        setSettings((p) => ({
                          ...p,
                          overrides: {
                            ...p.overrides,
                            [providerId]: { ...rule, usdToBdt: Number(e.target.value) || 0 },
                          },
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <input
                      type="number"
                      step="0.1"
                      placeholder="Markup %"
                      value={rule.markupPercent ?? ""}
                      onChange={(e) =>
                        setSettings((p) => ({
                          ...p,
                          overrides: {
                            ...p.overrides,
                            [providerId]: { ...rule, markupPercent: Number(e.target.value) || 0 },
                          },
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <input
                      type="number"
                      step="1"
                      placeholder="Fixed ৳"
                      value={rule.markupFixedBdt ?? ""}
                      onChange={(e) =>
                        setSettings((p) => ({
                          ...p,
                          overrides: {
                            ...p.overrides,
                            [providerId]: { ...rule, markupFixedBdt: Number(e.target.value) || 0 },
                          },
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => removeOverride(providerId)}
                      className="text-xs font-bold text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <SmartRoundingPreviewCard rule={settings.global} />
      </form>
    </section>
  );
}
