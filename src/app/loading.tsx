import React from "react";

export default function GlobalLoading() {
  return (
    <div className="min-h-[70vh] w-full flex flex-col items-center justify-center p-6 bg-white">
      <div className="flex flex-col items-center space-y-4 max-w-sm text-center">
        {/* Animated Brand Monogram */}
        <div className="relative flex h-20 w-20 items-center justify-center">
          <svg viewBox="0 0 100 90" className="h-12 w-12 animate-pulse" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="AI Haat">
            <defs>
              <linearGradient id="loadingAiHaatGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FE7113" />
                <stop offset="100%" stopColor="#FC5C03" />
              </linearGradient>
            </defs>
            <path d="M38 12L12 76H26L45 28L54 50H42L36 64H60L65 76H78L52 12H38Z" fill="#1A1D26" />
            <path d="M48 36H78V48H64V64H78V76H48V64H52V48H48V36Z" fill="url(#loadingAiHaatGrad)" />
            <polygon points="36,64 48,36 60,64" fill="url(#loadingAiHaatGrad)" />
          </svg>
          {/* Circular Spinner Ring */}
          <div className="absolute inset-0 border-2 border-transparent border-t-[#FC5C03] border-r-[#FC5C03]/40 rounded-full animate-spin" />
        </div>

        <div className="space-y-1">
          <h3 className="text-sm font-bold text-[#1A1D26] tracking-wide">
            লোড হচ্ছে...
          </h3>
          <p className="text-xs text-[#7A8190]">
            অনুগ্রহ করে একটু অপেক্ষা করুন
          </p>
        </div>

        {/* Shimmer Loading Bar */}
        <div className="w-36 h-1 bg-gray-100 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-[#FE7113] to-[#FC5C03] w-1/2 rounded-full animate-[shimmer_1.5s_infinite_linear]" />
        </div>
      </div>
    </div>
  );
}
