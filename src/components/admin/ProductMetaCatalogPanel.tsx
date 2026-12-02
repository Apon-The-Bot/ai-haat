"use client";

import React from "react";

export interface ProductMetaCatalogValue {
  excludeFromMetaFeed: boolean;
  metaTitle: string;
  metaDescription: string;
}

interface ProductMetaCatalogPanelProps {
  value: ProductMetaCatalogValue;
  onChange: (next: ProductMetaCatalogValue) => void;
  defaultTitle?: string;
}

export function ProductMetaCatalogPanel({
  value,
  onChange,
  defaultTitle,
}: ProductMetaCatalogPanelProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-black text-slate-900">
            Meta Commerce Catalog Feed (<code>/feed/meta.xml</code>)
          </h4>
          <p className="text-xs text-slate-500">
            Controls inclusion and optional policy-safe overrides for Meta Advantage+ Catalog Ads.
            Product IDs sync 1:1 with Meta Pixel &amp; Conversions API.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800">
          <input
            type="checkbox"
            checked={!value.excludeFromMetaFeed}
            onChange={(e) =>
              onChange({
                ...value,
                excludeFromMetaFeed: !e.target.checked,
              })
            }
            className="h-4 w-4 rounded border-slate-300 text-[#FC5C03] focus:ring-[#FC5C03]"
          />
          <span>Include in Meta &amp; Google Catalog</span>
        </label>
      </div>

      {value.excludeFromMetaFeed && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          This product is excluded from <code>/feed/meta.xml</code> and <code>/feed/google.xml</code> while remaining unchanged on
          the storefront.
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 pt-1">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-bold text-slate-700">
              Meta Catalog Title Override (optional, max 150 chars)
            </label>
            <span className="text-[11px] text-slate-400">{value.metaTitle.length}/150</span>
          </div>
          <input
            type="text"
            maxLength={150}
            value={value.metaTitle}
            onChange={(e) => onChange({ ...value, metaTitle: e.target.value })}
            placeholder={defaultTitle || "Leave blank to use cleaned product name"}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#FC5C03]"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-bold text-slate-700">
              Meta Catalog Description Override (optional, max 5000 chars)
            </label>
            <span className="text-[11px] text-slate-400">
              {value.metaDescription.length}/5000
            </span>
          </div>
          <textarea
            rows={3}
            maxLength={5000}
            value={value.metaDescription}
            onChange={(e) => onChange({ ...value, metaDescription: e.target.value })}
            placeholder="Leave blank to auto-sanitize storefront short/English description"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#FC5C03]"
          />
        </div>
      </div>
    </div>
  );
}
