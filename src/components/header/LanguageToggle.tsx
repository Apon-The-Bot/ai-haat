"use client";

import React from "react";
import { Globe } from "@/components/animated-icons/lucide";
import { useLanguage } from "@/context/LanguageContext";

/** Compact BN / EN switch for the mobile header. Same language state as the rest of the site. */
export function LanguageToggle() {
  const { language, setLanguage } = useLanguage();
  const isBn = language === "bn";

  return (
    <button
      type="button"
      onClick={() => setLanguage(isBn ? "en" : "bn")}
      aria-label={isBn ? "Switch to English" : "বাংলায় পরিবর্তন করুন"}
      title={isBn ? "Switch to English" : "বাংলায় দেখুন"}
      className="flex h-10 min-w-[40px] items-center justify-center gap-1 rounded-full px-2 text-[12px] font-extrabold text-[#1A1D26] transition-colors hover:bg-[#FFF2E8] hover:text-[#FC5C03] active:scale-95 cursor-pointer"
    >
      <Globe className="h-[18px] w-[18px]" />
      <span>{isBn ? "EN" : "বাং"}</span>
    </button>
  );
}
