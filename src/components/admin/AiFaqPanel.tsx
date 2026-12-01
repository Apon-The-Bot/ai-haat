"use client";

import React, { useState } from "react";
import { Plus, Sparkles, Trash2 } from "@/components/animated-icons/lucide";
import type { ProductContextPayload } from "@/lib/ai/product-prompts";

export interface ProductFaqItem {
  question: string;
  answer: string;
}

interface AiFaqPanelProps {
  faqs: ProductFaqItem[];
  onChange: (faqs: ProductFaqItem[]) => void;
  context: ProductContextPayload;
}

export function AiFaqPanel({ faqs, onChange, context }: AiFaqPanelProps) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generateFaqs() {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "faqs", context }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        data?: ProductFaqItem[];
        message?: string;
      };
      if (!res.ok || !data.ok || !Array.isArray(data.data)) {
        setError(data.message || "Failed to generate FAQs.");
        return;
      }
      onChange(data.data);
    } catch {
      setError("Network error while generating FAQs.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-black text-slate-900">
            Product FAQs (AEO &amp; AI Search Visibility)
          </h4>
          <p className="text-xs text-slate-500">
            Outputs structured <code>FAQPage</code> JSON-LD Schema for Featured Snippets, ChatGPT, Gemini &amp; Perplexity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={generating}
            onClick={generateFaqs}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FC5C03] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#e05202] disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {generating ? "Generating..." : "✨ Generate AEO FAQs"}
          </button>
          <button
            type="button"
            onClick={() => onChange([...faqs, { question: "", answer: "" }])}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add FAQ
          </button>
        </div>
      </div>

      {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

      {faqs.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 bg-white p-3 text-center text-xs text-slate-400">
          No custom AEO FAQs yet. Click &ldquo;✨ Generate AEO FAQs&rdquo; to create 4 direct-answer Q&amp;As.
        </p>
      ) : (
        <div className="space-y-2.5">
          {faqs.map((faq, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={faq.question}
                  onChange={(e) => {
                    const next = [...faqs];
                    next[idx] = { ...faq, question: e.target.value };
                    onChange(next);
                  }}
                  placeholder="Question..."
                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => onChange(faqs.filter((_, i) => i !== idx))}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                value={faq.answer}
                onChange={(e) => {
                  const next = [...faqs];
                  next[idx] = { ...faq, answer: e.target.value };
                  onChange(next);
                }}
                placeholder="Concise 40-60 word answer..."
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
