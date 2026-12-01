"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";

const BRAND_LOGOS = [
  {
    id: "openai",
    name: "OpenAI",
    svg: (
      <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
        <path d="M22.28 9.82a5.98 5.98 0 0 0-.52-4.91 6.05 6.05 0 0 0-6.51-2.9A6.07 6.07 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .74 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9A5.98 5.98 0 0 0 13.26 24a6.06 6.06 0 0 0 5.77-4.21 5.99 5.99 0 0 0 4-2.9 6.06 6.06 0 0 0-.75-7.07ZM13.26 22.43a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.79.79 0 0 0 .4-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.06v5.58a4.5 4.5 0 0 1-4.5 4.49Zm-9.66-4.13a4.47 4.47 0 0 1-.54-3.01l.14.08 4.78 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06L9.74 19.95a4.5 4.5 0 0 1-6.14-1.65ZM2.34 7.9a4.49 4.49 0 0 1 2.37-1.97V11.6a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.9Zm16.6 3.86-5.84-3.38 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.49 4.49 0 0 1-.68 8.1v-5.67a.79.79 0 0 0-.4-.68Zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66ZM8.31 12.86l-2.02-1.16a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.78 2.76a.79.79 0 0 0-.4.68v6.72Zm1.1-2.37 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5v-3Z" />
      </svg>
    ),
  },
  {
    id: "microsoft",
    name: "Microsoft",
    svg: (
      <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
        <path d="M1 1h10.5v10.5H1V1zm11.5 0H23v10.5H12.5V1zM1 12.5h10.5V23H1V12.5zm11.5 0H23V23H12.5V12.5z" />
      </svg>
    ),
  },
  {
    id: "google",
    name: "Google",
    svg: (
      <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
        <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z" />
      </svg>
    ),
  },
  {
    id: "canva",
    name: "Canva",
    svg: (
      <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
        <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm3.9 13.7c-.8 1.2-2.2 1.9-3.7 1.9-2.5 0-4.4-1.9-4.4-4.7 0-3 2.1-5.4 4.8-5.4 1.5 0 2.7.7 3.3 1.8.2.4 0 .9-.4 1.1-.4.2-.9 0-1.1-.4-.3-.6-.9-.9-1.7-.9-1.8 0-3.1 1.7-3.1 3.8 0 1.9 1.2 3.1 2.8 3.1 1 0 1.8-.4 2.3-1.2.2-.4.7-.5 1.1-.3.4.3.5.8.1 1.2Z" />
      </svg>
    ),
  },
  {
    id: "nordvpn",
    name: "NordVPN",
    svg: (
      <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
        <path d="M12 2L3 5.8v5.9c0 5.4 3.8 10.3 9 11.6 5.2-1.3 9-6.2 9-11.6V5.8L12 2Zm-4.2 12.6 2.3-3.9 1.6 2.5 2-3.4 2.5 4.8H7.8Z" />
      </svg>
    ),
  },
  {
    id: "netflix",
    name: "Netflix",
    svg: (
      <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
        <path d="M5.398 0v.006c3.028 8.556 5.37 15.175 8.348 23.596 2.344.058 4.85.398 4.854.398-2.8-7.924-5.923-16.747-8.487-24zm8.489 0v9.63L18.6 22.951V0zm-8.489 0v24l4.716-.676V10.74Z" />
      </svg>
    ),
  },
  {
    id: "capcut",
    name: "CapCut",
    svg: (
      <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
        <path d="M19.5 6.8 6.9 12l12.6 5.2-1.8 2.1L3.5 13.4a1.5 1.5 0 0 1 0-2.8l14.2-5.9 1.8 2.1Z" />
      </svg>
    ),
  },
];

export function Partners() {
  const { language } = useLanguage();
  const isBn = language === "bn";
  const track = [...BRAND_LOGOS, ...BRAND_LOGOS];

  return (
    <section className="border-t border-[#E8E8EE] bg-white py-10 sm:py-12 overflow-hidden">
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 text-center">
        <p className="text-xs sm:text-sm font-medium text-[#6B7280] tracking-tight">
          {isBn
            ? "জনপ্রিয় অফিশিয়াল ডিজিটাল প্ল্যাটফর্ম ও সাবস্ক্রিপশনসমূহ"
            : "Trusted digital platforms & official subscriptions"}
        </p>

        <div className="relative mt-7 overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-white to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white to-transparent" />

          <div className="flex w-max items-center gap-12 sm:gap-16 animate-[marquee_28s_linear_infinite] hover:[animation-play-state:paused]">
            {track.map((brand, idx) => (
              <div
                key={`${brand.id}-${idx}`}
                className="flex shrink-0 items-center gap-2.5 text-[#1A1D26]/80 transition-colors hover:text-[#1A1D26]"
                title={brand.name}
              >
                {brand.svg}
                <span className="text-sm font-bold tracking-tight">{brand.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes marquee {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
      `}</style>
    </section>
  );
}
