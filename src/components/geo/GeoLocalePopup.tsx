"use client";

import React, { useEffect, useState } from "react";
import { X } from "@/components/animated-icons/lucide";
import { useCurrency } from "@/context/CurrencyContext";
import { useLanguage } from "@/context/LanguageContext";

const DONE_KEY = "aihaat_geo_choice_done";
const SHOW_AFTER_MS = 1500;

type Preset = { lang: "en" | "bn"; currency: "BDT" | "USD" };
const BD_PRESET: Preset = { lang: "bn", currency: "BDT" };
const GLOBAL_PRESET: Preset = { lang: "en", currency: "USD" };

function countryName(code: string) {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
}

/**
 * First visit only: picks language and currency from the visitor's IP, then asks once.
 * "চালিয়ে যান" (Continue) keeps the suggested setting; the secondary option switches to the other one.
 * Visitors who already chose a language or currency manually never see it.
 */
export function GeoLocalePopup() {
  const { setLanguage, language } = useLanguage();
  const { setCurrency } = useCurrency();
  const [country, setCountry] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(DONE_KEY)) return;
      if (localStorage.getItem("aihaat_lang") || localStorage.getItem("aihaat_currency")) return;
    } catch {
      return;
    }
    let active = true;
    fetch("/api/geo")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        const code: string | null = data?.country ?? null;
        const preset = code && code !== "BD" ? GLOBAL_PRESET : BD_PRESET;
        setCountry(code);
        setLanguage(preset.lang);
        setCurrency(preset.currency);
        window.setTimeout(() => active && setOpen(true), SHOW_AFTER_MS);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // Runs once on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = (preset: Preset) => {
    setLanguage(preset.lang);
    setCurrency(preset.currency);
    try {
      localStorage.setItem(DONE_KEY, "1");
    } catch {
      // Ignore storage errors.
    }
    setOpen(false);
  };

  if (!open) return null;

  const suggested = country && country !== "BD" ? GLOBAL_PRESET : BD_PRESET;
  const other = suggested === BD_PRESET ? GLOBAL_PRESET : BD_PRESET;
  const isBn = suggested.lang === "bn";
  const place = country ? countryName(country) : isBn ? "বাংলাদেশ" : "your region";
  const suggestedLabel = suggested === BD_PRESET ? "বাংলা · ৳ BDT" : "English · $ USD";
  const otherLabel = other === BD_PRESET ? "বাংলা · ৳ BDT" : "English · $ USD";
  const continueLabel = isBn ? "চালিয়ে যান" : "Continue";
  const sub = isBn
    ? `আপনি ${place} থেকে দেখছেন। ${suggestedLabel}-তে দেখানো হচ্ছে।`
    : `You're visiting from ${place}. We're showing ${suggestedLabel}.`;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={isBn ? "ভাষা ও মুদ্রা" : "Language and currency"}
      className="fixed inset-x-3 z-[65] mx-auto max-w-md animate-slide-up bottom-[calc(var(--store-nav-offset,0px)+0.75rem)] md:bottom-6 md:left-6 md:right-auto md:mx-0"
    >
      <div className="relative rounded-2xl border border-[#E8E8EE] bg-white p-4 shadow-[0_18px_44px_-12px_rgba(26,29,38,0.35)]">
        <button
          type="button"
          onClick={() => finish(suggested)}
          aria-label={isBn ? "বন্ধ করুন" : "Close"}
          className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full text-[#7A8190] hover:bg-gray-100"
        >
          <X className="h-4 w-4" />
        </button>
        <p className="pr-8 text-[15px] font-extrabold text-[#1A1D26]">
          {isBn ? "আপনার জন্য সেটিংস ঠিক করা হয়েছে" : "We've set this up for you"}
        </p>
        <p className="mt-1 text-[13px] leading-snug text-[#4B5563]">{sub}</p>

        <button
          type="button"
          onClick={() => finish(suggested)}
          className="mt-3 flex h-12 w-full items-center justify-center rounded-full bg-gradient-to-r from-[#FE7113] to-[#FC5C03] text-[15px] font-extrabold text-white shadow-[0_8px_20px_-6px_rgba(252,92,3,0.6)] active:scale-[0.98]"
        >
          {continueLabel}
        </button>
        <button
          type="button"
          onClick={() => finish(other)}
          className="mt-2 flex h-10 w-full items-center justify-center text-[13px] font-bold text-[#4B5563] underline-offset-4 hover:underline"
        >
          {isBn ? `${otherLabel}-তে দেখুন` : `View in ${otherLabel}`}
        </button>
      </div>
    </div>
  );
}
