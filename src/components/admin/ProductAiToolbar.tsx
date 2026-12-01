"use client";

import React, { useState } from "react";
import { Sparkles, RefreshCw } from "@/components/animated-icons/lucide";
import type { AiAssistAction, ProductContextPayload } from "@/lib/ai/product-prompts";

export function AiQuickButton({
  label,
  action,
  context,
  onSuccess,
  className = "",
}: {
  label: string;
  action: AiAssistAction;
  context: ProductContextPayload;
  onSuccess: (res: { text?: string; data?: unknown }) => void;
  className?: string;
}) {
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, context }),
      });
      const data = (await res.json()) as { ok?: boolean; text?: string; data?: unknown };
      if (res.ok && data.ok) {
        onSuccess(data);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      disabled={loading}
      onClick={run}
      className={`inline-flex items-center gap-1 rounded-lg border border-[#FC5C03]/30 bg-[#FC5C03]/10 px-2.5 py-1 text-[11px] font-bold text-[#FC5C03] transition-colors hover:bg-[#FC5C03] hover:text-white disabled:opacity-50 ${className}`}
    >
      <Sparkles className="h-3 w-3" />
      {loading ? "Working..." : label}
    </button>
  );
}

export function AiLangSyncBar({
  context,
  bangla,
  english,
  autoSyncOnPolish,
  onToggleAutoSync,
  onUpdateBangla,
  onUpdateEnglish,
}: {
  context: ProductContextPayload;
  bangla: string;
  english: string;
  autoSyncOnPolish: boolean;
  onToggleAutoSync: (next: boolean) => void;
  onUpdateBangla: (v: string) => void;
  onUpdateEnglish: (v: string) => void;
}) {
  const [syncing, setSyncing] = useState<"bn_to_en" | "en_to_bn" | null>(null);

  async function sync(direction: "bn_to_en" | "en_to_bn") {
    const source = direction === "bn_to_en" ? bangla : english;
    if (!source.trim()) return;
    setSyncing(direction);
    try {
      const res = await fetch("/api/admin/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sync_lang",
          context: { ...context, direction, currentText: source },
        }),
      });
      const data = (await res.json()) as { ok?: boolean; text?: string };
      if (res.ok && data.ok && data.text) {
        if (direction === "bn_to_en") onUpdateEnglish(data.text);
        else onUpdateBangla(data.text);
      }
    } finally {
      setSyncing(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Bilingual AI Sync
        </span>
        <button
          type="button"
          disabled={syncing !== null || !bangla.trim()}
          onClick={() => sync("bn_to_en")}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-[#FC5C03] hover:text-[#FC5C03] disabled:opacity-40"
        >
          <RefreshCw className={`h-3 w-3 ${syncing === "bn_to_en" ? "animate-spin" : ""}`} />
          Sync Bangla → English
        </button>
        <button
          type="button"
          disabled={syncing !== null || !english.trim()}
          onClick={() => sync("en_to_bn")}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-[#FC5C03] hover:text-[#FC5C03] disabled:opacity-40"
        >
          <RefreshCw className={`h-3 w-3 ${syncing === "en_to_bn" ? "animate-spin" : ""}`} />
          Sync English → Bangla
        </button>
      </div>
      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-slate-600">
        <input
          type="checkbox"
          checked={autoSyncOnPolish}
          onChange={(e) => onToggleAutoSync(e.target.checked)}
          className="h-3.5 w-3.5 rounded accent-[#FC5C03]"
        />
        Auto-sync on Polish
      </label>
    </div>
  );
}
