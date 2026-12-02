"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, RefreshCw, Store } from "@/components/animated-icons/lucide";

interface CatalogStats {
  itemCount: number;
  productCount: number;
  excludedCount: number;
  draftCount: number;
  skippedInvalidCount: number;
  lastGeneratedAt: string;
  etag: string;
}

export function MetaCatalogFeedCard() {
  const [feedUrl, setFeedUrl] = useState("https://aihaat.shop/feed/meta.xml");
  const [stats, setStats] = useState<CatalogStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [rebuilding, setRebuilding] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/integrations/meta/catalog")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.ok) {
          if (data.feedUrl) setFeedUrl(data.feedUrl);
          if (data.stats) setStats(data.stats);
        } else {
          setError(data.error || "Unable to load Meta Catalog feed metrics.");
        }
      })
      .catch(() => active && setError("Failed to fetch Meta Catalog status."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  async function handleRebuild() {
    setRebuilding(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/integrations/meta/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rebuild" }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Rebuild failed.");
        return;
      }
      if (data.feedUrl) setFeedUrl(data.feedUrl);
      if (data.stats) setStats(data.stats);
    } catch {
      setError("Network error while rebuilding feed cache.");
    } finally {
      setRebuilding(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(feedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#FC5C03]">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-black text-slate-900">
                Meta Commerce Catalog XML Feed
              </h3>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                1:1 Pixel &amp; CAPI Sync
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Connect this RSS 2.0 feed URL in Meta Commerce Manager for Advantage+ Catalog Ads &amp; Dynamic Retargeting.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRebuild}
          disabled={rebuilding}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${rebuilding ? "animate-spin" : ""}`} />
          {rebuilding ? "Rebuilding..." : "Rebuild Feed Cache"}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
        <code className="flex-1 truncate text-xs font-bold text-slate-800 px-1">{feedUrl}</code>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy URL"}
        </button>
        <a
          href="/feed/meta.xml"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#FC5C03] hover:bg-orange-50"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Preview XML
        </a>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
          <div className="text-[11px] font-semibold text-slate-500">Catalog Items</div>
          <div className="text-lg font-black text-slate-900">
            {loading ? "..." : stats?.itemCount ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
          <div className="text-[11px] font-semibold text-slate-500">Active Products</div>
          <div className="text-lg font-black text-slate-900">
            {loading ? "..." : stats?.productCount ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
          <div className="text-[11px] font-semibold text-slate-500">Excluded / Invalid</div>
          <div className="text-lg font-black text-slate-900">
            {loading ? "..." : (stats?.excludedCount ?? 0) + (stats?.skippedInvalidCount ?? 0)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
          <div className="text-[11px] font-semibold text-slate-500">Drafts / Inactive</div>
          <div className="text-lg font-black text-slate-900">
            {loading ? "..." : stats?.draftCount ?? 0}
          </div>
        </div>
      </div>

      {stats?.lastGeneratedAt && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>Last generated: {new Date(stats.lastGeneratedAt).toLocaleString()}</span>
          <span>ETag: {stats.etag}</span>
        </div>
      )}
    </section>
  );
}
