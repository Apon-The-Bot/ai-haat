"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, Star } from "@/components/animated-icons/lucide";
import { DEFAULT_TRUSTPILOT_SETTINGS, type TrustpilotSettings } from "@/lib/commerce/trustpilot-shared";

declare global {
  interface Window {
    Trustpilot?: { loadFromElement: (el: HTMLElement, force?: boolean) => void };
  }
}

export function TrustpilotBadgeCard({
  settings,
  isBn,
}: {
  settings: TrustpilotSettings;
  isBn: boolean;
}) {
  const targetUrl = settings.evaluateUrl || settings.profileUrl;
  const profileUrl = settings.profileUrl || settings.evaluateUrl;
  const ctaText = isBn ? settings.ctaLabelBn : settings.ctaLabelEn;
  const hasStats = Boolean(settings.ratingText || settings.reviewCount > 0);

  return (
    <div className="flex flex-col gap-1.5 sm:gap-2 rounded-xl border border-gray-800 bg-gray-900 px-2.5 py-2 sm:p-3 transition-colors hover:border-[#00B67A]/50">
      <div className="flex items-center justify-between gap-2">
        <a
          href={profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold text-white hover:text-[#00B67A] transition-colors"
        >
          <span className="flex items-center gap-0.5" aria-label="5 Trustpilot stars">
            {[0, 1, 2, 3, 4].map((idx) => (
              <span
                key={idx}
                className="flex h-3.5 w-3.5 sm:h-4 sm:w-4 items-center justify-center rounded-[3px] bg-[#00B67A] text-white"
              >
                <Star className="h-2.5 w-2.5 fill-white text-white" />
              </span>
            ))}
          </span>
          <span className="tracking-tight">Trustpilot</span>
        </a>

        <a
          href={targetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-[#00B67A]/15 border border-[#00B67A]/35 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10.5px] sm:text-[11px] font-bold text-[#34D399] hover:bg-[#00B67A] hover:text-white transition-colors shrink-0"
        >
          <span>{isBn ? "রিভিউ দিন" : "Write Review"}</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px] sm:text-[11px] text-gray-400">
        <span>{ctaText}</span>
        {hasStats ? (
          <span className="font-semibold text-gray-200">
            {settings.ratingText ? `${settings.ratingText} / 5` : settings.ratingLabel}
            {settings.reviewCount > 0 ? ` (${settings.reviewCount}+ ${isBn ? "রিভিউ" : "reviews"})` : ""}
          </span>
        ) : (
          <span className="hidden sm:inline text-gray-400">{settings.ratingLabel}</span>
        )}
      </div>
    </div>
  );
}

export function FooterTrustpilotBadge({ isBn }: { isBn: boolean }) {
  const [settings, setSettings] = useState<TrustpilotSettings>(DEFAULT_TRUSTPILOT_SETTINGS);
  const trustboxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const load = (bust = false) => {
      fetch(`/api/settings/trustpilot${bust ? `?t=${Date.now()}` : ""}`, bust ? { cache: "no-store" } : undefined)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (active && data?.settings) setSettings(data.settings);
        })
        .catch(() => {});
    };
    load(false);
    const onUpdated = () => load(true);
    window.addEventListener("aihaat-trustpilot-updated", onUpdated);
    return () => {
      active = false;
      window.removeEventListener("aihaat-trustpilot-updated", onUpdated);
    };
  }, []);

  useEffect(() => {
    if (!settings.enabled || settings.mode !== "TRUSTBOX" || !settings.businessUnitId) return;
    const el = trustboxRef.current;
    if (!el) return;

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://widget.trustpilot.com/bootstrap/v5/tp.widget.bootstrap.min.js"]'
    );
    if (window.Trustpilot) {
      window.Trustpilot.loadFromElement(el, true);
      return;
    }
    if (!existingScript) {
      const script = document.createElement("script");
      script.src = "https://widget.trustpilot.com/bootstrap/v5/tp.widget.bootstrap.min.js";
      script.async = true;
      script.onload = () => {
        if (trustboxRef.current && window.Trustpilot) {
          window.Trustpilot.loadFromElement(trustboxRef.current, true);
        }
      };
      document.head.appendChild(script);
    }
  }, [settings]);

  if (!settings.enabled) return null;

  if (settings.mode === "TRUSTBOX" && settings.businessUnitId) {
    return (
      <div className="space-y-2">
        <div
          ref={trustboxRef}
          className="trustpilot-widget rounded-xl border border-gray-800 bg-gray-900 p-2"
          data-locale="en-US"
          data-template-id={settings.templateId || "56278e9abfbbba0bdcd568bc"}
          data-businessunit-id={settings.businessUnitId}
          data-style-height="52px"
          data-style-width="100%"
          data-theme="dark"
        >
          <a href={settings.profileUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[#34D399] hover:underline">
            {isBn ? settings.ctaLabelBn : settings.ctaLabelEn}
          </a>
        </div>
      </div>
    );
  }

  return <TrustpilotBadgeCard settings={settings} isBn={isBn} />;
}
