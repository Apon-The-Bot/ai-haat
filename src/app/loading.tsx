import React from "react";
import Image from "next/image";

export default function GlobalLoading() {
  return (
    <div className="min-h-[70vh] w-full flex flex-col items-center justify-center p-6 bg-white">
      <div className="flex flex-col items-center space-y-4 max-w-sm text-center">
        {/* Animated Brand Monogram */}
        <div className="relative flex h-20 w-20 items-center justify-center">
          <Image
            src="/images/favicon-mark.svg"
            alt="AI Haat"
            width={910}
            height={599}
            unoptimized
            className="h-8 w-auto animate-pulse"
          />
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
