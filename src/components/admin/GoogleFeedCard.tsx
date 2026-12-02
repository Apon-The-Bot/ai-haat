"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/context/ToastContext";

interface FeedStatus {
  url: string;
  previewUrl: string;
  activeItems: number;
  activeProducts: number;
  excludedProducts: number;
  skippedInvalid: number;
  draftOrHidden: number;
  lastGeneratedAt: string;
}

/** Google Merchant feed status. The exclusion toggle it refers to applies to Meta and Google feeds. */
export function GoogleFeedCard() {
  const { showToast } = useToast();
  const [status, setStatus] = useState<FeedStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await fetch("/api/admin/feeds/google", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) setStatus(data);
  };

  useEffect(() => {
    void load().catch(() => showToast("Google feed status লোড করা যায়নি", "error"));
  }, []);

  const rebuild = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/feeds/google/rebuild", { method: "POST", cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        showToast(`Google feed রিবিল্ড হয়েছে (${data.activeItems} আইটেম)`, "success");
        await load();
      } else {
        showToast("রিবিল্ড ব্যর্থ হয়েছে", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!status) return;
    try {
      await navigator.clipboard.writeText(status.url);
      showToast("Feed URL কপি হয়েছে", "success");
    } catch {
      showToast("কপি করা যায়নি", "error");
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
      <h2 className="text-sm font-bold text-slate-800">Google Merchant Feed</h2>
      {status ? (
        <>
          <p className="break-all font-mono text-xs text-slate-700">{status.url}</p>
          <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
            <span>Active items: <strong>{status.activeItems}</strong></span>
            <span>Products: <strong>{status.activeProducts}</strong></span>
            <span>Excluded: <strong>{status.excludedProducts}</strong></span>
            <span>Skipped (invalid): <strong>{status.skippedInvalid}</strong></span>
            <span className="col-span-2">Last generated: {new Date(status.lastGeneratedAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">Copy URL</button>
            <a href={status.previewUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">Preview XML</a>
            <button type="button" onClick={rebuild} disabled={busy} className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
              {busy ? "Rebuilding…" : "Rebuild Cache"}
            </button>
          </div>
        </>
      ) : (
        <p className="text-xs text-slate-500">লোড হচ্ছে…</p>
      )}
    </section>
  );
}

export default GoogleFeedCard;
