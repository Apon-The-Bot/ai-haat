"use client";

import React, { useState } from "react";
import { Sparkles, Check, RotateCcw } from "@/components/animated-icons/lucide";
import type { PolishMode, ProductContextPayload } from "@/lib/ai/product-prompts";

interface AiPolishControlProps {
  field: string;
  value: string;
  onApply: (nextValue: string) => void;
  context: Omit<ProductContextPayload, "field" | "currentText">;
  onAfterAccept?: (acceptedValue: string) => void;
}

const POLISH_ACTIONS: Array<{ mode: PolishMode; label: string }> = [
  { mode: "seo_aeo_geo", label: "Optimize for SEO, AEO & GEO" },
  { mode: "persuasive", label: "Make Persuasive & Trust-Building" },
  { mode: "expand", label: "Expand from Rough Notes" },
  { mode: "grammar", label: "Fix Grammar & Clean Formatting" },
];

export function AiPolishControl({
  field,
  value,
  onApply,
  context,
  onAfterAccept,
}: AiPolishControlProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [previousValue, setPreviousValue] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runPolish(mode: PolishMode) {
    setOpen(false);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "polish",
          context: { ...context, field, currentText: value, polishMode: mode },
        }),
      });
      const data = (await res.json()) as { ok?: boolean; text?: string; message?: string };
      if (!res.ok || !data.ok || !data.text) {
        setError(data.message || "AI polish failed.");
        return;
      }
      setPreview(data.text);
    } catch {
      setError("Network error while running AI polish.");
    } finally {
      setLoading(false);
    }
  }

  function acceptPreview() {
    if (!preview) return;
    setPreviousValue(value);
    onApply(preview);
    onAfterAccept?.(preview);
    setPreview(null);
  }

  function undoAccept() {
    if (previousValue === null) return;
    onApply(previousValue);
    setPreviousValue(null);
  }

  return (
    <div className="relative inline-flex items-center gap-1.5">
      {previousValue !== null && (
        <button
          type="button"
          onClick={undoAccept}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
        >
          <RotateCcw className="h-3 w-3" />
          Undo
        </button>
      )}
      <button
        type="button"
        disabled={loading}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 rounded-lg border border-[#FC5C03]/30 bg-[#FC5C03]/10 px-2.5 py-1 text-[11px] font-bold text-[#FC5C03] transition-colors hover:bg-[#FC5C03] hover:text-white disabled:opacity-50"
      >
        <Sparkles className="h-3 w-3" />
        {loading ? "Polishing..." : "✨ Polish"}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-40 mt-1 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
          {POLISH_ACTIONS.map((item) => (
            <button
              key={item.mode}
              type="button"
              onClick={() => runPolish(item.mode)}
              className="block w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-orange-50 hover:text-[#FC5C03]"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {error && <span className="text-[11px] font-semibold text-red-600">{error}</span>}

      {preview && (
        <div className="fixed inset-x-4 bottom-20 z-50 mx-auto max-w-2xl rounded-2xl border border-[#FC5C03]/40 bg-white p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <span className="text-xs font-black text-slate-900">
              AI Polish Preview ({field})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-lg px-2.5 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={acceptPreview}
                className="inline-flex items-center gap-1 rounded-lg bg-[#FC5C03] px-3 py-1 text-xs font-bold text-white hover:bg-[#e05202]"
              >
                <Check className="h-3.5 w-3.5" />
                Accept
              </button>
            </div>
          </div>
          <p className="mt-2 max-h-52 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
            {preview}
          </p>
        </div>
      )}
    </div>
  );
}
