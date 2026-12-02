"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ExternalLink, RefreshCw, Save, Star } from "@/components/animated-icons/lucide";
import { useToast } from "@/context/ToastContext";
import {
  DEFAULT_TRUSTBOX_TEMPLATE_ID,
  DEFAULT_TRUSTPILOT_SETTINGS,
  sanitizeTrustpilotDomain,
  type TrustpilotSettings,
} from "@/lib/commerce/trustpilot-shared";
import { TrustpilotBadgeCard } from "@/components/common/FooterTrustpilotBadge";

export function TrustpilotSettingsPanel() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<TrustpilotSettings>(DEFAULT_TRUSTPILOT_SETTINGS);

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/settings/trustpilot", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to load Trustpilot settings");
      if (data.settings) setSettings(data.settings);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load Trustpilot settings", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings/trustpilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to save Trustpilot settings");
      setSettings(data.settings);
      window.dispatchEvent(new Event("aihaat-trustpilot-updated"));
      showToast("Trustpilot settings saved successfully!", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save Trustpilot settings", "error");
    } finally {
      setSaving(false);
    }
  };

  const applyDomainToUrls = () => {
    const clean = sanitizeTrustpilotDomain(settings.domain);
    setSettings((prev) => ({
      ...prev,
      domain: clean,
      profileUrl: `https://www.trustpilot.com/review/${clean}`,
      evaluateUrl: `https://www.trustpilot.com/evaluate/${clean}`,
    }));
  };

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-6 flex items-center gap-3 text-xs font-bold text-slate-600 shadow-2xs">
        <RefreshCw className="w-4 h-4 animate-spin text-[#FC5C03]" />
        <span>Loading Trustpilot settings...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#00B67A] text-white">
              <Star className="w-3.5 h-3.5 fill-white text-white" />
            </span>
            <span>Trustpilot Review Integration</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            ফুটারের &quot;Deals &amp; Updates&quot;-এর নিচে কাস্টমারদের Trustpilot রিভিউ কার্ড অথবা অফিশিয়াল TrustBox উইজেট কনফিগার করুন।
          </p>
        </div>
        {settings.profileUrl && (
          <a
            href={settings.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white text-xs font-bold text-slate-700 shrink-0"
          >
            <span>Open Trustpilot Page</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-200">
        <div>
          <span className="text-xs font-bold text-slate-900 block">Enable Trustpilot Review Box in Footer</span>
          <span className="text-[11px] text-slate-500">চালু থাকলে ওয়েবসাইটের ফুটারে Trustpilot রিভিউ সেকশন দেখাবে</span>
        </div>
        <button
          type="button"
          onClick={() => setSettings((p) => ({ ...p, enabled: !p.enabled }))}
          aria-label="Toggle Trustpilot Footer Review Box"
          className={`w-12 h-6.5 rounded-full transition-colors relative cursor-pointer ${settings.enabled ? "bg-[#00B67A]" : "bg-slate-200"}`}
        >
          <span className={`w-4.5 h-4.5 bg-white rounded-full absolute top-1 transition-transform ${settings.enabled ? "right-1" : "left-1"}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-800 block">Display Mode</label>
          <select
            value={settings.mode}
            onChange={(e) => setSettings((p) => ({ ...p, mode: e.target.value === "TRUSTBOX" ? "TRUSTBOX" : "BADGE" }))}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
          >
            <option value="BADGE">Dark Footer Card (Instant Load — Recommended)</option>
            <option value="TRUSTBOX">Official TrustBox Script Widget</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-800 block">Trustpilot Business Domain</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={settings.domain}
              onChange={(e) => setSettings((p) => ({ ...p, domain: e.target.value }))}
              placeholder="aihaat.shop"
              className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
            />
            <button
              type="button"
              onClick={applyDomainToUrls}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer shrink-0"
            >
              Sync URLs
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-800 block">Trustpilot Profile URL</label>
          <input
            type="url"
            value={settings.profileUrl}
            onChange={(e) => setSettings((p) => ({ ...p, profileUrl: e.target.value }))}
            placeholder="https://www.trustpilot.com/review/aihaat.shop"
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-800 block">Write a Review (Evaluate) URL</label>
          <input
            type="url"
            value={settings.evaluateUrl}
            onChange={(e) => setSettings((p) => ({ ...p, evaluateUrl: e.target.value }))}
            placeholder="https://www.trustpilot.com/evaluate/aihaat.shop"
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-800 block">CTA Text (English)</label>
          <input
            type="text"
            value={settings.ctaLabelEn}
            onChange={(e) => setSettings((p) => ({ ...p, ctaLabelEn: e.target.value }))}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-800 block">CTA Text (Bangla)</label>
          <input
            type="text"
            value={settings.ctaLabelBn}
            onChange={(e) => setSettings((p) => ({ ...p, ctaLabelBn: e.target.value }))}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
          />
        </div>
      </div>

      {settings.mode === "BADGE" ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 block">Optional Score (e.g. 4.9)</label>
            <input
              type="text"
              value={settings.ratingText}
              onChange={(e) => setSettings((p) => ({ ...p, ratingText: e.target.value }))}
              placeholder="Leave blank if new"
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 block">Badge Label</label>
            <input
              type="text"
              value={settings.ratingLabel}
              onChange={(e) => setSettings((p) => ({ ...p, ratingLabel: e.target.value }))}
              placeholder="Verified Trustpilot Profile"
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 block">Review Count (0 = hidden)</label>
            <input
              type="number"
              min={0}
              value={settings.reviewCount}
              onChange={(e) => setSettings((p) => ({ ...p, reviewCount: Math.max(0, Number(e.target.value) || 0) }))}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 block">Trustpilot Business Unit ID</label>
            <input
              type="text"
              value={settings.businessUnitId}
              onChange={(e) => setSettings((p) => ({ ...p, businessUnitId: e.target.value }))}
              placeholder="e.g. 65f8a2c4b8e..."
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 block">TrustBox Template ID</label>
            <input
              type="text"
              value={settings.templateId}
              onChange={(e) => setSettings((p) => ({ ...p, templateId: e.target.value }))}
              placeholder={DEFAULT_TRUSTBOX_TEMPLATE_ID}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:border-[#FC5C03]"
            />
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-[#15171E] p-4 space-y-2 border border-slate-800">
        <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block">Footer Live Preview</span>
        <div className="max-w-md">
          <TrustpilotBadgeCard settings={settings} isBn={false} />
        </div>
      </div>

      <div className="flex justify-end pt-4 border-t border-slate-100">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-[#FC5C03] hover:bg-[#EC4001] text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? "Saving..." : "Save Trustpilot Settings"}</span>
        </button>
      </div>
    </form>
  );
}
