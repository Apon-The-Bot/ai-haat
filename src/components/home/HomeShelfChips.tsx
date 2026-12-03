"use client";

import React from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

const CHIPS = [
  { href: "/shop?max=199", bn: "🔥 সেরা বাজেট ডিল (Under ৳199)", en: "🔥 Best budget deals (Under ৳199)" },
  { href: "/shop?q=student", bn: "🎓 স্টুডেন্ট ও ফ্রিল্যান্সার প্যাক", en: "🎓 Student & freelancer pack" },
  { href: "/shop?category=Gift%20Cards%20%26%20Gaming", bn: "🎮 পপুলার গিফট কার্ড", en: "🎮 Popular gift cards" },
];

export function HomeShelfChips() {
  const { language } = useLanguage();
  const isBn = language === "bn";
  return (
    <nav aria-label={isBn ? "দ্রুত শপ শেলফ" : "Quick shop shelves"} className="flex flex-wrap gap-2">
      {CHIPS.map((chip) => (
        <Link
          key={chip.href}
          href={chip.href}
          className="rounded-full border border-[#E8E8EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#1A1D26] transition-colors hover:border-[#FC5C03] hover:text-[#FC5C03]"
        >
          {isBn ? chip.bn : chip.en}
        </Link>
      ))}
    </nav>
  );
}
