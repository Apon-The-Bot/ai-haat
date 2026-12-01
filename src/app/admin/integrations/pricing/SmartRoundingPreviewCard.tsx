"use client";

import React, { useState } from "react";
import { Sparkles } from "@/components/animated-icons/lucide";
import { smartRound9, type ProviderPricingRule } from "@/lib/provider-pricing-shared";

export function SmartRoundingPreviewCard({ rule }: { rule: ProviderPricingRule }) {
  const [sampleUsd, setSampleUsd] = useState("13.66");
  const parsedSampleUsd = Number(sampleUsd) || 0;
  const baseBdt = parsedSampleUsd * rule.usdToBdt;
  const rawSelling = baseBdt * (1 + rule.markupPercent / 100) + rule.markupFixedBdt;
  const roundedSelling = smartRound9(rawSelling);

  return (
    <div className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-[#FC5C03]" />
        <h2 className="text-base font-black text-slate-900">Smart Rounding Preview</h2>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Mandatory 9-ending rule: every auto-calculated BDT price ends in <code>9</code> (e.g. 1780 → 1779, 1783 → 1789).
      </p>

      <label className="mt-4 block">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Test Provider Cost (USD)
        </span>
        <input
          type="number"
          step="0.01"
          value={sampleUsd}
          onChange={(e) => setSampleUsd(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-bold text-slate-900 outline-none focus:border-[#FC5C03] focus:bg-white"
        />
      </label>

      <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-4 text-xs">
        <div className="flex justify-between text-slate-600">
          <span>Base Cost (BDT):</span>
          <span className="font-bold text-slate-900">৳{baseBdt.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>After Markup (Raw):</span>
          <span className="font-bold text-slate-900">৳{rawSelling.toFixed(2)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-black text-emerald-700">
          <span>Final Smart Price:</span>
          <span>৳{roundedSelling}</span>
        </div>
      </div>
    </div>
  );
}
