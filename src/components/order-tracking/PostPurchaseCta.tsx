"use client";

import React from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

/** Shown right after a purchase: a second-tool offer and the referral programme. */
export function PostPurchaseCta() {
  const { language } = useLanguage();
  const isBn = language === "bn";
  return (
    <aside aria-label={isBn ? "আপনার পরবর্তী সুবিধা" : "Next perks"} className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-2xl border border-[#FFE0CC] bg-white p-4 shadow-2xs">
        <p className="text-sm font-bold text-[#1A1D26]">
          {isBn ? "আরেকটি টুল নিন, অতিরিক্ত ১০% ছাড়" : "Add another tool, get an extra 10% off"}
        </p>
        <p className="mt-1 text-xs text-[#4B5563]">
          {isBn ? "কুপন কোড AIHAAT10 চেকআউটে ব্যবহার করুন।" : "Use code AIHAAT10 at checkout."}
        </p>
        <Link href="/shop" className="mt-3 inline-flex text-xs font-bold text-[#FC5C03] hover:underline">
          {isBn ? "শপে যান →" : "Shop now →"}
        </Link>
      </div>
      <div className="rounded-2xl border border-[#FFE0CC] bg-white p-4 shadow-2xs">
        <p className="text-sm font-bold text-[#1A1D26]">
          {isBn ? "বন্ধুকে রেফার করুন, ৳৫০ পান" : "Refer a friend, earn ৳50"}
        </p>
        <p className="mt-1 text-xs text-[#4B5563]">
          {isBn ? "আপনার রেফারেল কোড শেয়ার করলে বন্ধু ও আপনি দুজনেই বোনাস পাবেন।" : "Share your referral code and you both get a bonus."}
        </p>
        <Link href="/dashboard/referrals" className="mt-3 inline-flex text-xs font-bold text-[#FC5C03] hover:underline">
          {isBn ? "রেফারেল কোড নিন →" : "Get my referral code →"}
        </Link>
      </div>
    </aside>
  );
}
