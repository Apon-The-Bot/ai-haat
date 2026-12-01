"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Save, Plus, Sparkles, ArrowLeft } from "@/components/animated-icons/lucide";
import { useToast } from "@/context/ToastContext";
import { AiProviderCard } from "@/components/admin/AiProviderCard";
import {
  DEFAULT_AI_GATEWAY_SETTINGS,
  type AiGatewaySettings,
  type AiProviderConfig,
} from "@/lib/ai/gateway-types";

export default function AdminAiGatewaySettingsPage() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<AiGatewaySettings>(DEFAULT_AI_GATEWAY_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [customName, setCustomName] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [customKey, setCustomKey] = useState("");
  const [customModel, setCustomModel] = useState("");

  useEffect(() => {
    fetch("/api/admin/ai/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && d.settings) setSettings(d.settings);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/ai/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setSettings(data.settings);
        showToast("AI Gateway settings saved securely.", "success");
      } else {
        showToast(data.message || "Failed to save AI settings.", "error");
      }
    } catch {
      showToast("Network error while saving AI settings.", "error");
    } finally {
      setSaving(false);
    }
  }

  function updateProvider(index: number, updated: AiProviderConfig) {
    setSettings((prev) => {
      const next = [...prev.providers];
      next[index] = updated;
      return { ...prev, providers: next };
    });
  }

  function addCustomProvider(e: React.FormEvent) {
    e.preventDefault();
    if (!customName.trim() || !customUrl.trim() || !customModel.trim()) {
      showToast("Custom Name, Base URL, and Model ID are required.", "error");
      return;
    }
    const id = `custom-${customName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString(36)}`;
    const newProvider: AiProviderConfig = {
      id,
      name: customName.trim(),
      isCustom: true,
      enabled: true,
      baseUrl: customUrl.trim(),
      modelId: customModel.trim(),
      apiKey: customKey.trim(),
    };
    setSettings((prev) => ({ ...prev, providers: [...prev.providers, newProvider] }));
    setCustomName("");
    setCustomUrl("");
    setCustomKey("");
    setCustomModel("");
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/admin/products/new"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#FC5C03]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Product Editor
            </Link>
            <div className="mt-2 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FC5C03]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#FC5C03]">
                <Sparkles className="h-3.5 w-3.5" />
                AI Gateway &amp; SEO/AEO/GEO
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900">
              AI API Gateway &amp; Writing Settings
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Configure encrypted API keys, Primary &amp; Fallback routing, and the master brand tone for Product Editor AI tools.
            </p>
          </div>
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FC5C03] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#e05202] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Gateway Settings"}
          </button>
        </div>
      </div>

      {/* Routing & Auto-Fallback */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-black text-slate-900">Routing &amp; Auto-Fallback Engine</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            If the Primary Gateway fails, times out, or hits rate limits (429/5xx), requests silently retry on the Fallback Gateway.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Primary Default Gateway</span>
              <select
                value={settings.primary.providerId}
                onChange={(e) => {
                  const p = settings.providers.find((x) => x.id === e.target.value);
                  setSettings((prev) => ({
                    ...prev,
                    primary: { providerId: e.target.value, modelId: p?.modelId },
                  }));
                }}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#FC5C03]"
              >
                {settings.providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.modelId})
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Fallback Gateway</span>
              <select
                value={settings.fallback.providerId}
                onChange={(e) => {
                  const p = settings.providers.find((x) => x.id === e.target.value);
                  setSettings((prev) => ({
                    ...prev,
                    fallback: { providerId: e.target.value, modelId: p?.modelId },
                  }));
                }}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-[#FC5C03]"
              >
                {settings.providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.modelId})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Add Custom OpenAI-Compatible Provider */}
        <form onSubmit={addCustomProvider} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-black text-slate-900">Add Custom OpenAI-Compatible Provider</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Connect DeepSeek, Together AI, Mistral, Fireworks, or self-hosted endpoints.
          </p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Provider Name (e.g. DeepSeek)"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#FC5C03]"
            />
            <input
              type="url"
              placeholder="Base URL (https://api.example.com/v1)"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#FC5C03]"
            />
            <input
              type="text"
              placeholder="Model ID (e.g. deepseek-chat)"
              value={customModel}
              onChange={(e) => setCustomModel(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#FC5C03]"
            />
            <input
              type="password"
              placeholder="API Key"
              value={customKey}
              onChange={(e) => setCustomKey(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#FC5C03]"
            />
          </div>
          <button
            type="submit"
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Provider Card
          </button>
        </form>
      </div>

      {/* Provider Cards */}
      <div className="grid gap-4 lg:grid-cols-2">
        {settings.providers.map((provider, idx) => (
          <AiProviderCard
            key={provider.id}
            provider={provider}
            onChange={(updated) => updateProvider(idx, updated)}
            onRemove={
              provider.isCustom
                ? () =>
                    setSettings((prev) => ({
                      ...prev,
                      providers: prev.providers.filter((p) => p.id !== provider.id),
                    }))
                : undefined
            }
          />
        ))}
      </div>

      {/* Brand Tone & Master System Prompt */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-black text-slate-900">Brand Tone &amp; Master System Prompt</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Guides every AI ghost-text completion, polish/rewrite, translation, and SEO/AEO/GEO generation across the Admin Portal.
        </p>
        <textarea
          rows={8}
          value={settings.systemPrompt}
          onChange={(e) => setSettings((prev) => ({ ...prev, systemPrompt: e.target.value }))}
          className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-800 outline-none focus:border-[#FC5C03] focus:bg-white"
        />
      </div>
    </section>
  );
}
