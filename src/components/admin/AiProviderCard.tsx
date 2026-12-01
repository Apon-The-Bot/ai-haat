"use client";

import React, { useState } from "react";
import { CheckCircle2, Trash2, Zap, KeyRound } from "@/components/animated-icons/lucide";
import type { AiProviderConfig } from "@/lib/ai/gateway-types";

interface AiProviderCardProps {
  provider: AiProviderConfig;
  onChange: (updated: AiProviderConfig) => void;
  onRemove?: () => void;
}

export function AiProviderCard({ provider, onChange, onRemove }: AiProviderCardProps) {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  async function testConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/admin/ai/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: provider.id,
          name: provider.name,
          baseUrl: provider.baseUrl,
          apiKey: provider.apiKey,
          modelId: provider.modelId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setTestResult({ ok: true, msg: `Connected • ${data.latencyMs}ms` });
      } else {
        setTestResult({ ok: false, msg: data.message || "Connection failed" });
      }
    } catch {
      setTestResult({ ok: false, msg: "Network error" });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FC5C03]/10 text-[#FC5C03]">
            <Zap className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-slate-900">{provider.name}</h3>
              {provider.isCustom && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                  Custom
                </span>
              )}
            </div>
            <p className="font-mono text-[11px] text-slate-400">{provider.id}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {testResult && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                testResult.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {testResult.ok && <CheckCircle2 className="h-3 w-3" />}
              {testResult.msg}
            </span>
          )}
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={provider.enabled}
              onChange={(e) => onChange({ ...provider, enabled: e.target.checked })}
              className="h-4 w-4 rounded accent-[#FC5C03]"
            />
            Enabled
          </label>
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
              title="Remove custom provider"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Base URL</span>
          <input
            type="url"
            value={provider.baseUrl}
            onChange={(e) => onChange({ ...provider, baseUrl: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#FC5C03] focus:bg-white"
          />
        </label>

        <label className="block">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Model ID</span>
          <input
            type="text"
            value={provider.modelId}
            onChange={(e) => onChange({ ...provider, modelId: e.target.value })}
            placeholder="e.g. llama-3.1-8b-instant"
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#FC5C03] focus:bg-white"
          />
        </label>

        <label className="block">
          <span className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span className="inline-flex items-center gap-1">
              <KeyRound className="h-3 w-3" /> API Key
            </span>
            {provider.hasKey && <span className="text-emerald-600">Saved</span>}
          </span>
          <input
            type="password"
            value={provider.apiKey ?? ""}
            onChange={(e) => onChange({ ...provider, apiKey: e.target.value })}
            placeholder={provider.maskedKey || "Paste API key..."}
            autoComplete="new-password"
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 outline-none focus:border-[#FC5C03] focus:bg-white"
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="text-[11px] text-slate-400">
          {provider.hasKey ? `Stored key: ${provider.maskedKey}` : "No key stored yet"}
        </span>
        <button
          type="button"
          disabled={testing}
          onClick={testConnection}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Zap className="h-3.5 w-3.5 text-[#FC5C03]" />
          {testing ? "Testing..." : "Test Connection"}
        </button>
      </div>
    </div>
  );
}
